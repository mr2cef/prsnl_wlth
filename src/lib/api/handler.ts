import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";

import { auth, type Session } from "@/lib/auth";

import { HttpError, badRequest, forbidden, passwordChangeRequired, unauthorized } from "./errors";

type User = Session["user"];
type RawParams = Record<string, string | string[] | undefined>;

interface RouteOptions<P extends z.ZodType, B extends z.ZodType, Q extends z.ZodType> {
  /** Validates the dynamic route segments, e.g. `{ id }`. */
  params?: P;
  /** Validates the JSON body. Without a schema the body is not read. */
  body?: B;
  /** Validates the query string (values arrive as strings). */
  query?: Q;
  /** Only for admins; everyone else gets a 403. */
  admin?: boolean;
  /** Status for a successful response with a body. Default 200. */
  status?: number;
}

interface RouteContext<P extends z.ZodType, B extends z.ZodType, Q extends z.ZodType> {
  request: NextRequest;
  user: User;
  params: z.output<P>;
  body: z.output<B>;
  query: z.output<Q>;
}

/**
 * Wraps an API route handler: requires a session, validates params, body and
 * query with Zod, and turns the result or a thrown error into a JSON response.
 *
 * The handler returns data (sent as JSON), `undefined` (204) or a `Response`.
 * Errors: throw an `HttpError` (see ./errors) for an expected failure.
 */
export function apiRoute<
  P extends z.ZodType = z.ZodType<RawParams>,
  B extends z.ZodType = z.ZodUndefined,
  Q extends z.ZodType = z.ZodUndefined,
>(options: RouteOptions<P, B, Q>, handler: (ctx: RouteContext<P, B, Q>) => Promise<unknown>) {
  return async (
    request: NextRequest,
    context: { params: Promise<RawParams> },
  ): Promise<Response> => {
    try {
      const session = await auth.api.getSession({ headers: request.headers });
      if (!session) throw unauthorized();
      // A temporary password only allows changing it (better-auth routes, not apiRoute)
      if (session.user.mustChangePassword) throw passwordChangeRequired();
      if (options.admin && session.user.role !== "admin") throw forbidden();

      const rawParams = await context.params;
      const result = await handler({
        request,
        user: session.user,
        params: (options.params ? parse(options.params, rawParams) : rawParams) as z.output<P>,
        body: (options.body
          ? parse(options.body, await readJson(request))
          : undefined) as z.output<B>,
        query: (options.query
          ? parse(options.query, Object.fromEntries(request.nextUrl.searchParams))
          : undefined) as z.output<Q>,
      });

      if (result instanceof Response) return result;
      if (result === undefined) return new NextResponse(null, { status: 204 });
      return json(result, options.status ?? 200);
    } catch (error) {
      if (error instanceof HttpError) {
        return json(
          error.details === undefined
            ? { error: error.message }
            : { error: error.message, details: error.details },
          error.status,
        );
      }
      console.error(`[api] ${request.method} ${request.nextUrl.pathname}`, error);
      return json({ error: "Internal server error" }, 500);
    }
  };
}

function parse<S extends z.ZodType>(schema: S, value: unknown): z.output<S> {
  const result = schema.safeParse(value);
  if (!result.success) throw badRequest("Validation failed", z.flattenError(result.error));
  return result.data;
}

async function readJson(request: NextRequest): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    throw badRequest("Invalid JSON");
  }
}

/** JSON response that also handles BigInt (Prisma Decimal serializes itself as a string). */
function json(data: unknown, status: number): Response {
  const body = JSON.stringify(data, (_key, value) =>
    typeof value === "bigint" ? value.toString() : value,
  );
  return new NextResponse(body, { status, headers: { "Content-Type": "application/json" } });
}

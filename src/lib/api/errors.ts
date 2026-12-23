/** An error that maps directly to an HTTP response `{ error, details? }`. */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
  }
}

export const badRequest = (message: string, details?: unknown) =>
  new HttpError(400, message, details);

export const unauthorized = () => new HttpError(401, "Unauthorized");

/** Signed in, but the account may not use the API yet (temporary password). */
export const passwordChangeRequired = () => new HttpError(403, "Password change required");

export const forbidden = (message = "Forbidden") => new HttpError(403, message);

/** Also used for resources the user may not see, so their existence is not revealed. */
export const notFound = (message = "Not found") => new HttpError(404, message);

export const conflict = (message: string) => new HttpError(409, message);

export const tooManyRequests = (message: string, details?: unknown) =>
  new HttpError(429, message, details);

/** An upstream source (Yahoo) did not deliver data the request depends on. */
export const unavailable = (message: string) => new HttpError(503, message);

/** Prisma unique constraint violation (P2002). */
export function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: unknown }).code === "P2002"
  );
}

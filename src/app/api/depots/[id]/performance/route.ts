import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { computePerformanceTimeline } from "@/lib/performance";
import { NextRequest } from "next/server";

type RouteParams = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: RouteParams) {
  const { id } = await params;
  const session = await auth.api.getSession({ headers: request.headers });

  if (!session) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const depot = await prisma.depot.findFirst({
    where: {
      id,
      OR: [
        { ownerId: session.user.id },
        { isPublic: true },
        { shares: { some: { userId: session.user.id } } },
      ],
    },
  });

  if (!depot) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  // Parse optional from/to query params
  const searchParams = request.nextUrl.searchParams;
  const fromParam = searchParams.get("from");
  const toParam = searchParams.get("to");

  const from = fromParam ? new Date(fromParam) : undefined;
  const to = toParam ? new Date(toParam) : undefined;

  // Fetch all transactions for the depot sorted by date ASC
  const transactions = await prisma.transaction.findMany({
    where: { depotId: id },
    orderBy: { date: "asc" },
  });

  try {
    const timeline = await computePerformanceTimeline(
      transactions,
      depot.currency,
      from,
      to,
    );

    return Response.json(timeline);
  } catch {
    return Response.json(
      { error: "Failed to compute performance data" },
      { status: 500 },
    );
  }
}

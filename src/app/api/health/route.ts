import { NextResponse } from "next/server";

import { prisma } from "@/lib/prisma";

// Public on purpose: the container healthcheck has no session. Touches the
// database so a missing or locked file shows up as unhealthy.
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ status: "ok" });
  } catch (err) {
    console.error("[health] database check failed:", err);
    return NextResponse.json({ status: "error" }, { status: 503 });
  }
}

export const dynamic = "force-dynamic";

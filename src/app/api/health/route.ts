import { NextResponse } from "next/server";

import { checkDatabase } from "@/lib/startup";

export const dynamic = "force-dynamic";

// Not apiRoute(): the container healthcheck has no session (see .claude/rules/server.md).
export async function GET() {
  try {
    await checkDatabase();
    return NextResponse.json({ status: "ok" });
  } catch (err) {
    console.error("[health] database check failed:", err);
    return NextResponse.json({ status: "error" }, { status: 503 });
  }
}

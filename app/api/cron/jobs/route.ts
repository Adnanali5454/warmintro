import { NextResponse } from "next/server"

import { cronAuthorized } from "@/lib/cron-auth"
import { sweepJobs } from "@/lib/intro/jobs"
import { errorResponse } from "@/lib/route"

export const maxDuration = 300

/**
 * Call every few minutes with `Authorization: Bearer <CRON_SECRET>`. Restarts jobs whose worker died and
 * runs any that were never started. Without it, pages still generate; this is the safety net.
 */
async function handle(request: Request) {
  if (!cronAuthorized(request.headers.get("authorization"))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  try {
    return NextResponse.json(await sweepJobs())
  } catch (err) {
    return errorResponse(err, "cron.jobs")
  }
}

export const GET = handle
export const POST = handle

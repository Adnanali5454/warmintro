import { NextResponse } from "next/server"

import { parseBody } from "@/lib/http"
import { listPages, overviewStats } from "@/lib/intro/db"
import { CreateIntroInput } from "@/lib/intro/input"
import { listOpenJobs } from "@/lib/intro/jobs"
import { startIntroJob } from "@/lib/intro/start-job"
import { isIntroStatus } from "@/lib/intro/types"
import { admin } from "@/lib/route"
import { validateInt } from "@/lib/validation"

export const GET = admin("intros.list", async (request) => {
  const url = new URL(request.url)
  const status = url.searchParams.get("status")
  const [list, totals, jobs] = await Promise.all([
    listPages({
      status: isIntroStatus(status) ? status : null,
      q: url.searchParams.get("q")?.slice(0, 100) || null,
      limit: validateInt(url.searchParams.get("limit"), 50, 1, 200),
      offset: validateInt(url.searchParams.get("offset"), 0, 0, 100_000),
    }),
    overviewStats(),
    listOpenJobs(),
  ])
  return NextResponse.json({ ...list, totals, jobs })
})

export const POST = admin("intros.create", async (request) => {
  const parsed = await parseBody(request, CreateIntroInput)
  if ("error" in parsed) return parsed.error
  const jobId = await startIntroJob(parsed.data)
  return NextResponse.json({ jobId }, { status: 202 })
})

// Generation runs after the response (after()), in this same function: give it room for a research turn.
export const maxDuration = 300

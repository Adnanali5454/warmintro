import { NextResponse } from "next/server"

import { parseBody } from "@/lib/http"
import { listPages } from "@/lib/intro/db"
import { CreateIntroInput } from "@/lib/intro/input"
import { startIntroJob } from "@/lib/intro/start-job"
import { isIntroStatus } from "@/lib/intro/types"
import { v1Guard } from "@/lib/intro/v1"
import { errorResponse } from "@/lib/route"
import { siteUrl } from "@/lib/site"
import { validateInt } from "@/lib/validation"

/** List pages with engagement totals. */
export async function GET(request: Request) {
  const denied = await v1Guard(request)
  if (denied) return denied
  try {
    const url = new URL(request.url)
    const status = url.searchParams.get("status")
    const { items, total } = await listPages({
      status: isIntroStatus(status) ? status : null,
      q: url.searchParams.get("q")?.slice(0, 100) || null,
      limit: validateInt(url.searchParams.get("limit"), 50, 1, 200),
      offset: validateInt(url.searchParams.get("offset"), 0, 0, 100_000),
    })
    return NextResponse.json({ total, items: items.map((i) => ({ ...i, url: `${siteUrl()}/i/${i.slug}` })) })
  } catch (err) {
    return errorResponse(err, "v1.intros.list")
  }
}

/** Start a page. Answers 202 with a job id; poll /api/v1/jobs/{id}, or listen for the intro.created webhook. */
export async function POST(request: Request) {
  const denied = await v1Guard(request)
  if (denied) return denied
  try {
    const parsed = await parseBody(request, CreateIntroInput)
    if ("error" in parsed) return parsed.error
    const jobId = await startIntroJob(parsed.data)
    return NextResponse.json({ jobId, poll: `${siteUrl()}/api/v1/jobs/${jobId}` }, { status: 202 })
  } catch (err) {
    return errorResponse(err, "v1.intros.create")
  }
}

// Generation runs after the response (after()), in this same function: give it room for a research turn.
export const maxDuration = 300

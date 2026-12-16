import { NextResponse } from "next/server"

import { isUuid } from "@/lib/http"
import { getPage } from "@/lib/intro/db"
import { getJob } from "@/lib/intro/jobs"
import { publicPage, v1Guard } from "@/lib/intro/v1"
import { errorResponse, notFound } from "@/lib/route"

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await v1Guard(request)
  if (denied) return denied
  const { id } = await params
  if (!isUuid(id)) return notFound()
  try {
    const job = await getJob(id)
    if (!job) return notFound()
    const page = job.page_id ? await getPage(job.page_id) : null
    return NextResponse.json({ id: job.id, status: job.status, error: job.error, created_at: job.created_at, completed_at: job.completed_at, page: page ? publicPage(page) : null })
  } catch (err) {
    return errorResponse(err, "v1.jobs.get")
  }
}

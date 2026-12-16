import { after, NextResponse } from "next/server"

import { sql } from "@/lib/db"
import { getJob, runJob } from "@/lib/intro/jobs"
import { adminById, notFound } from "@/lib/route"

export const GET = adminById("jobs.get", async (id) => {
  const job = await getJob(id)
  return job ? NextResponse.json({ job }) : notFound()
})

/** Retry a failed job. */
export const POST = adminById("jobs.retry", async (id) => {
  const rows = await sql`UPDATE intro_jobs SET status = 'pending', error = NULL, completed_at = NULL, attempts = 0 WHERE id = ${id} AND status = 'error' RETURNING id`
  if (rows.length === 0) return NextResponse.json({ error: "Only a failed job can be retried." }, { status: 409 })
  after(() => runJob(id).catch((err) => console.error(`[jobs] ${id} crashed:`, err)))
  return NextResponse.json({ ok: true }, { status: 202 })
})

// Generation runs after the response (after()), in this same function: give it room for a research turn.
export const maxDuration = 300

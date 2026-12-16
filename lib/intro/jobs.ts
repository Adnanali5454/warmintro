/**
 * Page generation runs as a background job: research and writing can take a minute or more, which is
 * longer than a request should wait. A job is a row in intro_jobs. The request that creates it starts it
 * with `after()`; /api/cron/jobs picks up anything that was never started or whose worker died.
 *
 * A job is claimed with a conditional UPDATE (pending to running), so two workers never run the same job.
 */
import { sql } from "@/lib/db"
import { getProfile, type Profile } from "@/lib/settings"
import { sendWebhook } from "@/lib/webhooks"
import { createPage, type IntroPageRow } from "./db"
import { generateIntro, type GenerateDeps } from "./generate"
import { resolveBrief } from "./ingest"
import type { IntroBrief, IntroTheme } from "./types"

export interface JobPayload {
  brief: IntroBrief
  theme: IntroTheme
  slug: string | null
}

export type JobStatus = "pending" | "running" | "done" | "error"

export interface JobRow {
  id: string
  status: JobStatus
  error: string | null
  page_id: string | null
  attempts: number
  created_at: string
  started_at: string | null
  completed_at: string | null
  recipient_name: string
}

/** A running job older than this is treated as dead (its worker crashed or the server restarted). */
export const STALE_AFTER_MINUTES = 10
/** A job is tried at most this many times before it is marked as failed. */
export const MAX_ATTEMPTS = 2

export async function createJob(payload: JobPayload): Promise<string> {
  const rows = await sql`INSERT INTO intro_jobs (payload) VALUES (${JSON.stringify(payload)}::jsonb) RETURNING id`
  return rows[0].id as string
}

export async function getJob(id: string): Promise<JobRow | null> {
  const rows = await sql`
    SELECT id, status, error, page_id, attempts, created_at, started_at, completed_at,
           payload->'brief'->>'recipientName' AS recipient_name
    FROM intro_jobs WHERE id = ${id}`
  return (rows[0] as JobRow) ?? null
}

export async function listOpenJobs(): Promise<JobRow[]> {
  const rows = await sql`
    SELECT id, status, error, page_id, attempts, created_at, started_at, completed_at,
           payload->'brief'->>'recipientName' AS recipient_name
    FROM intro_jobs
    WHERE status IN ('pending', 'running') OR (status = 'error' AND completed_at > NOW() - interval '1 day')
    ORDER BY created_at DESC LIMIT 20`
  return rows as JobRow[]
}

/** The profile fields a page keeps, so later profile edits do not change pages already sent. */
export function profileSnapshot(profile: Profile): string {
  const { name, headline, website, linkedin_url, resume } = profile
  return JSON.stringify({ name, headline, website, linkedin_url, resume })
}

/** Claims and runs one job. Returns the page, or null when the job was not pending or it failed. */
export async function runJob(id: string, deps: GenerateDeps = {}): Promise<IntroPageRow | null> {
  const claimed = await sql`
    UPDATE intro_jobs SET status = 'running', started_at = NOW(), attempts = attempts + 1
    WHERE id = ${id} AND status = 'pending'
    RETURNING payload, attempts`
  if (claimed.length === 0) return null
  const payload = claimed[0].payload as JobPayload

  try {
    const profile = await getProfile()
    if (!profile.resume.trim()) {
      throw Object.assign(new Error("Add your profile text in Settings first: every claim on a page is checked against it."), { status: 400 })
    }
    const resolved = await resolveBrief({ briefText: payload.brief.briefText, briefUrl: payload.brief.briefUrl })
    const brief: IntroBrief = { ...payload.brief, briefText: resolved.text }
    const generated = await generateIntro(brief, profile, deps)
    const page = await createPage({ slug: payload.slug, brief, profileSnapshot: profileSnapshot(profile), generated, theme: payload.theme })
    await sql`UPDATE intro_jobs SET status = 'done', page_id = ${page.id}, completed_at = NOW(), error = NULL WHERE id = ${id}`
    await sendWebhook("intro.created", { id: page.id, slug: page.slug, recipient: page.recipient_name, model: page.model })
    return page
  } catch (err) {
    const message = err instanceof Error ? err.message.slice(0, 500) : "Generation failed"
    await sql`UPDATE intro_jobs SET status = 'error', error = ${message}, completed_at = NOW() WHERE id = ${id}`
    console.warn(`[jobs] ${id} failed:`, message)
    await sendWebhook("intro.generation_failed", { job_id: id, recipient: payload.brief.recipientName, error: message })
    return null
  }
}

/**
 * Housekeeping for the cron route: puts stale running jobs back in the queue (or fails them after
 * MAX_ATTEMPTS), then runs up to `limit` pending jobs that have waited at least a minute, so it never
 * races the `after()` call of the request that just created them.
 */
export async function sweepJobs(limit = 3, deps: GenerateDeps = {}): Promise<{ requeued: number; failed: number; ran: number }> {
  const requeued = await sql`
    UPDATE intro_jobs SET status = 'pending'
    WHERE status = 'running' AND started_at < NOW() - make_interval(mins => ${STALE_AFTER_MINUTES}) AND attempts < ${MAX_ATTEMPTS}
    RETURNING id`
  const failed = await sql`
    UPDATE intro_jobs SET status = 'error', completed_at = NOW(), error = 'The job stopped responding. Try again.'
    WHERE status = 'running' AND started_at < NOW() - make_interval(mins => ${STALE_AFTER_MINUTES}) AND attempts >= ${MAX_ATTEMPTS}
    RETURNING id`
  const due = await sql`
    SELECT id FROM intro_jobs WHERE status = 'pending' AND created_at < NOW() - interval '1 minute'
    ORDER BY created_at LIMIT ${limit}`
  let ran = 0
  for (const row of due) {
    if (await runJob(row.id as string, deps)) ran++
  }
  // Finished job records only matter while someone is watching the job; keep a week for debugging.
  await sql`DELETE FROM intro_jobs WHERE status IN ('done', 'error') AND completed_at < NOW() - interval '7 days'`
  return { requeued: requeued.length, failed: failed.length, ran }
}

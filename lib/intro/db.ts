/**
 * Database access for intro pages, views, engagement events and generation jobs.
 * Every query goes through here so a schema change only touches one file.
 */
import crypto from "crypto"

import { sql } from "@/lib/db"
import { defaultSlug, nextSlugCandidate, slugify } from "./slug"
import type { DroppedItem, GeneratedIntro, IntroBrief, IntroContent, IntroStatus, IntroTheme, IntroTone, ResearchStep } from "./types"

export interface IntroPageRow {
  id: string
  slug: string
  recipient_name: string
  recipient_company: string | null
  recipient_role: string | null
  recipient_url: string | null
  recipient_notes: string | null
  brief_url: string | null
  brief_text: string
  profile_snapshot: string
  content: IntroContent
  message_subject: string
  message_body: string
  model: string
  theme: IntroTheme
  tone: IntroTone
  status: IntroStatus
  research: ResearchStep[]
  dropped: DroppedItem[]
  first_viewed_at: string | null
  created_at: string
  updated_at: string
}

export interface IntroListItem {
  id: string
  slug: string
  recipient_name: string
  recipient_company: string | null
  recipient_role: string | null
  status: IntroStatus
  theme: IntroTheme
  model: string
  created_at: string
  /** Opens by real recipients: admin previews and bots are left out. */
  views: number
  sessions: number
  last_viewed_at: string | null
  max_scroll: number
  cta_clicks: number
  research_count: number
}

const MAX_SLUG_ATTEMPTS = 50

/** A free slug based on `desired`: "ada-acme", then "ada-acme-2", "ada-acme-3", and so on. */
export async function ensureUniqueSlug(desired: string, exceptId?: string): Promise<string> {
  const base = slugify(desired) || "intro"
  for (let attempt = 1; attempt <= MAX_SLUG_ATTEMPTS; attempt++) {
    const candidate = nextSlugCandidate(base, attempt)
    const rows = exceptId
      ? await sql`SELECT 1 FROM intro_pages WHERE slug = ${candidate} AND id <> ${exceptId} LIMIT 1`
      : await sql`SELECT 1 FROM intro_pages WHERE slug = ${candidate} LIMIT 1`
    if (rows.length === 0) return candidate
  }
  return `${base}-${crypto.randomBytes(3).toString("hex")}`
}

export interface CreatePageInput {
  slug?: string | null
  brief: IntroBrief
  profileSnapshot: string
  generated: GeneratedIntro
  theme: IntroTheme
}

export async function createPage(input: CreatePageInput): Promise<IntroPageRow> {
  const b = input.brief
  const desired = input.slug?.trim() ? input.slug : defaultSlug(b.recipientName, b.recipientCompany)
  // Two concurrent creates can pick the same free slug; the unique index catches it and we try the next one.
  for (let tries = 0; tries < 3; tries++) {
    const slug = await ensureUniqueSlug(desired!)
    try {
      const rows = await sql`
        INSERT INTO intro_pages (
          slug, recipient_name, recipient_company, recipient_role, recipient_url, recipient_notes,
          brief_url, brief_text, profile_snapshot, content, message_subject, message_body, model,
          theme, tone, research, dropped
        ) VALUES (
          ${slug}, ${b.recipientName}, ${b.recipientCompany ?? null}, ${b.recipientRole ?? null},
          ${b.recipientUrl ?? null}, ${b.recipientNotes ?? null}, ${b.briefUrl ?? null}, ${b.briefText},
          ${input.profileSnapshot}, ${JSON.stringify(input.generated.content)}::jsonb,
          ${input.generated.messageSubject}, ${input.generated.messageBody}, ${input.generated.model},
          ${input.theme}, ${b.tone}, ${JSON.stringify(input.generated.research)}::jsonb,
          ${JSON.stringify(input.generated.dropped)}::jsonb
        )
        RETURNING *`
      return rows[0] as IntroPageRow
    } catch (err) {
      if ((err as { code?: string }).code !== "23505") throw err
    }
  }
  throw new Error("Could not find a free slug for this page")
}

export async function getPageBySlug(slug: string): Promise<IntroPageRow | null> {
  const rows = await sql`SELECT * FROM intro_pages WHERE slug = ${slug} LIMIT 1`
  return (rows[0] as IntroPageRow) ?? null
}

export async function getPage(id: string): Promise<IntroPageRow | null> {
  const rows = await sql`SELECT * FROM intro_pages WHERE id = ${id} LIMIT 1`
  return (rows[0] as IntroPageRow) ?? null
}

export async function listPages(opts: { status?: IntroStatus | null; q?: string | null; limit?: number; offset?: number } = {}): Promise<{ items: IntroListItem[]; total: number }> {
  const status = opts.status ?? null
  const q = opts.q?.trim() ? `%${opts.q.trim().replace(/[\\%_]/g, (c) => `\\${c}`)}%` : null
  const limit = Math.min(Math.max(opts.limit ?? 50, 1), 200)
  const offset = Math.max(opts.offset ?? 0, 0)
  const rows = await sql`
    SELECT
      p.id, p.slug, p.recipient_name, p.recipient_company, p.recipient_role, p.status, p.theme, p.model, p.created_at,
      COALESCE(v.views, 0)::int AS views,
      COALESCE(v.sessions, 0)::int AS sessions,
      v.last_viewed_at,
      COALESCE(e.max_scroll, 0)::int AS max_scroll,
      COALESCE(e.cta_clicks, 0)::int AS cta_clicks,
      jsonb_array_length(p.research)::int AS research_count,
      COUNT(*) OVER ()::int AS total
    FROM intro_pages p
    LEFT JOIN (
      SELECT page_id,
        COUNT(*) AS views,
        COUNT(DISTINCT session_id) AS sessions,
        MAX(viewed_at) AS last_viewed_at
      FROM intro_views WHERE NOT is_admin AND NOT is_bot
      GROUP BY page_id
    ) v ON v.page_id = p.id
    LEFT JOIN (
      SELECT page_id,
        MAX(CASE WHEN event_type = 'scroll_depth' THEN (value->>'percent')::int END) AS max_scroll,
        COUNT(*) FILTER (WHERE event_type IN ('cta_click', 'profile_click')) AS cta_clicks
      FROM intro_events GROUP BY page_id
    ) e ON e.page_id = p.id
    WHERE (${status}::text IS NULL OR p.status = ${status})
      AND (${q}::text IS NULL OR p.recipient_name ILIKE ${q} OR p.recipient_company ILIKE ${q} OR p.recipient_role ILIKE ${q} OR p.slug ILIKE ${q})
    ORDER BY p.created_at DESC
    LIMIT ${limit} OFFSET ${offset}`
  const total = rows[0] ? Number(rows[0].total) : 0
  return { items: rows.map(({ total: _t, ...r }) => r as IntroListItem), total }
}

export async function deletePage(id: string): Promise<boolean> {
  const rows = await sql`DELETE FROM intro_pages WHERE id = ${id} RETURNING id`
  return rows.length > 0
}

export interface PagePatch {
  slug?: string
  recipient_name?: string
  recipient_company?: string | null
  recipient_role?: string | null
  content?: IntroContent
  message_subject?: string
  message_body?: string
  theme?: IntroTheme
  tone?: IntroTone
  status?: IntroStatus
  dropped?: DroppedItem[]
  model?: string
}

/** Applies only the fields that are present. `undefined` keeps the stored value; `null` clears it. */
export async function updatePage(id: string, patch: PagePatch): Promise<IntroPageRow | null> {
  const has = (k: keyof PagePatch) => Object.prototype.hasOwnProperty.call(patch, k) && patch[k] !== undefined
  const rows = await sql`
    UPDATE intro_pages SET
      slug = CASE WHEN ${has("slug")} THEN ${patch.slug ?? null} ELSE slug END,
      recipient_name = CASE WHEN ${has("recipient_name")} THEN ${patch.recipient_name ?? null} ELSE recipient_name END,
      recipient_company = CASE WHEN ${has("recipient_company") || patch.recipient_company === null} THEN ${patch.recipient_company ?? null} ELSE recipient_company END,
      recipient_role = CASE WHEN ${has("recipient_role") || patch.recipient_role === null} THEN ${patch.recipient_role ?? null} ELSE recipient_role END,
      content = CASE WHEN ${has("content")} THEN ${patch.content ? JSON.stringify(patch.content) : null}::jsonb ELSE content END,
      message_subject = CASE WHEN ${has("message_subject")} THEN ${patch.message_subject ?? null} ELSE message_subject END,
      message_body = CASE WHEN ${has("message_body")} THEN ${patch.message_body ?? null} ELSE message_body END,
      theme = CASE WHEN ${has("theme")} THEN ${patch.theme ?? null} ELSE theme END,
      tone = CASE WHEN ${has("tone")} THEN ${patch.tone ?? null} ELSE tone END,
      status = CASE WHEN ${has("status")} THEN ${patch.status ?? null} ELSE status END,
      dropped = CASE WHEN ${has("dropped")} THEN ${patch.dropped ? JSON.stringify(patch.dropped) : null}::jsonb ELSE dropped END,
      model = CASE WHEN ${has("model")} THEN ${patch.model ?? null} ELSE model END,
      updated_at = NOW()
    WHERE id = ${id}
    RETURNING *`
  return (rows[0] as IntroPageRow) ?? null
}

// ─── Views ─────────────────────────────────────────────────────────────

/** A salted hash of the visitor IP: enough to tell visits apart, never stored in the clear. */
export function hashIp(ip: string | null | undefined): string | null {
  if (!ip || ip === "unknown") return null
  const salt = process.env.IP_HASH_SALT || process.env.SESSION_SECRET || "warmintro"
  return crypto.createHash("sha256").update(`${salt}:${ip}`).digest("hex").slice(0, 16)
}

export interface RecordViewInput {
  pageId: string
  ip?: string | null
  userAgent?: string | null
  referer?: string | null
  sessionId?: string | null
  isAdmin?: boolean
  isBot?: boolean
}

/**
 * Records a view. For a real recipient (not an admin preview, not a bot) it also moves a draft or sent
 * page to "opened" and claims the first view. The claim is one conditional UPDATE, so of two visits that
 * land at the same moment exactly one gets `firstView: true`.
 */
export async function recordView(input: RecordViewInput): Promise<{ firstView: boolean }> {
  await sql`
    INSERT INTO intro_views (page_id, ip_hash, user_agent, referer, session_id, is_admin, is_bot)
    VALUES (${input.pageId}, ${hashIp(input.ip)}, ${input.userAgent?.slice(0, 500) ?? null}, ${input.referer?.slice(0, 500) ?? null},
            ${input.sessionId ?? null}, ${input.isAdmin ?? false}, ${input.isBot ?? false})`
  if (input.isAdmin || input.isBot) return { firstView: false }
  // Atomic claim: only the request that flips first_viewed_at from NULL sees a row back.
  const first = await sql`
    UPDATE intro_pages SET first_viewed_at = NOW(), updated_at = NOW()
    WHERE id = ${input.pageId} AND first_viewed_at IS NULL
    RETURNING id`
  await sql`
    UPDATE intro_pages SET status = 'opened', updated_at = NOW()
    WHERE id = ${input.pageId} AND status IN ('draft', 'sent')`
  return { firstView: first.length > 0 }
}

export interface ViewLogEntry {
  id: string
  viewed_at: string
  ip_hash: string | null
  user_agent: string | null
  referer: string | null
  session_id: string | null
  is_admin: boolean
  is_bot: boolean
}

export async function listViews(pageId: string, limit = 50): Promise<ViewLogEntry[]> {
  const rows = await sql`
    SELECT id::text, viewed_at, ip_hash, user_agent, referer, session_id, is_admin, is_bot
    FROM intro_views WHERE page_id = ${pageId} ORDER BY viewed_at DESC, id DESC LIMIT ${limit}`
  return rows as ViewLogEntry[]
}

// ─── Engagement events ─────────────────────────────────────────────────

export const EVENT_TYPES = ["scroll_depth", "cta_click", "profile_click", "source_click"] as const
export type IntroEventType = (typeof EVENT_TYPES)[number]

export async function recordEvent(pageId: string, sessionId: string | null, type: IntroEventType, value: Record<string, unknown>): Promise<void> {
  await sql`
    INSERT INTO intro_events (page_id, session_id, event_type, value)
    VALUES (${pageId}, ${sessionId}, ${type}, ${JSON.stringify(value)}::jsonb)`
}

export interface PageStats {
  views: number
  sessions: number
  lastViewedAt: string | null
  firstViewedAt: string | null
  maxScroll: number
  ctaClicks: number
  profileClicks: number
  sourceClicks: number
  adminPreviews: number
  botHits: number
}

export async function getStats(pageId: string): Promise<PageStats> {
  const [v, e, p] = await Promise.all([
    sql`
      SELECT
        COUNT(*) FILTER (WHERE NOT is_admin AND NOT is_bot)::int AS views,
        COUNT(DISTINCT session_id) FILTER (WHERE NOT is_admin AND NOT is_bot)::int AS sessions,
        MAX(viewed_at) FILTER (WHERE NOT is_admin AND NOT is_bot) AS last_viewed_at,
        COUNT(*) FILTER (WHERE is_admin)::int AS admin,
        COUNT(*) FILTER (WHERE is_bot AND NOT is_admin)::int AS bots
      FROM intro_views WHERE page_id = ${pageId}`,
    sql`
      SELECT
        COALESCE(MAX((value->>'percent')::int) FILTER (WHERE event_type = 'scroll_depth'), 0)::int AS max_scroll,
        COUNT(*) FILTER (WHERE event_type = 'cta_click')::int AS cta,
        COUNT(*) FILTER (WHERE event_type = 'profile_click')::int AS profile,
        COUNT(*) FILTER (WHERE event_type = 'source_click')::int AS source
      FROM intro_events WHERE page_id = ${pageId}`,
    sql`SELECT first_viewed_at FROM intro_pages WHERE id = ${pageId}`,
  ])
  return {
    views: v[0]?.views ?? 0,
    sessions: v[0]?.sessions ?? 0,
    lastViewedAt: v[0]?.last_viewed_at ?? null,
    firstViewedAt: p[0]?.first_viewed_at ?? null,
    maxScroll: e[0]?.max_scroll ?? 0,
    ctaClicks: e[0]?.cta ?? 0,
    profileClicks: e[0]?.profile ?? 0,
    sourceClicks: e[0]?.source ?? 0,
    adminPreviews: v[0]?.admin ?? 0,
    botHits: v[0]?.bots ?? 0,
  }
}

/** Totals for the overview header. */
export async function overviewStats(): Promise<{ pages: number; opened: number; replied: number; views: number }> {
  const rows = await sql`
    SELECT
      (SELECT COUNT(*) FROM intro_pages)::int AS pages,
      (SELECT COUNT(*) FROM intro_pages WHERE first_viewed_at IS NOT NULL)::int AS opened,
      (SELECT COUNT(*) FROM intro_pages WHERE status IN ('replied', 'meeting'))::int AS replied,
      (SELECT COUNT(*) FROM intro_views WHERE NOT is_admin AND NOT is_bot)::int AS views`
  return rows[0] as { pages: number; opened: number; replied: number; views: number }
}

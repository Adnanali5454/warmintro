import { NextResponse } from "next/server"

import { apiKeyAuthorized } from "@/lib/api-key"
import { getClientIp, rateLimit } from "@/lib/rate-limit"
import { siteUrl } from "@/lib/site"
import type { IntroPageRow, PageStats } from "./db"
import { fillMessage } from "./types"

/** Bearer key check plus a per-IP limit for /api/v1. Returns a response to send, or null to continue. */
export async function v1Guard(request: Request): Promise<NextResponse | null> {
  if (!apiKeyAuthorized(request.headers.get("authorization"))) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  const limit = await rateLimit(`v1:${getClientIp(request)}`, 120, 60 * 1000)
  if (!limit.success) return NextResponse.json({ error: "Too many requests" }, { status: 429 })
  return null
}

/** The public shape of a page: no brief text, profile snapshot or research log. */
export function publicPage(page: IntroPageRow, stats?: PageStats) {
  const url = `${siteUrl()}/i/${page.slug}`
  return {
    id: page.id,
    slug: page.slug,
    url,
    recipient: { name: page.recipient_name, company: page.recipient_company, role: page.recipient_role },
    status: page.status,
    theme: page.theme,
    tone: page.tone,
    model: page.model,
    message: { subject: page.message_subject, body: fillMessage(page.message_body, url) },
    first_viewed_at: page.first_viewed_at,
    created_at: page.created_at,
    ...(stats ? { stats } : {}),
  }
}

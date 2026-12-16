import { after, NextResponse } from "next/server"

import { beaconContext, cleanSessionId } from "@/lib/intro/beacon"
import { EVENT_TYPES, recordEvent, type IntroEventType } from "@/lib/intro/db"
import { safeUrl } from "@/lib/intro/grounding"
import { notifyCtaClick } from "@/lib/intro/notify"

type Ctx = { params: Promise<{ slug: string }> }

/** Public: scroll depth and link clicks from the page. Ignored for admin previews and bots. */
export async function POST(request: Request, { params }: Ctx) {
  const { slug } = await params
  const ctx = await beaconContext(request, slug)
  if ("error" in ctx) return new NextResponse(null, { status: ctx.error })
  const body = await request.json().catch(() => ({}))
  const type = body?.type as IntroEventType
  if (!EVENT_TYPES.includes(type)) return NextResponse.json({ error: "Unknown event type" }, { status: 400 })
  if (ctx.isAdmin || ctx.isBot) return new NextResponse(null, { status: 204 })

  let value: Record<string, unknown>
  if (type === "scroll_depth") {
    const percent = Math.round(Number(body?.value?.percent))
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) return NextResponse.json({ error: "percent must be 0 to 100" }, { status: 400 })
    value = { percent }
  } else {
    value = { href: safeUrl(String(body?.value?.href ?? "")) || null }
  }
  await recordEvent(ctx.page.id, cleanSessionId(body?.sessionId), type, value)
  if (type === "cta_click") after(() => notifyCtaClick(ctx.page, value.href as string | null))
  return new NextResponse(null, { status: 204 })
}

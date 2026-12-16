import { after, NextResponse } from "next/server"

import { cleanSessionId, beaconContext } from "@/lib/intro/beacon"
import { recordView } from "@/lib/intro/db"
import { notifyFirstView } from "@/lib/intro/notify"

type Ctx = { params: Promise<{ slug: string }> }

/** Public: the page reports one view per load. Admin previews and bots are stored but never count as opens. */
export async function POST(request: Request, { params }: Ctx) {
  const { slug } = await params
  const ctx = await beaconContext(request, slug)
  if ("error" in ctx) return new NextResponse(null, { status: ctx.error })
  const body = await request.json().catch(() => ({}))
  const referer = typeof body?.referrer === "string" ? body.referrer.slice(0, 500) : request.headers.get("referer")
  const { firstView } = await recordView({
    pageId: ctx.page.id,
    ip: ctx.ip,
    userAgent: ctx.userAgent,
    referer: referer || null,
    sessionId: cleanSessionId(body?.sessionId),
    isAdmin: ctx.isAdmin,
    isBot: ctx.isBot,
  })
  if (firstView) after(() => notifyFirstView(ctx.page, { userAgent: ctx.userAgent, referer: referer || null }))
  return new NextResponse(null, { status: 204 })
}

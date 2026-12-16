import { NextResponse } from "next/server"

import { aiSummary } from "@/lib/ai"
import { isMailConfigured } from "@/lib/mailer"
import { admin } from "@/lib/route"
import { getProfile, saveProfile } from "@/lib/settings"
import { webhookTargets } from "@/lib/webhooks"

function status() {
  return {
    ai: aiSummary(),
    mail: isMailConfigured(),
    adminEmail: Boolean(process.env.ADMIN_EMAIL),
    webhooks: webhookTargets().length,
    apiKey: Boolean(process.env.WARMINTRO_API_KEY && process.env.WARMINTRO_API_KEY.length >= 24),
  }
}

export const GET = admin("profile.get", async () => NextResponse.json({ profile: await getProfile(), status: status() }))

export const PUT = admin("profile.save", async (request) => {
  const body = await request.json().catch(() => null)
  if (!body || typeof body !== "object") return NextResponse.json({ error: "Send a JSON body." }, { status: 400 })
  try {
    return NextResponse.json({ profile: await saveProfile(body), status: status() })
  } catch (err) {
    const issue = (err as { issues?: { path: unknown[]; message: string }[] }).issues?.[0]
    if (issue) return NextResponse.json({ error: `${issue.path.join(".") || "profile"}: ${issue.message}` }, { status: 400 })
    throw err
  }
})

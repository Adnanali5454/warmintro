import { NextResponse } from "next/server"
import { z } from "zod"

import { parseBody } from "@/lib/http"
import { getPage, updatePage } from "@/lib/intro/db"
import { regenerateSection } from "@/lib/intro/generate"
import { SECTIONS } from "@/lib/intro/types"
import { getClientIp, rateLimit } from "@/lib/rate-limit"
import { adminById, notFound } from "@/lib/route"
import { getProfile } from "@/lib/settings"

export const maxDuration = 300

const Body = z.object({
  section: z.enum(SECTIONS),
  feedback: z.string().trim().max(2000).optional().nullable(),
})

export const POST = adminById("intros.regenerate", async (id, request) => {
  const limit = await rateLimit(`regen:${getClientIp(request)}`, 30, 60 * 60 * 1000)
  if (!limit.success) return NextResponse.json({ error: "Too many rewrites this hour. Try again later." }, { status: 429 })
  const parsed = await parseBody(request, Body)
  if ("error" in parsed) return parsed.error
  const page = await getPage(id)
  if (!page) return notFound()

  const profile = await getProfile()
  const result = await regenerateSection(
    {
      section: parsed.data.section,
      feedback: parsed.data.feedback,
      brief: {
        recipientName: page.recipient_name,
        recipientCompany: page.recipient_company,
        recipientRole: page.recipient_role,
        recipientUrl: page.recipient_url,
        recipientNotes: page.recipient_notes,
        briefUrl: page.brief_url,
        briefText: page.brief_text,
        tone: page.tone,
      },
      current: { content: page.content, messageSubject: page.message_subject, messageBody: page.message_body },
    },
    profile,
  )
  const keptDropped = page.dropped.filter((d) => d.section !== parsed.data.section)
  const updated = await updatePage(id, {
    content: result.content,
    message_subject: result.messageSubject,
    message_body: result.messageBody,
    dropped: [...keptDropped, ...result.dropped],
  })
  return NextResponse.json({ page: updated, dropped: result.dropped, model: result.model })
})

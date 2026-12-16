import { NextResponse } from "next/server"
import { z } from "zod"

import { parseBody } from "@/lib/http"
import { deletePage, ensureUniqueSlug, getPage, getStats, listViews, updatePage } from "@/lib/intro/db"
import { sanitizeEdited } from "@/lib/intro/grounding"
import { STATUS_IDS, THEME_IDS, TONE_IDS } from "@/lib/intro/types"
import { adminById, notFound } from "@/lib/route"

export const GET = adminById("intros.get", async (id) => {
  const page = await getPage(id)
  if (!page) return notFound()
  const [stats, views] = await Promise.all([getStats(id), listViews(id, 100)])
  return NextResponse.json({ page, stats, views })
})

const Patch = z
  .object({
    slug: z.string().trim().min(1).max(80).regex(/^[a-z0-9-]+$/i, "Use letters, numbers and dashes"),
    recipient_name: z.string().trim().min(1).max(120),
    recipient_company: z.string().trim().max(160).nullable(),
    recipient_role: z.string().trim().max(160).nullable(),
    content: z.unknown(),
    message_subject: z.string().max(200),
    message_body: z.string().max(5000),
    theme: z.enum(THEME_IDS),
    tone: z.enum(TONE_IDS),
    status: z.enum(STATUS_IDS),
  })
  .partial()
  .strict()

export const PATCH = adminById("intros.update", async (id, request) => {
  const parsed = await parseBody(request, Patch)
  if ("error" in parsed) return parsed.error
  const { content, slug, ...rest } = parsed.data
  const patch: Parameters<typeof updatePage>[1] = { ...rest }
  // Your own edits skip the evidence check (you are the source), but links are still checked for safety.
  if (content !== undefined) patch.content = sanitizeEdited(content)
  if (slug !== undefined) {
    const wanted = slug.toLowerCase()
    const free = await ensureUniqueSlug(wanted, id)
    if (free !== wanted) return NextResponse.json({ error: `The address "${wanted}" is taken. Try "${free}".` }, { status: 409 })
    patch.slug = free
  }
  const page = await updatePage(id, patch)
  return page ? NextResponse.json({ page }) : notFound()
})

export const DELETE = adminById("intros.delete", async (id) => {
  return (await deletePage(id)) ? NextResponse.json({ ok: true }) : notFound()
})

/**
 * Alerts. The first real visit to a page sends one email (to the profile's notify_email, else ADMIN_EMAIL)
 * and an intro.opened webhook. A click on the call to action sends an intro.cta_clicked webhook.
 * Both are best effort: a failure is logged and never reaches the visitor.
 */
import { sendMail } from "@/lib/mailer"
import { getProfile } from "@/lib/settings"
import { siteName, siteUrl } from "@/lib/site"
import { escapeHtml } from "@/lib/utils"
import { sendWebhook } from "@/lib/webhooks"
import type { IntroPageRow } from "./db"

export function describeVisitor(userAgent: string | null, referer: string | null): string {
  const parts: string[] = []
  if (userAgent) parts.push(userAgent.slice(0, 160))
  if (referer) {
    try {
      parts.push(`from ${new URL(referer).host}`)
    } catch {
      /* not a URL: leave it out */
    }
  }
  return parts.join(", ") || "unknown browser"
}

export async function notifyFirstView(page: Pick<IntroPageRow, "id" | "slug" | "recipient_name" | "recipient_company">, visitor: { userAgent: string | null; referer: string | null }): Promise<void> {
  const who = page.recipient_company ? `${page.recipient_name} (${page.recipient_company})` : page.recipient_name
  const pageUrl = `${siteUrl()}/i/${page.slug}`
  const editUrl = `${siteUrl()}/admin/pages/${page.id}`
  const tasks: Promise<unknown>[] = [
    sendWebhook("intro.opened", { id: page.id, slug: page.slug, recipient: page.recipient_name, company: page.recipient_company, url: pageUrl }),
  ]
  try {
    const profile = await getProfile()
    const to = profile.notify_email || process.env.ADMIN_EMAIL
    if (to) {
      const text = `${who} just opened the page you made for them.\n\nPage: ${pageUrl}\nDetails: ${editUrl}\nVisitor: ${describeVisitor(visitor.userAgent, visitor.referer)}\n\nThis is the only alert for this page.`
      tasks.push(
        sendMail({
          to,
          subject: `${who} opened your intro page`,
          text,
          html: `<p><strong>${escapeHtml(who)}</strong> just opened the page you made for them.</p>
<p><a href="${escapeHtml(pageUrl)}">View the page</a> &middot; <a href="${escapeHtml(editUrl)}">See views and edit</a></p>
<p style="color:#666;font-size:13px">Visitor: ${escapeHtml(describeVisitor(visitor.userAgent, visitor.referer))}<br>This is the only alert for this page. Sent by ${escapeHtml(siteName())}.</p>`,
        }),
      )
    }
  } catch (err) {
    console.warn("[notify] could not read the profile:", err instanceof Error ? err.message : err)
  }
  const results = await Promise.allSettled(tasks)
  for (const r of results) if (r.status === "rejected") console.warn("[notify] first-view alert failed:", r.reason)
}

export async function notifyCtaClick(page: Pick<IntroPageRow, "id" | "slug" | "recipient_name">, href: string | null): Promise<void> {
  await sendWebhook("intro.cta_clicked", { id: page.id, slug: page.slug, recipient: page.recipient_name, href })
}

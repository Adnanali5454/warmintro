/**
 * Reads a brief (job description, project page, RFP) from a URL when you give a link instead of text.
 *
 * Goes through lib/fetch-safe, so private and loopback addresses are refused, redirects are checked hop
 * by hop, and the body is capped. Pages that render with JavaScript (many applicant tracking systems)
 * come back nearly empty; then the text is left for the AI's own web_fetch, or you paste it.
 */
import { fetchPage } from "@/lib/fetch-safe"

export const MAX_BRIEF_CHARS = 30_000
export const MAX_NOTES_CHARS = 12_000
/** Below this many characters a fetched page is treated as "probably rendered by JavaScript". */
export const MIN_BRIEF_CHARS = 400

/** Small HTML to text: drops scripts, styles and tags, decodes common entities, collapses whitespace. */
export function htmlToText(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|template|svg|head)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|ul|ol)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => {
      const code = Number(n)
      return Number.isInteger(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ""
    })
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => {
      const code = parseInt(h, 16)
      return Number.isInteger(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ""
    })
    .replace(/&amp;/gi, "&")
    .replace(/[ \t\f\v\r]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
}

export interface BriefResolution {
  text: string
  source: "paste" | "url" | "deferred" | "none"
  note?: string
}

type PageLoader = (url: string) => Promise<{ status: number; contentType: string; body: string }>

/** Pasted text wins; otherwise fetch the URL; a thin or failed fetch is left for the AI to read itself. */
export async function resolveBrief(
  input: { briefText?: string | null; briefUrl?: string | null },
  load: PageLoader = (u) => fetchPage(u, { timeoutMs: 10_000, maxBytes: 2_000_000 }),
): Promise<BriefResolution> {
  const pasted = input.briefText?.trim()
  if (pasted) return { text: pasted.slice(0, MAX_BRIEF_CHARS), source: "paste" }
  const url = input.briefUrl?.trim()
  if (!url) return { text: "", source: "none" }
  try {
    const page = await load(url)
    if (page.status >= 400) return { text: "", source: "deferred", note: `The brief URL answered HTTP ${page.status}.` }
    if (!/text\/(html|plain)|application\/xhtml/i.test(page.contentType)) {
      return { text: "", source: "deferred", note: `The brief URL is ${page.contentType || "not a web page"}; paste the text instead.` }
    }
    const text = (/html/i.test(page.contentType) ? htmlToText(page.body) : page.body.trim()).slice(0, MAX_BRIEF_CHARS)
    if (text.length < MIN_BRIEF_CHARS) {
      return { text: "", source: "deferred", note: "The brief page had almost no text (it probably renders with JavaScript)." }
    }
    return { text, source: "url" }
  } catch (err) {
    return { text: "", source: "deferred", note: `Could not read the brief URL: ${err instanceof Error ? err.message : "fetch failed"}` }
  }
}

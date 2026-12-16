/**
 * The grounding check: every claim on a generated page must point at evidence the app can verify.
 *
 *   - A fit item or proof point stays only when its `quote` really appears in your profile text.
 *   - A metric stays only when every number in it appears in your profile.
 *   - A common-ground item stays only when its source URL is one the model actually saw during research
 *     (or one you supplied), and is a plain http(s) link.
 *
 * Prompts ask the model for the same rules; this module enforces them after the fact, because a prompt is
 * a request and not a guarantee. Removed items are returned in `dropped` so the editor can show them.
 * Pure functions, no I/O: unit tested in tests/lib/grounding.test.ts.
 */
import type { CommonGroundItem, DroppedItem, FitItem, IntroContent, ProofPoint } from "./types"

export const MAX_ITEMS = 5
const MIN_QUOTE_CHARS = 12

const LIMITS = {
  short: 300,
  medium: 700,
  about: 4000,
  url: 2000,
}

/** Lower-cases and flattens text so a quote matches its source despite Markdown, curly quotes or wrapping. */
export function normalizeForMatch(text: string): string {
  return text
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[‘’‚‛′]/g, "'")
    .replace(/[“”„‟″]/g, '"')
    .replace(/[‐-―−]/g, "-")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // markdown links keep their text
    .replace(/(^|\n)\s*(?:[-*+]|\d+[.)]|#{1,6}|>)\s+/g, "$1") // list markers, headings, quotes
    .replace(/[*_`~]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
}

/** Strips the punctuation a model tends to add or drop around a quote. */
function trimQuote(s: string): string {
  return s.replace(/^[\s"'.,;:()[\]-]+|[\s"'.,;:()[\]-]+$/g, "")
}

/**
 * True when the quote appears in the profile. A quote may skip words with an ellipsis ("led ... teams");
 * then every fragment must appear, in order.
 */
export function quoteFound(quote: string, profile: string): boolean {
  const q = normalizeForMatch(quote)
  if (!q) return false
  const fragments = q
    .split(/\.{3,}|…/)
    .map(trimQuote)
    .filter(Boolean)
  if (fragments.length === 0) return false
  if (fragments.join(" ").length < MIN_QUOTE_CHARS) return false
  const hay = normalizeForMatch(profile)
  let from = 0
  for (const f of fragments) {
    const at = hay.indexOf(f, from)
    if (at < 0) return false
    from = at + f.length
  }
  return true
}

/** Every number in the metric ("$2.4M", "+18 NPS", "1,200 rooms") must appear in the profile. */
export function metricGrounded(metric: string, profile: string): boolean {
  const numbers = metric.match(/\d+(?:[.,]\d+)*/g)
  if (!numbers) return true
  const hay = profile.replace(/(\d),(?=\d{3}\b)/g, "$1")
  return numbers.every((n) => {
    const plain = n.replace(/,(?=\d{3}\b)/g, "")
    return new RegExp(`(^|[^\\d.])${plain.replace(/\./g, "\\.")}(?![\\d])`).test(hay)
  })
}

/** Returns the URL when it is a plain http(s) link, otherwise "". */
export function safeUrl(value: unknown): string {
  if (typeof value !== "string") return ""
  const s = value.trim()
  if (!s || s.length > LIMITS.url) return ""
  try {
    const u = new URL(s)
    if (u.protocol !== "http:" && u.protocol !== "https:") return ""
    if (u.username || u.password) return ""
    return u.toString()
  } catch {
    return ""
  }
}

/** A comparable form of a URL: lower-case host, no hash, no trailing slash, no tracking parameters. */
export function urlKey(value: string): string {
  try {
    const u = new URL(value)
    u.hash = ""
    for (const p of [...u.searchParams.keys()]) {
      if (/^(utm_|fbclid$|gclid$|ref$|trk)/i.test(p)) u.searchParams.delete(p)
    }
    const host = u.hostname.toLowerCase().replace(/^www\./, "")
    const path = u.pathname.replace(/\/+$/, "")
    const query = u.searchParams.toString()
    return `${host}${path}${query ? `?${query}` : ""}`
  } catch {
    return ""
  }
}

export function urlSet(urls: Array<string | null | undefined>): Set<string> {
  const out = new Set<string>()
  for (const u of urls) {
    const safe = safeUrl(u)
    if (safe) out.add(urlKey(safe))
  }
  return out
}

function str(v: unknown, max: number): string {
  if (typeof v !== "string") return ""
  return v.replace(/\u0000/g, "").trim().slice(0, max)
}

function arr(v: unknown): unknown[] {
  return Array.isArray(v) ? v : []
}

function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
}

/** Coerces anything into the IntroContent shape: right types, trimmed, length-capped, at most 5 per list. */
export function coerceContent(raw: unknown): IntroContent {
  const c = obj(raw)
  const hero = obj(c.hero)
  const cta = obj(c.cta)
  return {
    hero: {
      greeting: str(hero.greeting, LIMITS.short),
      headline: str(hero.headline, LIMITS.short),
      subheadline: str(hero.subheadline, LIMITS.medium),
    },
    fit: arr(c.fit)
      .map((x) => obj(x))
      .map((x) => ({
        requirement: str(x.requirement, LIMITS.short),
        evidence: str(x.evidence, LIMITS.medium),
        quote: str(x.quote, LIMITS.medium),
      }))
      .filter((x) => x.requirement || x.evidence)
      .slice(0, MAX_ITEMS),
    commonGround: arr(c.commonGround)
      .map((x) => obj(x))
      .map((x) => ({ point: str(x.point, LIMITS.medium), sourceUrl: str(x.sourceUrl, LIMITS.url) }))
      .filter((x) => x.point)
      .slice(0, MAX_ITEMS),
    proofPoints: arr(c.proofPoints)
      .map((x) => obj(x))
      .map((x) => {
        const p: ProofPoint = {
          title: str(x.title, LIMITS.short),
          description: str(x.description, LIMITS.medium),
          requirement: str(x.requirement, LIMITS.short),
          quote: str(x.quote, LIMITS.medium),
        }
        const metric = str(x.metric, 60)
        if (metric) p.metric = metric
        return p
      })
      .filter((x) => x.title || x.description)
      .slice(0, MAX_ITEMS),
    about: str(c.about, LIMITS.about),
    cta: { text: str(cta.text, 80), href: str(cta.href, LIMITS.url) },
  }
}

export interface GroundingOptions {
  /** Your profile text: the only evidence about you. */
  profile: string
  /** URLs the model saw or you supplied. `null` skips the URL check (used for hand-edited content). */
  allowedUrls: Set<string> | null
  /** Used when the CTA link is missing or not a safe URL. */
  defaultCta: { text: string; href: string }
}

/** Applies the grounding rules. Returns the cleaned content and every item it removed. */
export function groundContent(raw: unknown, opts: GroundingOptions): { content: IntroContent; dropped: DroppedItem[] } {
  const content = coerceContent(raw)
  const dropped: DroppedItem[] = []

  const fit: FitItem[] = []
  for (const item of content.fit) {
    if (!quoteFound(item.quote, opts.profile)) {
      dropped.push({ section: "fit", reason: "Its quote is not in your profile.", item })
      continue
    }
    fit.push(item)
  }

  const proofPoints: ProofPoint[] = []
  for (const item of content.proofPoints) {
    if (!quoteFound(item.quote, opts.profile)) {
      dropped.push({ section: "proofPoints", reason: "Its quote is not in your profile.", item })
      continue
    }
    if (item.metric && !metricGrounded(item.metric, opts.profile)) {
      dropped.push({ section: "proofPoints", reason: `The metric "${item.metric}" is not in your profile, so it was removed.`, item: { ...item } })
      delete item.metric
    }
    proofPoints.push(item)
  }

  const commonGround: CommonGroundItem[] = []
  for (const item of content.commonGround) {
    const url = safeUrl(item.sourceUrl)
    if (!url) {
      dropped.push({ section: "commonGround", reason: "It has no valid source link.", item })
      continue
    }
    if (opts.allowedUrls && !opts.allowedUrls.has(urlKey(url))) {
      dropped.push({ section: "commonGround", reason: "Its source link was not read during research.", item })
      continue
    }
    commonGround.push({ point: item.point, sourceUrl: url })
  }

  const href = safeUrl(content.cta.href) || safeUrl(opts.defaultCta.href)
  const cta = { text: content.cta.text || opts.defaultCta.text, href }

  return { content: { ...content, fit, proofPoints, commonGround, cta }, dropped }
}

/**
 * For content a person edited by hand: same shape rules and safe links, but no evidence checks, because
 * the author is vouching for it. Links that are not http(s) are blanked so the public page never renders
 * a `javascript:` URL.
 */
export function sanitizeEdited(raw: unknown): IntroContent {
  const c = coerceContent(raw)
  return {
    ...c,
    commonGround: c.commonGround.map((x) => ({ point: x.point, sourceUrl: safeUrl(x.sourceUrl) })),
    cta: { text: c.cta.text, href: safeUrl(c.cta.href) },
  }
}

/** True when the profile still holds template placeholders such as __FILL_IN__. */
export function hasPlaceholders(text: string): boolean {
  return /__FILL_IN(_[A-Z_]+)?__/.test(text)
}

/**
 * Slug helpers for intro pages.
 *
 * Default slug is `<firstname>-<company>`, slugified. Caller is expected
 * to call ensureUniqueSlug() against the DB and append `-2`, `-3`, …
 * on collisions. Pure string functions here so they can be unit-tested
 * without a database.
 */

export function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "") // strip diacritics
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
}

export function defaultSlug(recipientName: string, recipientCompany?: string | null): string {
  const first = recipientName.trim().split(/\s+/)[0] || ""
  const parts = [first, recipientCompany || ""].map(slugify).filter(Boolean)
  return parts.join("-") || slugify(recipientName) || "intro"
}

export function nextSlugCandidate(base: string, attempt: number): string {
  if (attempt <= 1) return base
  return `${base}-${attempt}`
}

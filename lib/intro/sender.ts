/** Browser-safe: used by the public page and the editor. */

/** Initials for the signature seal on the public page ("Ada Lovelace" becomes "AL"). */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return "·"
  const first = parts[0][0] ?? ""
  const last = parts.length > 1 ? parts[parts.length - 1][0] ?? "" : ""
  return (first + last).toUpperCase()
}

/** The sender block of a page, read from the profile snapshot stored with it. */
export function senderFromSnapshot(snapshot: string | null | undefined) {
  let p: Record<string, unknown> = {}
  try {
    p = JSON.parse(snapshot || "{}") ?? {}
  } catch {
    /* an old or hand-edited row: fall back to blanks */
  }
  const str = (k: string) => (typeof p[k] === "string" ? (p[k] as string) : "")
  const name = str("name")
  return { name, headline: str("headline"), website: str("website"), linkedinUrl: str("linkedin_url"), initials: initials(name) }
}

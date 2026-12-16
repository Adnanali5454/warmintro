import crypto from "crypto"

/**
 * Bearer key for the small public API (/api/v1/intros, /api/v1/jobs), so Zapier, Make, n8n, a script or an
 * AI agent can start pages and read their engagement. Off unless WARMINTRO_API_KEY (24+ characters) is set. Compared in constant time.
 */
export function apiKeyAuthorized(header: string | null | undefined): boolean {
  const key = process.env.WARMINTRO_API_KEY
  if (!key || key.length < 24 || !header?.startsWith("Bearer ")) return false
  const a = crypto.createHash("sha256").update(header.slice(7)).digest()
  const b = crypto.createHash("sha256").update(key).digest()
  return crypto.timingSafeEqual(a, b)
}

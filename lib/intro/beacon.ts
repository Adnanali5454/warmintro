import { isAdmin } from "@/lib/admin-auth"
import { getClientIp, rateLimit } from "@/lib/rate-limit"
import { getPageBySlug } from "./db"
import { isBotUA } from "./ua"

/** Shared checks for the two public beacons: a known page, a rate limit, and who is visiting. */
export async function beaconContext(request: Request, slug: string) {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return { error: 404 as const }
  const ip = getClientIp(request)
  const limit = await rateLimit(`beacon:${ip}:${slug}`, 60, 10 * 60 * 1000)
  if (!limit.success) return { error: 429 as const }
  const page = await getPageBySlug(slug)
  if (!page) return { error: 404 as const }
  const userAgent = request.headers.get("user-agent")
  return { page, ip, userAgent, isBot: isBotUA(userAgent), isAdmin: await isAdmin() }
}

/** Session ids come from the browser: keep only a short, safe token. */
export function cleanSessionId(v: unknown): string | null {
  return typeof v === "string" && /^[A-Za-z0-9_-]{8,64}$/.test(v) ? v : null
}

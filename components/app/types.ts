// Shapes the admin pages read from the API. Type-only imports, so no server code reaches the browser.
export type { IntroListItem, IntroPageRow, PageStats, ViewLogEntry } from "@/lib/intro/db"
export type { JobRow } from "@/lib/intro/jobs"
export type { Profile } from "@/lib/settings"

export type SetupStatus = {
  ai: { provider: "anthropic" | "openai" | null; model: string | null; research: "current" | "basic" | "off" }
  mail: boolean
  adminEmail: boolean
  webhooks: number
  apiKey: boolean
}

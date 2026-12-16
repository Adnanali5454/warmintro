import { z } from "zod"

import { sql } from "@/lib/db"
import { THEME_IDS, TONE_IDS } from "@/lib/intro/types"

/**
 * Your sender profile. It is the only evidence the generator may use about you: every claim on a page
 * must quote a line of `resume`. Edit it in Settings; nothing here is sent anywhere except to the AI
 * provider you configure.
 */
const optionalUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => v === "" || /^https?:\/\/\S+$/i.test(v), "Use a full http(s) link")
  .default("")

export const Profile = z.object({
  name: z.string().trim().max(120).default(""),
  headline: z.string().trim().max(200).default(""),
  resume: z.string().max(40_000).default(""),
  website: optionalUrl,
  linkedin_url: optionalUrl,
  cta_text: z.string().trim().max(80).default("Book a call"),
  cta_url: optionalUrl,
  default_theme: z.enum(THEME_IDS).default("midnight"),
  default_tone: z.enum(TONE_IDS).default("warm"),
  /** Where first-view alerts go. Falls back to ADMIN_EMAIL. */
  notify_email: z.string().trim().max(254).default(""),
})
export type Profile = z.infer<typeof Profile>

async function getSetting<T>(key: string): Promise<T | null> {
  const rows = await sql`SELECT value FROM settings WHERE key = ${key}`
  return rows[0] ? (rows[0].value as T) : null
}

async function setSetting(key: string, value: unknown): Promise<void> {
  await sql`
    INSERT INTO settings (key, value, updated_at) VALUES (${key}, ${JSON.stringify(value)}::jsonb, NOW())
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`
}

export { getSetting, setSetting }

export async function getProfile(): Promise<Profile> {
  const stored = (await getSetting<Partial<Profile>>("profile")) ?? {}
  const parsed = Profile.safeParse(stored)
  return parsed.success ? parsed.data : Profile.parse({})
}

export async function saveProfile(input: unknown): Promise<Profile> {
  const clean = Profile.parse(input)
  await setSetting("profile", clean)
  return clean
}

export { initials } from "@/lib/intro/sender"

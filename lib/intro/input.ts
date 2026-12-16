import { z } from "zod"

import { MAX_BRIEF_CHARS, MAX_NOTES_CHARS } from "./ingest"
import { THEME_IDS, TONE_IDS, type IntroBrief, type IntroTheme, type IntroTone } from "./types"

/**
 * The request body for a new page, shared by the admin route, the v1 API and the job runner, so all
 * three accept exactly the same thing.
 */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .nullable()
    .transform((v) => (v ? v : null))

const optionalUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((v) => v === "" || /^https?:\/\/[^\s@]+$/i.test(v), "Use a full http(s) link")
  .optional()
  .nullable()
  .transform((v) => (v ? v : null))

export const CreateIntroInput = z
  .object({
    recipientName: z.string().trim().min(1, "Who is this page for?").max(120),
    recipientCompany: optionalText(160),
    recipientRole: optionalText(160),
    recipientUrl: optionalUrl,
    recipientNotes: optionalText(MAX_NOTES_CHARS),
    briefUrl: optionalUrl,
    briefText: z.string().max(MAX_BRIEF_CHARS).optional().nullable().transform((v) => v?.trim() ?? ""),
    tone: z.enum(TONE_IDS).optional().nullable(),
    theme: z.enum(THEME_IDS).optional().nullable(),
    slug: z
      .string()
      .trim()
      .max(80)
      .regex(/^[a-z0-9-]*$/i, "Use letters, numbers and dashes")
      .optional()
      .nullable(),
  })
  .refine((v) => v.briefText.length > 0 || Boolean(v.briefUrl), {
    message: "Paste the brief or give its URL",
    path: ["briefText"],
  })
export type CreateIntroInput = z.infer<typeof CreateIntroInput>

/** Fills in the profile defaults and returns what the generator and the job need. */
export function toBrief(input: CreateIntroInput, defaults: { tone: IntroTone; theme: IntroTheme }): { brief: IntroBrief; theme: IntroTheme; slug: string | null } {
  return {
    brief: {
      recipientName: input.recipientName,
      recipientCompany: input.recipientCompany,
      recipientRole: input.recipientRole,
      recipientUrl: input.recipientUrl,
      recipientNotes: input.recipientNotes,
      briefUrl: input.briefUrl,
      briefText: input.briefText,
      tone: input.tone ?? defaults.tone,
    },
    theme: input.theme ?? defaults.theme,
    slug: input.slug?.toLowerCase() || null,
  }
}

/**
 * Shared types for intro pages. Browser-safe: no database or Node imports, so client components can use it.
 *
 * `IntroContent` is what is stored in intro_pages.content and rendered at /i/[slug]. Adding optional
 * fields is fine; renaming or removing one breaks pages that were already generated.
 */

/** Visual theme of the public page. */
export const INTRO_THEMES = [
  { id: "midnight", label: "Midnight", description: "Near-black navy with gold and a serif headline." },
  { id: "atelier", label: "Atelier", description: "Light editorial: cream paper, navy ink, wine accent." },
  { id: "monolith", label: "Monolith", description: "Black and white with one lime accent and square corners." },
] as const
export type IntroTheme = (typeof INTRO_THEMES)[number]["id"]
export const THEME_IDS = INTRO_THEMES.map((t) => t.id) as [IntroTheme, ...IntroTheme[]]
export const isIntroTheme = (v: unknown): v is IntroTheme => THEME_IDS.includes(v as IntroTheme)

/** Voice for the writing. The same tone is used when a single section is rewritten later. */
export const INTRO_TONES = [
  { id: "warm", label: "Warm", description: "Friendly and personable without being overfamiliar." },
  { id: "direct", label: "Direct", description: "Tight, executive prose. Short sentences, no warm-up." },
  { id: "technical", label: "Technical", description: "Precise and concrete. Mechanics and numbers over story." },
  { id: "playful", label: "Playful", description: "Lighter and conversational, still professional." },
] as const
export type IntroTone = (typeof INTRO_TONES)[number]["id"]
export const TONE_IDS = INTRO_TONES.map((t) => t.id) as [IntroTone, ...IntroTone[]]
export const isIntroTone = (v: unknown): v is IntroTone => TONE_IDS.includes(v as IntroTone)

/**
 * Outreach status. `draft` and `sent` move to `opened` on the first real view; the later states are only
 * ever set by a person, and view tracking never overrides them.
 */
export const INTRO_STATUSES = [
  { id: "draft", label: "Draft" },
  { id: "sent", label: "Sent" },
  { id: "opened", label: "Opened" },
  { id: "replied", label: "Replied" },
  { id: "meeting", label: "Meeting booked" },
  { id: "passed", label: "Passed" },
] as const
export type IntroStatus = (typeof INTRO_STATUSES)[number]["id"]
export const STATUS_IDS = INTRO_STATUSES.map((s) => s.id) as [IntroStatus, ...IntroStatus[]]
export const isIntroStatus = (v: unknown): v is IntroStatus => STATUS_IDS.includes(v as IntroStatus)

export interface IntroHero {
  greeting: string
  headline: string
  subheadline: string
}

/** One requirement from the brief, answered with evidence from your profile. */
export interface FitItem {
  requirement: string
  evidence: string
  /** The line of your profile that backs the evidence, copied word for word. */
  quote: string
}

/** Something you and the recipient share, with the public page it was read on. */
export interface CommonGroundItem {
  point: string
  sourceUrl: string
}

export interface ProofPoint {
  title: string
  description: string
  /** Optional figure, only when the same figure appears in your profile. */
  metric?: string
  /** The requirement in the brief that this proof point answers. */
  requirement: string
  /** The line of your profile it rests on, word for word. */
  quote: string
}

export interface IntroCta {
  text: string
  href: string
}

export interface IntroContent {
  hero: IntroHero
  fit: FitItem[]
  commonGround: CommonGroundItem[]
  proofPoints: ProofPoint[]
  about: string
  cta: IntroCta
}

export const SECTIONS = ["hero", "fit", "commonGround", "proofPoints", "about", "cta", "message"] as const
export type Section = (typeof SECTIONS)[number]
export const isSection = (v: unknown): v is Section => SECTIONS.includes(v as Section)

/** What the generator works from. */
export interface IntroBrief {
  recipientName: string
  recipientCompany?: string | null
  recipientRole?: string | null
  /** The recipient's public profile URL (LinkedIn, personal site). */
  recipientUrl?: string | null
  /** Text you captured about the recipient (their profile, a post, an article). */
  recipientNotes?: string | null
  /** The brief: a job description, a project brief, an RFP, or your own notes on what they need. */
  briefUrl?: string | null
  briefText: string
  tone: IntroTone
}

/** One search or page read during research, kept on the page for audit. */
export interface ResearchStep {
  type: "search" | "fetch"
  query?: string
  url?: string
  resultUrls?: string[]
  snippet?: string
  error?: string
}

/** Items the grounding check removed, and why. Shown in the editor so nothing disappears silently. */
export interface DroppedItem {
  section: "fit" | "commonGround" | "proofPoints"
  reason: string
  item: unknown
}

export interface GeneratedIntro {
  content: IntroContent
  messageSubject: string
  messageBody: string
  /** "anthropic:<model>", "openai:<model>" or "template". */
  model: string
  research: ResearchStep[]
  dropped: DroppedItem[]
}

/**
 * How much research backed a page, from the number of searches and page reads.
 *   thin   0 to 2: mostly the brief and your profile
 *   medium 3 to 7
 *   strong 8 or more
 */
export type ResearchDepth = "thin" | "medium" | "strong"
export function researchDepth(count: number): ResearchDepth {
  if (count >= 8) return "strong"
  if (count >= 3) return "medium"
  return "thin"
}

/** The placeholder a message body carries until the real page URL is put in. */
export const URL_PLACEHOLDER = "{{INTRO_URL}}"

/** Put the page URL into a message body; adds it on its own line when the placeholder is missing. */
export function fillMessage(body: string, url: string): string {
  if (body.includes(URL_PLACEHOLDER)) return body.split(URL_PLACEHOLDER).join(url)
  return body.trimEnd() + (body.trim() ? "\n\n" : "") + url
}

/** An empty page, used before generation and when no AI provider is set. */
export function emptyContent(): IntroContent {
  return {
    hero: { greeting: "", headline: "", subheadline: "" },
    fit: [],
    commonGround: [],
    proofPoints: [],
    about: "",
    cta: { text: "", href: "" },
  }
}

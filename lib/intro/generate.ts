/**
 * The generator: brief + your profile in, a grounded page and outreach message out.
 *
 *   anthropic  One Messages API call with the web_search and web_fetch server tools plus an
 *              emit_intro_page tool. Claude researches the recipient first, then emits the page.
 *              Paused turns are resumed; refusals and missing output are reported as errors.
 *   openai     One chat completion (any OpenAI-compatible server) that returns JSON. No research.
 *   template   No AI: a skeleton page from what you typed, ready to fill in by hand.
 *
 * Whatever the provider returns goes through lib/intro/grounding before it is stored, so a quote that is
 * not in your profile or a source the model never read cannot reach the public page.
 */
import Anthropic from "@anthropic-ai/sdk"

import { aiEffort, aiModel, aiProvider, researchMode, useRefusalFallback, type Provider, type ResearchMode } from "@/lib/ai"
import type { Profile } from "@/lib/settings"
import { groundContent, safeUrl, urlSet } from "./grounding"
import { buildSectionPrompts, buildSystemPrompt, buildUserMessage, EMIT_SECTION_TOOL, EMIT_TOOL, OUTPUT_SCHEMA, sectionSchema, type PromptMode } from "./prompt"
import type { GeneratedIntro, IntroBrief, IntroContent, ResearchStep, Section } from "./types"
import { URL_PLACEHOLDER } from "./types"

const MAX_TOKENS = 32_000
const MAX_RESUMES = 5
const MAX_WEB_SEARCHES = 8
const MAX_WEB_FETCHES = 6

/** The slice of the Messages API this module needs; the default is the official SDK, tests pass a fake. */
export type CreateMessage = (params: Record<string, unknown>) => Promise<MessageLike>

export interface MessageLike {
  content: Array<Record<string, unknown> & { type: string }>
  stop_reason: string | null
  stop_details?: { category?: string | null; explanation?: string | null } | null
  container?: { id: string } | null
  model?: string
}

let client: Anthropic | null = null
const sdkCreate: CreateMessage = async (params) => {
  client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY, maxRetries: 2 })
  // Streaming keeps a long research turn from hitting HTTP timeouts; finalMessage() collects the result.
  const stream = client.beta.messages.stream(params as unknown as Anthropic.Beta.Messages.MessageCreateParamsStreaming)
  return (await stream.finalMessage()) as unknown as MessageLike
}

export class GenerationError extends Error {
  status = 502
}

function webTools(mode: ResearchMode, scale = 1): Array<Record<string, unknown>> {
  if (mode === "off") return []
  const [search, fetch] = mode === "basic" ? ["web_search_20250305", "web_fetch_20250910"] : ["web_search_20260318", "web_fetch_20260318"]
  return [
    { type: search, name: "web_search", max_uses: Math.max(1, Math.round(MAX_WEB_SEARCHES * scale)) },
    { type: fetch, name: "web_fetch", max_uses: Math.max(1, Math.round(MAX_WEB_FETCHES * scale)) },
  ]
}

function baseParams(model: string, system: string): Record<string, unknown> {
  const params: Record<string, unknown> = {
    model,
    max_tokens: MAX_TOKENS,
    system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
  }
  const effort = aiEffort()
  if (effort) params.output_config = { effort }
  if (useRefusalFallback(model)) {
    params.betas = ["server-side-fallback-2026-07-01"]
    params.fallbacks = "default"
  }
  return params
}

/**
 * Runs one turn, resuming `pause_turn` (the server's research loop hit its iteration limit) by sending
 * the paused content back unchanged. Returns every content block across the resumes, in order.
 */
export async function runTurn(
  create: CreateMessage,
  params: Record<string, unknown>,
  userText: string,
): Promise<{ blocks: MessageLike["content"]; final: MessageLike }> {
  const messages: Array<{ role: string; content: unknown }> = [{ role: "user", content: userText }]
  const blocks: MessageLike["content"] = []
  let container: string | undefined
  for (let i = 0; ; i++) {
    const res = await create({ ...params, messages, ...(container ? { container } : {}) })
    blocks.push(...res.content)
    if (res.container?.id) container = res.container.id
    if (res.stop_reason === "refusal") {
      const why = res.stop_details?.explanation || res.stop_details?.category || "no reason given"
      throw new GenerationError(`The model declined this request (${why}). Try different wording in the brief or notes.`)
    }
    if (res.stop_reason !== "pause_turn") return { blocks, final: res }
    if (i >= MAX_RESUMES) throw new GenerationError("The research turn was still paused after several resumes. Try again, or set AI_RESEARCH=off.")
    messages.push({ role: "assistant", content: res.content })
  }
}

/** The input of the last call to the named tool, or null. */
export function findToolInput(blocks: MessageLike["content"], name: string): unknown {
  for (let i = blocks.length - 1; i >= 0; i--) {
    const b = blocks[i]
    if (b.type === "tool_use" && b.name === name) return b.input
  }
  return null
}

const URL_RE = /https?:\/\/[^\s"'<>\\)\]]+/g

/**
 * Builds the research log (searches and page reads) and the set of every URL the model was shown.
 * URLs are collected from all server-tool blocks, including results returned through code execution
 * (dynamic filtering), so a source the model really read is never rejected for where it appeared.
 */
export function extractResearch(blocks: MessageLike["content"]): { steps: ResearchStep[]; seen: string[] } {
  const steps: ResearchStep[] = []
  const seen = new Set<string>()
  const byId = new Map<string, ResearchStep>()

  const harvest = (value: unknown, into?: string[]) => {
    const text = JSON.stringify(value) ?? ""
    for (const m of text.matchAll(URL_RE)) {
      const url = m[0].replace(/[.,;:]+$/, "")
      seen.add(url)
      if (into && into.length < 20 && !into.includes(url)) into.push(url)
    }
  }

  for (const b of blocks) {
    if (b.type === "server_tool_use") {
      const input = (b.input ?? {}) as Record<string, unknown>
      const step: ResearchStep =
        b.name === "web_search"
          ? { type: "search", query: typeof input.query === "string" ? input.query : undefined }
          : b.name === "web_fetch"
            ? { type: "fetch", url: typeof input.url === "string" ? input.url : undefined }
            : (null as unknown as ResearchStep)
      if (step) {
        steps.push(step)
        if (typeof b.id === "string") byId.set(b.id, step)
        if (step.url) seen.add(step.url)
      }
      continue
    }
    if (b.type.endsWith("_tool_result") && b.type !== "tool_result") {
      const step = typeof b.tool_use_id === "string" ? byId.get(b.tool_use_id) : undefined
      const content = b.content as Record<string, unknown> | unknown[] | undefined
      if (content && !Array.isArray(content) && typeof content === "object" && "error_code" in content) {
        if (step) step.error = String(content.error_code)
        continue
      }
      if (step?.type === "search") {
        step.resultUrls = []
        harvest(content, step.resultUrls)
      } else {
        harvest(content)
        if (step?.type === "fetch") {
          const text = JSON.stringify(content).match(/"text":"((?:[^"\\]|\\.){0,600})/)
          if (text) step.snippet = text[1].replace(/\\n/g, " ").replace(/\\"/g, '"').slice(0, 400)
        }
      }
    }
  }
  return { steps, seen: [...seen] }
}

function parseJsonReply(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/)
  const body = (fenced ? fenced[1] : text).trim()
  const start = body.indexOf("{")
  const end = body.lastIndexOf("}")
  if (start < 0 || end <= start) throw new GenerationError("The model did not return JSON.")
  try {
    return JSON.parse(body.slice(start, end + 1))
  } catch {
    throw new GenerationError("The model returned JSON that could not be read.")
  }
}

async function openaiComplete(system: string, user: string, fetchImpl: typeof fetch): Promise<string> {
  const base = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "")
  const call = (jsonMode: boolean) =>
    fetchImpl(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(process.env.OPENAI_API_KEY ? { authorization: `Bearer ${process.env.OPENAI_API_KEY}` } : {}),
      },
      body: JSON.stringify({
        model: aiModel("openai"),
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: AbortSignal.timeout(180_000),
    })
  let res = await call(true)
  // Some local servers reject response_format; ask again without it.
  if (res.status === 400) res = await call(false)
  if (!res.ok) throw new GenerationError(`The AI request failed (HTTP ${res.status}).`)
  const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> }
  return j.choices?.[0]?.message?.content ?? ""
}

/** A page with no AI: what you typed, your profile and your default link, ready to edit. */
export function templateIntro(brief: IntroBrief, profile: Profile): GeneratedIntro {
  const first = brief.recipientName.trim().split(/\s+/)[0] || brief.recipientName
  const where = brief.recipientCompany ? ` at ${brief.recipientCompany}` : ""
  const content: IntroContent = {
    hero: {
      greeting: `Hi ${first},`,
      headline: `Why I am writing to you${where}.`,
      subheadline: profile.headline ? `I'm ${profile.name || "writing to you"}, ${profile.headline}.` : "",
    },
    fit: [],
    commonGround: [],
    proofPoints: [],
    about: "",
    cta: { text: profile.cta_text || "Book a call", href: safeUrl(profile.cta_url) },
  }
  return {
    content,
    messageSubject: brief.recipientCompany ? `A short page for ${brief.recipientCompany}` : `A short page I made for you`,
    messageBody: `Hi ${first},\n\nI put together a one-page note on why I think I can help${where}. It takes two minutes to read:\n${URL_PLACEHOLDER}\n\n${profile.name || ""}`.trim(),
    model: "template",
    research: [],
    dropped: [],
  }
}

export interface GenerateDeps {
  create?: CreateMessage
  fetchImpl?: typeof fetch
  provider?: Provider | null
}

/** Generates a page. Throws GenerationError with a message meant for the user. */
export async function generateIntro(brief: IntroBrief, profile: Profile, deps: GenerateDeps = {}): Promise<GeneratedIntro> {
  const provider = deps.provider !== undefined ? deps.provider : aiProvider()
  if (!provider) return templateIntro(brief, profile)

  const defaultCta = { text: profile.cta_text || "Book a call", href: profile.cta_url }
  const supplied = [brief.recipientUrl, brief.briefUrl, profile.cta_url, profile.website, profile.linkedin_url]

  if (provider === "openai") {
    const system = buildSystemPrompt(profile, brief.tone, "json")
    const raw = parseJsonReply(await openaiComplete(system, buildUserMessage(brief), deps.fetchImpl ?? fetch)) as Record<string, unknown>
    return finish(raw, { profile: profile.resume, allowed: urlSet(supplied), defaultCta, model: `openai:${aiModel("openai")}`, research: [] })
  }

  const model = aiModel("anthropic")
  const research = researchMode("anthropic")
  const mode: PromptMode = research === "off" ? "tool" : "research"
  const params = {
    ...baseParams(model, buildSystemPrompt(profile, brief.tone, mode)),
    tools: [
      ...webTools(research),
      { name: EMIT_TOOL, description: "Emit the finished intro page and outreach message. Call once, after any research.", input_schema: OUTPUT_SCHEMA },
    ],
    tool_choice: { type: "auto" },
  }
  const { blocks, final } = await runTurn(deps.create ?? sdkCreate, params, buildUserMessage(brief))
  const raw = findToolInput(blocks, EMIT_TOOL) as Record<string, unknown> | null
  if (!raw) {
    throw new GenerationError(
      final.stop_reason === "max_tokens"
        ? "The model ran out of room before writing the page. Shorten the brief and try again."
        : "The model finished without writing the page. Try again; if it keeps happening, set AI_RESEARCH=off.",
    )
  }
  const { steps, seen } = extractResearch(blocks)
  return finish(raw, { profile: profile.resume, allowed: urlSet([...supplied, ...seen]), defaultCta, model: `anthropic:${final.model || model}`, research: steps })
}

function finish(
  raw: Record<string, unknown>,
  o: { profile: string; allowed: Set<string>; defaultCta: { text: string; href: string }; model: string; research: ResearchStep[] },
): GeneratedIntro {
  const { content, dropped } = groundContent(raw.content, { profile: o.profile, allowedUrls: o.allowed, defaultCta: o.defaultCta })
  if (!content.hero.headline) throw new GenerationError("The model returned a page without a headline. Try again.")
  const subject = typeof raw.messageSubject === "string" ? raw.messageSubject.trim().slice(0, 120) : ""
  let body = typeof raw.messageBody === "string" ? raw.messageBody.trim().slice(0, 2000) : ""
  if (body && !body.includes(URL_PLACEHOLDER)) body = `${body}\n\n${URL_PLACEHOLDER}`
  return { content, messageSubject: subject, messageBody: body, model: o.model, research: o.research, dropped }
}

// ─── One section at a time ─────────────────────────────────────────────

export interface RegenerateInput {
  section: Section
  feedback?: string | null
  brief: IntroBrief
  current: { content: IntroContent; messageSubject: string; messageBody: string }
}

export interface RegenerateResult {
  content: IntroContent
  messageSubject: string
  messageBody: string
  dropped: GeneratedIntro["dropped"]
  model: string
}

/** Rewrites one section and returns the whole page with that section replaced and re-grounded. */
export async function regenerateSection(input: RegenerateInput, profile: Profile, deps: GenerateDeps = {}): Promise<RegenerateResult> {
  const provider = deps.provider !== undefined ? deps.provider : aiProvider()
  if (!provider) throw Object.assign(new Error("Set up an AI provider to rewrite sections (see .env.example)."), { status: 400 })

  let value: unknown
  let seen: string[] = []
  let modelUsed: string
  if (provider === "openai") {
    const { system, user } = buildSectionPrompts(profile, input, "json")
    const reply = parseJsonReply(await openaiComplete(system, user, deps.fetchImpl ?? fetch)) as { value?: unknown }
    value = reply.value
    modelUsed = `openai:${aiModel("openai")}`
  } else {
    const model = aiModel("anthropic")
    const research = researchMode("anthropic")
    const { system, user } = buildSectionPrompts(profile, input, research === "off" ? "tool" : "research")
    const params = {
      ...baseParams(model, system),
      max_tokens: 16_000,
      tools: [
        ...webTools(research, 0.4),
        {
          name: EMIT_SECTION_TOOL,
          description: `Emit the rewritten "${input.section}" section.`,
          input_schema: { type: "object", additionalProperties: false, required: ["value"], properties: { value: sectionSchema(input.section) } },
        },
      ],
      tool_choice: { type: "auto" },
    }
    const { blocks, final } = await runTurn(deps.create ?? sdkCreate, params, user)
    const out = findToolInput(blocks, EMIT_SECTION_TOOL) as { value?: unknown } | null
    if (!out) throw new GenerationError("The model finished without rewriting the section. Try again.")
    value = out.value
    seen = extractResearch(blocks).seen
    modelUsed = `anthropic:${final.model || model}`
  }
  if (value === undefined) throw new GenerationError("The model returned an empty section.")

  const cur = input.current
  if (input.section === "message") {
    const v = (value ?? {}) as { subject?: unknown; body?: unknown }
    const subject = typeof v.subject === "string" && v.subject.trim() ? v.subject.trim().slice(0, 120) : cur.messageSubject
    let body = typeof v.body === "string" && v.body.trim() ? v.body.trim().slice(0, 2000) : cur.messageBody
    if (!body.includes(URL_PLACEHOLDER)) body = `${body}\n\n${URL_PLACEHOLDER}`
    return { content: cur.content, messageSubject: subject, messageBody: body, dropped: [], model: modelUsed }
  }

  const merged = { ...cur.content, [input.section]: value }
  const allowed = urlSet([input.brief.recipientUrl, input.brief.briefUrl, profile.cta_url, profile.website, profile.linkedin_url, ...seen])
  // Existing common-ground sources were checked when the page was made, so they stay allowed.
  for (const c of cur.content.commonGround) for (const u of urlSet([c.sourceUrl])) allowed.add(u)
  const grounded = groundContent(merged, {
    profile: profile.resume,
    allowedUrls: allowed,
    defaultCta: { text: profile.cta_text || "Book a call", href: profile.cta_url },
  })
  // Only the rewritten section changes; everything else keeps its current (possibly hand-edited) value.
  const content = { ...cur.content, [input.section]: grounded.content[input.section as keyof IntroContent] } as IntroContent
  return {
    content,
    messageSubject: cur.messageSubject,
    messageBody: cur.messageBody,
    dropped: grounded.dropped.filter((d) => d.section === input.section),
    model: modelUsed,
  }
}

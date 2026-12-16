import { afterEach, describe, expect, it, vi } from "vitest"
import { extractResearch, findToolInput, generateIntro, GenerationError, regenerateSection, runTurn, templateIntro, type CreateMessage, type MessageLike } from "@/lib/intro/generate"
import { EMIT_SECTION_TOOL, EMIT_TOOL } from "@/lib/intro/prompt"
import { Profile } from "@/lib/settings"
import { URL_PLACEHOLDER, type IntroBrief } from "@/lib/intro/types"

afterEach(() => vi.unstubAllEnvs())

const profile = Profile.parse({
  name: "Jordan Rivera",
  headline: "Data platform engineer",
  resume: "Led the migration of 40 batch pipelines to streaming.\nReduced warehouse spend by 38%.",
  cta_text: "Book a call",
  cta_url: "https://cal.example.com/jordan",
})
const brief: IntroBrief = { recipientName: "Ada Moreno", recipientCompany: "Northwind", recipientRole: "VP Engineering", briefText: "Needs streaming.", tone: "warm" }

const page = {
  content: {
    hero: { greeting: "Hi Ada,", headline: "Streaming, done before.", subheadline: "Short version." },
    fit: [
      { requirement: "Streaming", evidence: "40 pipelines moved", quote: "Led the migration of 40 batch pipelines" },
      { requirement: "Invented", evidence: "x", quote: "Ran a 200 person org" },
    ],
    commonGround: [
      { point: "Read in research", sourceUrl: "https://news.example/ada-interview" },
      { point: "Never read", sourceUrl: "https://elsewhere.example/a" },
    ],
    proofPoints: [{ title: "Spend", description: "d", metric: "38%", requirement: "cost", quote: "Reduced warehouse spend by 38%" }],
    about: "About me.",
    cta: { text: "Talk", href: "https://cal.example.com/jordan" },
  },
  messageSubject: "A page for you",
  messageBody: "Hi Ada, here it is.",
}

const msg = (content: MessageLike["content"], stop_reason = "end_turn", extra: Partial<MessageLike> = {}): MessageLike => ({ content, stop_reason, model: "claude-opus-5-5", ...extra })

const research: MessageLike["content"] = [
  { type: "server_tool_use", id: "s1", name: "web_search", input: { query: "Ada Moreno Northwind" } },
  { type: "web_search_tool_result", tool_use_id: "s1", content: [{ type: "web_search_result", url: "https://news.example/ada-interview", title: "Interview" }] },
  { type: "server_tool_use", id: "f1", name: "web_fetch", input: { url: "https://blocked.example/x" } },
  { type: "web_fetch_tool_result", tool_use_id: "f1", content: { type: "web_fetch_tool_error", error_code: "url_not_accessible" } },
]

describe("anthropic generation", () => {
  it("researches, emits, and grounds the result", async () => {
    vi.stubEnv("AI_MODEL", "")
    vi.stubEnv("AI_RESEARCH", "")
    vi.stubEnv("AI_EFFORT", "high")
    const create = vi.fn<CreateMessage>(async () => msg([...research, { type: "tool_use", id: "t1", name: EMIT_TOOL, input: page }]))
    const out = await generateIntro(brief, profile, { provider: "anthropic", create })

    const params = create.mock.calls[0][0] as Record<string, any>
    expect(params.model).toBe("claude-opus-5-5")
    expect(params.tool_choice).toEqual({ type: "auto" })
    expect(params.tools.map((t: any) => t.type ?? t.name)).toEqual(["web_search_20260318", "web_fetch_20260318", EMIT_TOOL])
    expect(params.output_config).toEqual({ effort: "high" })
    expect(params.fallbacks).toBe("default")
    expect(params.betas).toEqual(["server-side-fallback-2026-07-01"])
    expect(params.system[0].cache_control).toEqual({ type: "ephemeral" })

    expect(out.model).toBe("anthropic:claude-opus-5-5")
    expect(out.content.fit.map((f) => f.requirement)).toEqual(["Streaming"])
    expect(out.content.commonGround.map((c) => c.point)).toEqual(["Read in research"])
    expect(out.dropped).toHaveLength(2)
    expect(out.research).toEqual([
      { type: "search", query: "Ada Moreno Northwind", resultUrls: ["https://news.example/ada-interview"] },
      { type: "fetch", url: "https://blocked.example/x", error: "url_not_accessible" },
    ])
    expect(out.messageBody).toContain(URL_PLACEHOLDER)
  })

  it("uses the basic web tools and no tools at all when asked", async () => {
    vi.stubEnv("AI_RESEARCH", "basic")
    const create = vi.fn<CreateMessage>(async () => msg([{ type: "tool_use", id: "t", name: EMIT_TOOL, input: page }]))
    await generateIntro(brief, profile, { provider: "anthropic", create })
    expect((create.mock.calls[0][0] as any).tools.map((t: any) => t.type ?? t.name)).toEqual(["web_search_20250305", "web_fetch_20250910", EMIT_TOOL])

    vi.stubEnv("AI_RESEARCH", "off")
    create.mockClear()
    await generateIntro(brief, profile, { provider: "anthropic", create })
    expect((create.mock.calls[0][0] as any).tools.map((t: any) => t.name)).toEqual([EMIT_TOOL])
  })

  it("leaves out the fallback for models that do not support it, or when disabled", async () => {
    vi.stubEnv("AI_MODEL", "claude-haiku-5-5")
    const create = vi.fn<CreateMessage>(async () => msg([{ type: "tool_use", id: "t", name: EMIT_TOOL, input: page }]))
    await generateIntro(brief, profile, { provider: "anthropic", create })
    expect((create.mock.calls[0][0] as any).fallbacks).toBeUndefined()
    vi.stubEnv("AI_MODEL", "")
    vi.stubEnv("AI_FALLBACKS", "off")
    create.mockClear()
    await generateIntro(brief, profile, { provider: "anthropic", create })
    expect((create.mock.calls[0][0] as any).fallbacks).toBeUndefined()
  })

  it("throws a readable error when the model never emits the page", async () => {
    const create: CreateMessage = async () => msg([{ type: "text", text: "Done." }], "max_tokens")
    await expect(generateIntro(brief, profile, { provider: "anthropic", create })).rejects.toThrow(/ran out of room/)
    const create2: CreateMessage = async () => msg([{ type: "text", text: "Done." }])
    await expect(generateIntro(brief, profile, { provider: "anthropic", create: create2 })).rejects.toBeInstanceOf(GenerationError)
  })

  it("rejects a page without a headline", async () => {
    const create: CreateMessage = async () => msg([{ type: "tool_use", id: "t", name: EMIT_TOOL, input: { ...page, content: { ...page.content, hero: { headline: "" } } } }])
    await expect(generateIntro(brief, profile, { provider: "anthropic", create })).rejects.toThrow(/headline/)
  })
})

describe("runTurn", () => {
  it("resumes paused turns with the paused content and the container id", async () => {
    const calls: any[] = []
    const responses = [msg([{ type: "text", text: "a" }], "pause_turn", { container: { id: "c1" } }), msg([{ type: "text", text: "b" }])]
    const create: CreateMessage = async (p) => {
      calls.push(structuredClone(p))
      return responses.shift()!
    }
    const { blocks, final } = await runTurn(create, { model: "m" }, "hello")
    expect(blocks.map((b) => b.text)).toEqual(["a", "b"])
    expect(final.stop_reason).toBe("end_turn")
    expect(calls[1].container).toBe("c1")
    expect(calls[1].messages).toEqual([{ role: "user", content: "hello" }, { role: "assistant", content: [{ type: "text", text: "a" }] }])
  })
  it("gives up after too many resumes", async () => {
    const create: CreateMessage = async () => msg([], "pause_turn")
    await expect(runTurn(create, {}, "x")).rejects.toThrow(/still paused/)
  })
  it("reports refusals with their reason", async () => {
    const create: CreateMessage = async () => msg([], "refusal", { stop_details: { category: "cyber", explanation: null } })
    await expect(runTurn(create, {}, "x")).rejects.toThrow(/declined.*cyber/)
  })
})

describe("research log", () => {
  it("collects URLs from code-execution results too", () => {
    const { seen } = extractResearch([{ type: "code_execution_tool_result", tool_use_id: "z", content: { stdout: "see https://deep.example/page." } }])
    expect(seen).toContain("https://deep.example/page")
  })
  it("finds the last call to a tool", () => {
    expect(findToolInput([{ type: "tool_use", name: "a", input: 1 }, { type: "tool_use", name: "a", input: 2 }], "a")).toBe(2)
    expect(findToolInput([], "a")).toBeNull()
  })
})

describe("openai-compatible generation", () => {
  it("parses fenced JSON, retries without response_format, and only allows supplied URLs", async () => {
    vi.stubEnv("AI_MODEL", "local-model")
    vi.stubEnv("OPENAI_BASE_URL", "http://llm.example/v1/")
    const bodies: any[] = []
    const fetchImpl = vi.fn(async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)))
      if (bodies.length === 1) return new Response("bad", { status: 400 })
      return Response.json({ choices: [{ message: { content: "```json\n" + JSON.stringify(page) + "\n```" } }] })
    })
    const out = await generateIntro({ ...brief, recipientUrl: "https://news.example/ada-interview" }, profile, { provider: "openai", fetchImpl: fetchImpl as unknown as typeof fetch })
    expect(fetchImpl.mock.calls[0][0]).toBe("http://llm.example/v1/chat/completions")
    expect(bodies[0].response_format).toEqual({ type: "json_object" })
    expect(bodies[1].response_format).toBeUndefined()
    expect(out.model).toBe("openai:local-model")
    expect(out.research).toEqual([])
    expect(out.content.commonGround.map((c) => c.point)).toEqual(["Read in research"])
  })
  it("reports HTTP failures and non-JSON replies", async () => {
    vi.stubEnv("AI_MODEL", "m")
    const fail = vi.fn(async () => new Response("x", { status: 500 }))
    await expect(generateIntro(brief, profile, { provider: "openai", fetchImpl: fail as unknown as typeof fetch })).rejects.toThrow(/HTTP 500/)
    const prose = vi.fn(async () => Response.json({ choices: [{ message: { content: "Sorry, I can't." } }] }))
    await expect(generateIntro(brief, profile, { provider: "openai", fetchImpl: prose as unknown as typeof fetch })).rejects.toThrow(/did not return JSON/)
  })
})

describe("template", () => {
  it("builds an editable starter page without AI", async () => {
    const out = await generateIntro(brief, profile, { provider: null })
    expect(out).toEqual(templateIntro(brief, profile))
    expect(out.model).toBe("template")
    expect(out.content.hero.greeting).toBe("Hi Ada,")
    expect(out.content.hero.headline).toBe("Why I am writing to you at Northwind.")
    expect(out.content.cta.href).toBe("https://cal.example.com/jordan")
    expect(out.messageBody).toContain(URL_PLACEHOLDER)
  })
})

describe("regenerateSection", () => {
  const current = { content: page.content as any, messageSubject: "S", messageBody: `B ${URL_PLACEHOLDER}` }
  it("replaces only the chosen section and re-grounds it", async () => {
    const create: CreateMessage = async () =>
      msg([{ type: "tool_use", id: "t", name: EMIT_SECTION_TOOL, input: { value: [{ requirement: "New", evidence: "e", quote: "Reduced warehouse spend by 38%" }, { requirement: "Fake", evidence: "e", quote: "Invented line of text" }] } }])
    const out = await regenerateSection({ section: "fit", brief, current }, profile, { provider: "anthropic", create })
    expect(out.content.fit.map((f) => f.requirement)).toEqual(["New"])
    expect(out.content.hero).toEqual(page.content.hero)
    expect(out.dropped).toHaveLength(1)
  })
  it("keeps existing common-ground sources allowed on rewrite", async () => {
    const create: CreateMessage = async () => msg([{ type: "tool_use", id: "t", name: EMIT_SECTION_TOOL, input: { value: [{ point: "Same source", sourceUrl: "https://news.example/ada-interview" }] } }])
    const out = await regenerateSection({ section: "commonGround", brief, current }, profile, { provider: "anthropic", create })
    expect(out.content.commonGround).toHaveLength(1)
  })
  it("rewrites the message and keeps the link placeholder", async () => {
    const create: CreateMessage = async () => msg([{ type: "tool_use", id: "t", name: EMIT_SECTION_TOOL, input: { value: { subject: "New subject", body: "Short note." } } }])
    const out = await regenerateSection({ section: "message", brief, current }, profile, { provider: "anthropic", create })
    expect(out.messageSubject).toBe("New subject")
    expect(out.messageBody).toContain(URL_PLACEHOLDER)
  })
  it("needs a provider", async () => {
    await expect(regenerateSection({ section: "hero", brief, current }, profile, { provider: null })).rejects.toMatchObject({ status: 400 })
  })
})

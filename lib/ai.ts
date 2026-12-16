/**
 * AI provider settings, all from the environment. Optional: without a provider the app still creates
 * pages from a template that you fill in by hand in the editor.
 *
 *   AI_PROVIDER=anthropic  ANTHROPIC_API_KEY. Researches the recipient on the web (web_search / web_fetch).
 *                          AI_MODEL defaults to claude-opus-5-5.
 *   AI_PROVIDER=openai     OPENAI_API_KEY and AI_MODEL. OPENAI_BASE_URL points it at any OpenAI-compatible
 *                          server, including a local model (Ollama, LM Studio, vLLM). No web research:
 *                          it writes from the brief and your notes only.
 *
 * AI_RESEARCH=off turns web research off for Anthropic too; AI_RESEARCH=basic uses the older web tool
 * versions for models before Claude 4.6. AI_EFFORT sets output_config.effort (low, medium, high, xhigh, max).
 */

export type Provider = "anthropic" | "openai"

export const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5"

export function aiProvider(): Provider | null {
  const p = (process.env.AI_PROVIDER || "").toLowerCase()
  if (p === "anthropic") return process.env.ANTHROPIC_API_KEY ? "anthropic" : null
  if (p === "openai") return (process.env.OPENAI_API_KEY || process.env.OPENAI_BASE_URL) && process.env.AI_MODEL ? "openai" : null
  if (p === "none" || p === "off") return null
  if (process.env.ANTHROPIC_API_KEY) return "anthropic"
  if (process.env.OPENAI_API_KEY && process.env.AI_MODEL) return "openai"
  return null
}

export function aiModel(provider: Provider): string {
  if (provider === "anthropic") return process.env.AI_MODEL?.trim() || DEFAULT_ANTHROPIC_MODEL
  return process.env.AI_MODEL?.trim() || ""
}

export type ResearchMode = "current" | "basic" | "off"

/** Web research is an Anthropic server-tool feature; other providers never research. */
export function researchMode(provider: Provider | null): ResearchMode {
  if (provider !== "anthropic") return "off"
  const v = (process.env.AI_RESEARCH || "").toLowerCase()
  if (v === "off" || v === "false" || v === "0") return "off"
  if (v === "basic") return "basic"
  return "current"
}

export const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const
export type Effort = (typeof EFFORTS)[number]

export function aiEffort(): Effort | null {
  const v = (process.env.AI_EFFORT || "").toLowerCase()
  return (EFFORTS as readonly string[]).includes(v) ? (v as Effort) : null
}

/**
 * Models that accept the server-side refusal fallback ("fallbacks": "default"). When one of them declines a
 * request on safety grounds the API retries it on another model in the same call. AI_FALLBACKS=off disables it.
 */
const FALLBACK_MODELS = new Set(["claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5", "claude-fable-5-1", "claude-fable-5-2"])
export function useRefusalFallback(model: string): boolean {
  if ((process.env.AI_FALLBACKS || "").toLowerCase() === "off") return false
  return FALLBACK_MODELS.has(model)
}

/** Short, public description of the setup, for the settings page. */
export function aiSummary(): { provider: Provider | null; model: string | null; research: ResearchMode } {
  const provider = aiProvider()
  return { provider, model: provider ? aiModel(provider) : null, research: researchMode(provider) }
}

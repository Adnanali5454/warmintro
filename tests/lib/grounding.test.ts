import { describe, expect, it } from "vitest"
import { coerceContent, groundContent, metricGrounded, normalizeForMatch, quoteFound, safeUrl, sanitizeEdited, urlKey, urlSet, MAX_ITEMS } from "@/lib/intro/grounding"

const PROFILE = `# Jordan Rivera
- Led the **migration** of 40 batch pipelines to streaming, cutting latency from 6 hours to 4 minutes.
- Reduced warehouse spend by 38% and saved $1,200,000 a year.
- Mentored 6 engineers; two now lead their own teams.
See [my talk](https://example.com/talk) on “data contracts”.`

describe("normalizeForMatch", () => {
  it("flattens markdown, curly quotes, dashes and whitespace", () => {
    expect(normalizeForMatch("**Led**  the\n- “migration” — now")).toBe('led the "migration" - now')
    expect(normalizeForMatch("See [my talk](https://x.example)")).toBe("see my talk")
  })
})

describe("quoteFound", () => {
  it("matches a quote despite markdown and case", () => {
    expect(quoteFound("led the migration of 40 batch pipelines", PROFILE)).toBe(true)
  })
  it("tolerates surrounding punctuation the model added", () => {
    expect(quoteFound('"Mentored 6 engineers."', PROFILE)).toBe(true)
  })
  it("matches curly-quoted text written with straight quotes", () => {
    expect(quoteFound('my talk on "data contracts"', PROFILE)).toBe(true)
  })
  it("accepts ellipsis fragments only in order", () => {
    expect(quoteFound("Led the migration ... cutting latency from 6 hours", PROFILE)).toBe(true)
    expect(quoteFound("cutting latency from 6 hours … Led the migration", PROFILE)).toBe(false)
  })
  it("rejects invented and too-short quotes", () => {
    expect(quoteFound("Led a team of 40 engineers at a bank", PROFILE)).toBe(false)
    expect(quoteFound("Led the", PROFILE)).toBe(false)
    expect(quoteFound("", PROFILE)).toBe(false)
    expect(quoteFound("...", PROFILE)).toBe(false)
  })
})

describe("metricGrounded", () => {
  it("accepts metrics whose numbers are all in the profile", () => {
    expect(metricGrounded("38% less spend", PROFILE)).toBe(true)
    expect(metricGrounded("$1,200,000 saved", PROFILE)).toBe(true)
    expect(metricGrounded("6h to 4 min", PROFILE)).toBe(true)
    expect(metricGrounded("No numbers here", PROFILE)).toBe(true)
  })
  it("rejects a number that is not there, including partial matches", () => {
    expect(metricGrounded("45% less spend", PROFILE)).toBe(false)
    expect(metricGrounded("3.8x faster", PROFILE)).toBe(false)
    expect(metricGrounded("400 pipelines", PROFILE)).toBe(false)
  })
})

describe("safeUrl and urlKey", () => {
  it("keeps plain http(s) links only", () => {
    expect(safeUrl("https://example.com/a")).toBe("https://example.com/a")
    expect(safeUrl("javascript:alert(1)")).toBe("")
    expect(safeUrl("data:text/html,hi")).toBe("")
    expect(safeUrl("https://user:pw@example.com")).toBe("")
    expect(safeUrl("not a url")).toBe("")
    expect(safeUrl(42)).toBe("")
    expect(safeUrl("https://example.com/" + "a".repeat(2100))).toBe("")
  })
  it("compares URLs without www, hash, trailing slash or tracking parameters", () => {
    expect(urlKey("https://WWW.Example.com/post/?utm_source=x&id=3#top")).toBe("example.com/post?id=3")
    expect(urlKey("http://example.com/post")).toBe(urlKey("https://www.example.com/post/"))
    expect(urlKey("nope")).toBe("")
  })
  it("builds a set and skips unsafe entries", () => {
    const set = urlSet(["https://a.example/x", null, "javascript:1", undefined, ""])
    expect([...set]).toEqual(["a.example/x"])
  })
})

describe("coerceContent", () => {
  it("returns the full shape from garbage", () => {
    const c = coerceContent("nonsense")
    expect(c.hero).toEqual({ greeting: "", headline: "", subheadline: "" })
    expect(c.fit).toEqual([])
    expect(c.cta).toEqual({ text: "", href: "" })
  })
  it("caps lists and drops empty items", () => {
    const fit = Array.from({ length: 9 }, (_, i) => ({ requirement: `r${i}`, evidence: "e", quote: "q" }))
    const c = coerceContent({ fit: [{}, ...fit], proofPoints: [{ title: "", description: "" }] })
    expect(c.fit).toHaveLength(MAX_ITEMS)
    expect(c.proofPoints).toHaveLength(0)
  })
  it("strips NUL bytes and trims", () => {
    expect(coerceContent({ about: "  hi\u0000 there " }).about).toBe("hi there")
  })
})

describe("groundContent", () => {
  const defaultCta = { text: "Book a call", href: "https://cal.example.com/me" }
  const raw = {
    hero: { greeting: "Hi Ada,", headline: "H", subheadline: "S" },
    fit: [
      { requirement: "Streaming", evidence: "Did it", quote: "Led the migration of 40 batch pipelines" },
      { requirement: "Kubernetes", evidence: "Ran clusters", quote: "Ran 50 Kubernetes clusters" },
    ],
    proofPoints: [
      { title: "Spend", description: "d", metric: "38%", requirement: "cost", quote: "Reduced warehouse spend by 38%" },
      { title: "Spend 2", description: "d", metric: "52%", requirement: "cost", quote: "Reduced warehouse spend by 38%" },
      { title: "Fake", description: "d", requirement: "x", quote: "Won a national award for data" },
    ],
    commonGround: [
      { point: "Seen in research", sourceUrl: "https://www.blog.example/post?utm_source=a" },
      { point: "Invented", sourceUrl: "https://made-up.example/x" },
      { point: "Bad link", sourceUrl: "javascript:alert(1)" },
    ],
    about: "About",
    cta: { text: "", href: "javascript:void(0)" },
  }

  it("keeps grounded items and records every removal", () => {
    const { content, dropped } = groundContent(raw, { profile: PROFILE, allowedUrls: urlSet(["https://blog.example/post"]), defaultCta })
    expect(content.fit.map((f) => f.requirement)).toEqual(["Streaming"])
    expect(content.proofPoints.map((p) => p.title)).toEqual(["Spend", "Spend 2"])
    expect(content.proofPoints[0].metric).toBe("38%")
    expect(content.proofPoints[1].metric).toBeUndefined()
    expect(content.commonGround).toEqual([{ point: "Seen in research", sourceUrl: "https://www.blog.example/post?utm_source=a" }])
    expect(dropped.map((d) => d.section).sort()).toEqual(["commonGround", "commonGround", "fit", "proofPoints", "proofPoints"])
    expect(dropped.find((d) => d.reason.includes("52%"))).toBeTruthy()
  })

  it("falls back to the default call to action when the link is unsafe", () => {
    const { content } = groundContent(raw, { profile: PROFILE, allowedUrls: null, defaultCta })
    expect(content.cta).toEqual({ text: "Book a call", href: "https://cal.example.com/me" })
  })

  it("skips the URL allow-list when it is null but still requires a valid link", () => {
    const { content } = groundContent(raw, { profile: PROFILE, allowedUrls: null, defaultCta })
    expect(content.commonGround.map((c) => c.point)).toEqual(["Seen in research", "Invented"])
  })
})

describe("sanitizeEdited", () => {
  it("keeps hand-written claims but blanks unsafe links", () => {
    const c = sanitizeEdited({
      fit: [{ requirement: "r", evidence: "e", quote: "anything I like" }],
      commonGround: [{ point: "p", sourceUrl: "javascript:alert(1)" }],
      cta: { text: "Go", href: "javascript:alert(1)" },
    })
    expect(c.fit).toHaveLength(1)
    expect(c.commonGround[0].sourceUrl).toBe("")
    expect(c.cta.href).toBe("")
  })
})

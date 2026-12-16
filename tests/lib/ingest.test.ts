import { describe, expect, it } from "vitest"
import { htmlToText, MAX_BRIEF_CHARS, MIN_BRIEF_CHARS, resolveBrief } from "@/lib/intro/ingest"

const longText = "Senior engineer wanted. ".repeat(40)
const page = (body: string, contentType = "text/html; charset=utf-8", status = 200) => async () => ({ status, contentType, body })

describe("htmlToText", () => {
  it("keeps readable text and drops scripts, styles and markup", () => {
    const t = htmlToText("<html><head><style>p{}</style><script>alert(1)</script></head><body><h1>Role</h1><p>Build &amp; run&nbsp;pipelines.</p><ul><li>One</li><li>Two</li></ul></body></html>")
    expect(t).toContain("Role")
    expect(t).toContain("Build & run pipelines.")
    expect(t).not.toContain("alert")
    expect(t).not.toContain("<")
  })
})

describe("resolveBrief", () => {
  it("prefers pasted text and caps it", async () => {
    const r = await resolveBrief({ briefText: "x".repeat(MAX_BRIEF_CHARS + 10), briefUrl: "https://jobs.example/1" }, page("never"))
    expect(r.source).toBe("paste")
    expect(r.text).toHaveLength(MAX_BRIEF_CHARS)
  })
  it("reads the URL when nothing is pasted", async () => {
    const r = await resolveBrief({ briefUrl: "https://jobs.example/1" }, page(`<p>${longText}</p>`))
    expect(r.source).toBe("url")
    expect(r.text.length).toBeGreaterThanOrEqual(MIN_BRIEF_CHARS)
  })
  it("defers to the model on thin pages, errors, wrong types and failures", async () => {
    expect((await resolveBrief({ briefUrl: "https://a.example" }, page("<div id=root></div>"))).source).toBe("deferred")
    expect((await resolveBrief({ briefUrl: "https://a.example" }, page("", "text/html", 403))).note).toMatch(/HTTP 403/)
    expect((await resolveBrief({ briefUrl: "https://a.example" }, page("%PDF", "application/pdf"))).note).toMatch(/application\/pdf/)
    const boom = async () => {
      throw new Error("Blocked private address")
    }
    expect((await resolveBrief({ briefUrl: "https://a.example" }, boom)).note).toMatch(/Blocked private address/)
  })
  it("accepts plain text pages", async () => {
    expect((await resolveBrief({ briefUrl: "https://a.example/b.txt" }, page(longText, "text/plain"))).source).toBe("url")
  })
  it("returns none when there is nothing", async () => {
    expect(await resolveBrief({ briefText: "  ", briefUrl: "" })).toEqual({ text: "", source: "none" })
  })
})

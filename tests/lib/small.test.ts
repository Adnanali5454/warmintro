import { describe, expect, it } from "vitest"
import { bookmarkletSource, decodeCapture, MAX_CAPTURE_CHARS } from "@/lib/intro/capture"
import { CreateIntroInput, toBrief } from "@/lib/intro/input"
import { describeVisitor } from "@/lib/intro/notify"
import { senderFromSnapshot } from "@/lib/intro/sender"
import { defaultSlug, nextSlugCandidate, slugify } from "@/lib/intro/slug"
import { emptyContent, fillMessage, isIntroStatus, isIntroTheme, isSection, researchDepth } from "@/lib/intro/types"
import { isBotUA, parseUA } from "@/lib/intro/ua"
import { initials, Profile } from "@/lib/settings"

const encode = (o: unknown) => encodeURIComponent(Buffer.from(JSON.stringify(o), "utf8").toString("base64"))

describe("capture", () => {
  it("round-trips UTF-8 text through the fragment", () => {
    const cap = decodeCapture(`#capture=${encode({ u: "https://jobs.example/1", t: "Rôle — Ünïcode", s: " Résumé ✓ " })}`)
    expect(cap).toEqual({ url: "https://jobs.example/1", title: "Rôle — Ünïcode", text: "Résumé ✓" })
  })
  it("drops non-http URLs, caps text and ignores junk", () => {
    expect(decodeCapture(`#capture=${encode({ u: "javascript:alert(1)", s: "x".repeat(MAX_CAPTURE_CHARS + 50) })}`)).toMatchObject({ url: "", text: "x".repeat(MAX_CAPTURE_CHARS) })
    expect(decodeCapture("#capture=%%%")).toBeNull()
    expect(decodeCapture("#other=1")).toBeNull()
  })
  it("builds a bookmarklet for this origin", () => {
    const src = bookmarkletSource("https://intro.example.com")
    expect(src.startsWith("javascript:")).toBe(true)
    expect(src).toContain('"https://intro.example.com"+\'/admin/new#capture=\'')
  })
})

describe("create input", () => {
  it("needs a name and a brief (text or URL)", () => {
    expect(CreateIntroInput.safeParse({ recipientName: "Ada" }).success).toBe(false)
    expect(CreateIntroInput.safeParse({ recipientName: "", briefText: "x" }).success).toBe(false)
    expect(CreateIntroInput.safeParse({ recipientName: "Ada", briefUrl: "https://jobs.example/1" }).success).toBe(true)
  })
  it("rejects unsafe URLs and slugs", () => {
    expect(CreateIntroInput.safeParse({ recipientName: "Ada", briefText: "x", recipientUrl: "javascript:alert(1)" }).success).toBe(false)
    expect(CreateIntroInput.safeParse({ recipientName: "Ada", briefText: "x", slug: "../admin" }).success).toBe(false)
    expect(CreateIntroInput.safeParse({ recipientName: "Ada", briefText: "x", tone: "angry" }).success).toBe(false)
  })
  it("fills in defaults and normalises blanks to null", () => {
    const parsed = CreateIntroInput.parse({ recipientName: " Ada ", recipientCompany: "", briefText: " Needs X ", slug: "Ada-Acme" })
    const { brief, theme, slug } = toBrief(parsed, { tone: "direct", theme: "atelier" })
    expect(brief).toMatchObject({ recipientName: "Ada", recipientCompany: null, briefText: "Needs X", tone: "direct" })
    expect(theme).toBe("atelier")
    expect(slug).toBe("ada-acme")
  })
})

describe("sender snapshot", () => {
  it("reads the stored profile and survives bad data", () => {
    expect(senderFromSnapshot(JSON.stringify({ name: "Jordan Rivera", linkedin_url: "https://www.linkedin.com/in/x" }))).toMatchObject({ name: "Jordan Rivera", initials: "JR", linkedinUrl: "https://www.linkedin.com/in/x" })
    expect(senderFromSnapshot("not json")).toMatchObject({ name: "", initials: "·" })
    expect(senderFromSnapshot(null).website).toBe("")
  })
  it("makes initials", () => {
    expect(initials("ada")).toBe("A")
    expect(initials("  Mary  Ann  Lee ")).toBe("ML")
  })
})

describe("profile", () => {
  it("has safe defaults and rejects non-http links", () => {
    expect(Profile.parse({})).toMatchObject({ cta_text: "Book a call", default_theme: "midnight", default_tone: "warm" })
    expect(Profile.safeParse({ cta_url: "javascript:alert(1)" }).success).toBe(false)
    expect(Profile.safeParse({ resume: "x".repeat(40_001) }).success).toBe(false)
  })
})

describe("slugs", () => {
  it("makes readable slugs", () => {
    expect(slugify("Zoë Ñúñez & Co.")).toBe("zoe-nunez-co")
    expect(defaultSlug("Ada Moreno", "Northwind Analytics")).toBe("ada-northwind-analytics")
    expect(defaultSlug("  ", null)).toBe("intro")
    expect(nextSlugCandidate("ada", 1)).toBe("ada")
    expect(nextSlugCandidate("ada", 3)).toBe("ada-3")
  })
})

describe("types helpers", () => {
  it("fills the link into a message", () => {
    expect(fillMessage("See {{INTRO_URL}} and {{INTRO_URL}}", "https://x.example/i/a")).toBe("See https://x.example/i/a and https://x.example/i/a")
    expect(fillMessage("No placeholder", "U")).toBe("No placeholder\n\nU")
    expect(fillMessage("", "U")).toBe("U")
  })
  it("rates research depth and guards enums", () => {
    expect([0, 3, 8].map(researchDepth)).toEqual(["thin", "medium", "strong"])
    expect(isIntroTheme("atelier")).toBe(true)
    expect(isIntroStatus("opened")).toBe(true)
    expect(isIntroStatus("won")).toBe(false)
    expect(isSection("message")).toBe(true)
    expect(emptyContent().fit).toEqual([])
  })
})

describe("user agents", () => {
  it("flags link-preview bots and labels browsers", () => {
    expect(isBotUA("LinkedInBot/1.0 (compatible; Mozilla/5.0)")).toBe(true)
    expect(isBotUA("Slackbot-LinkExpanding 1.0")).toBe(true)
    expect(isBotUA("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1")).toBe(false)
    expect(parseUA("Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 Version/17.5 Mobile/15E148 Safari/604.1").device).toBe("mobile")
    expect(parseUA(null).label).toBe("Unknown client")
  })
  it("describes a visitor for the alert", () => {
    expect(describeVisitor("UA", "https://mail.example.com/inbox")).toBe("UA, from mail.example.com")
    expect(describeVisitor(null, "not a url")).toBe("unknown browser")
  })
})

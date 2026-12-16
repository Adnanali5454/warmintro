import { afterAll, beforeAll, beforeEach, expect } from "vitest"
import { describif, hasIntegrationDb, itif } from "./setup"

const on = hasIntegrationDb()

// Imported lazily so DATABASE_URL is already pointed at the test database.
let db: typeof import("@/lib/db")
let intro: typeof import("@/lib/intro/db")
let jobs: typeof import("@/lib/intro/jobs")
let settings: typeof import("@/lib/settings")
let gen: typeof import("@/lib/intro/generate")

const RESUME = "Led the migration of 40 batch pipelines to streaming.\nReduced warehouse spend by 38%."

describif(on)("intro pages on a real database", () => {
  beforeAll(async () => {
    db = await import("@/lib/db")
    intro = await import("@/lib/intro/db")
    jobs = await import("@/lib/intro/jobs")
    settings = await import("@/lib/settings")
    gen = await import("@/lib/intro/generate")
  })
  beforeEach(async () => {
    await db.sql`DELETE FROM intro_jobs`
    await db.sql`DELETE FROM intro_pages`
    await db.sql`DELETE FROM settings`
    await db.sql`DELETE FROM rate_limits`.catch(() => {})
  })
  afterAll(async () => {
    await db?.closeDb()
  })

  async function makePage(name = "Ada Moreno", company: string | null = "Northwind", slug?: string) {
    const profile = settings.Profile.parse({ name: "Jordan Rivera", resume: RESUME })
    const brief = { recipientName: name, recipientCompany: company, briefText: "Needs streaming.", tone: "warm" as const }
    return intro.createPage({ brief, slug, profileSnapshot: jobs.profileSnapshot(profile), generated: gen.templateIntro(brief, profile), theme: "midnight" })
  }

  itif(on)("creates pages with unique, readable slugs", async () => {
    const a = await makePage()
    const b = await makePage()
    const c = await makePage("Ada Moreno", "Northwind", "custom-ADDR")
    expect(a.slug).toBe("ada-northwind")
    expect(b.slug).toBe("ada-northwind-2")
    expect(c.slug).toBe("custom-addr")
    expect(a.status).toBe("draft")
    expect(JSON.parse(a.profile_snapshot)).toMatchObject({ name: "Jordan Rivera" })
    expect(JSON.parse(a.profile_snapshot)).not.toHaveProperty("notify_email")
    expect(await intro.getPageBySlug("ada-northwind")).toMatchObject({ id: a.id })
  })

  itif(on)("counts only real visitors and claims the first view exactly once", async () => {
    const p = await makePage()
    expect(await intro.recordView({ pageId: p.id, ip: "203.0.113.1", userAgent: "x", isAdmin: true })).toEqual({ firstView: false })
    expect(await intro.recordView({ pageId: p.id, ip: "203.0.113.1", userAgent: "LinkedInBot", isBot: true })).toEqual({ firstView: false })
    expect((await intro.getPage(p.id))!.status).toBe("draft")

    const results = await Promise.all(Array.from({ length: 6 }, (_, i) => intro.recordView({ pageId: p.id, ip: `203.0.113.${i}`, userAgent: "Safari", sessionId: `session-${i % 2}` })))
    expect(results.filter((r) => r.firstView)).toHaveLength(1)

    const after = (await intro.getPage(p.id))!
    expect(after.status).toBe("opened")
    expect(after.first_viewed_at).not.toBeNull()
    const stats = await intro.getStats(p.id)
    expect(stats).toMatchObject({ views: 6, sessions: 2, adminPreviews: 1, botHits: 1 })

    const views = await intro.listViews(p.id)
    expect(views).toHaveLength(8)
    expect(views.every((v) => !v.ip_hash || /^[0-9a-f]{16}$/.test(v.ip_hash))).toBe(true)
    expect(views.some((v) => v.ip_hash?.includes("203"))).toBe(false)
  })

  itif(on)("never moves a status a person set", async () => {
    const p = await makePage()
    await intro.updatePage(p.id, { status: "replied" })
    await intro.recordView({ pageId: p.id, ip: "198.51.100.7", userAgent: "Firefox" })
    expect((await intro.getPage(p.id))!.status).toBe("replied")
  })

  itif(on)("aggregates engagement in the list and filters it", async () => {
    const a = await makePage()
    await makePage("Sam Okafor", "Bluebird")
    await intro.recordView({ pageId: a.id, ip: "203.0.113.9", userAgent: "Chrome", sessionId: "s-1" })
    await intro.recordEvent(a.id, "s-1", "scroll_depth", { percent: 50 })
    await intro.recordEvent(a.id, "s-1", "scroll_depth", { percent: 90 })
    await intro.recordEvent(a.id, "s-1", "cta_click", { href: "https://cal.example.com/x" })

    const all = await intro.listPages()
    expect(all.total).toBe(2)
    const row = all.items.find((i) => i.id === a.id)!
    expect(row).toMatchObject({ views: 1, sessions: 1, max_scroll: 90, cta_clicks: 1 })

    expect((await intro.listPages({ q: "bluebird" })).items.map((i) => i.recipient_name)).toEqual(["Sam Okafor"])
    expect((await intro.listPages({ q: "%" })).total).toBe(0)
    expect((await intro.listPages({ status: "opened" })).items.map((i) => i.id)).toEqual([a.id])
    expect((await intro.listPages({ limit: 1 })).items).toHaveLength(1)

    expect(await intro.overviewStats()).toEqual({ pages: 2, opened: 1, replied: 0, views: 1 })
    const stats = await intro.getStats(a.id)
    expect(stats).toMatchObject({ maxScroll: 90, ctaClicks: 1 })
  })

  itif(on)("updates only the fields given and cascades deletes", async () => {
    const p = await makePage()
    const u = await intro.updatePage(p.id, { recipient_company: null, theme: "atelier" })
    expect(u).toMatchObject({ recipient_company: null, theme: "atelier", recipient_name: "Ada Moreno", tone: "warm" })
    expect(await intro.ensureUniqueSlug("ada-northwind", p.id)).toBe("ada-northwind")
    expect(await intro.ensureUniqueSlug("ada-northwind")).toBe("ada-northwind-2")

    await intro.recordView({ pageId: p.id, ip: "203.0.113.1", userAgent: "x" })
    expect(await intro.deletePage(p.id)).toBe(true)
    expect(await intro.deletePage(p.id)).toBe(false)
    const left = await db.sql`SELECT COUNT(*)::int AS n FROM intro_views`
    expect(left[0].n).toBe(0)
  })

  itif(on)("runs a job once, and reports a missing profile as a job error", async () => {
    const payload = { brief: { recipientName: "Ada Moreno", recipientCompany: "Northwind", briefText: "Needs streaming.", tone: "warm" as const }, theme: "monolith" as const, slug: null }

    const failing = await jobs.createJob(payload)
    expect(await jobs.runJob(failing, { provider: null })).toBeNull()
    expect(await jobs.getJob(failing)).toMatchObject({ status: "error", recipient_name: "Ada Moreno" })
    expect((await jobs.getJob(failing))!.error).toMatch(/profile/)

    await settings.saveProfile({ name: "Jordan Rivera", resume: RESUME })
    const id = await jobs.createJob(payload)
    const page = await jobs.runJob(id, { provider: null })
    expect(page).toMatchObject({ recipient_name: "Ada Moreno", theme: "monolith", model: "template" })
    expect(await jobs.getJob(id)).toMatchObject({ status: "done", page_id: page!.id, attempts: 1 })
    expect(await jobs.runJob(id, { provider: null })).toBeNull()
    expect((await jobs.listOpenJobs()).map((j) => j.id)).toEqual([failing])
  })

  itif(on)("sweeps: restarts stale jobs, fails them after the last attempt, runs waiting ones", async () => {
    await settings.saveProfile({ name: "Jordan Rivera", resume: RESUME })
    const payload = { brief: { recipientName: "Lee Park", briefText: "x", tone: "direct" as const }, theme: "midnight" as const, slug: null }
    const stale = await jobs.createJob(payload)
    const dead = await jobs.createJob(payload)
    const waiting = await jobs.createJob(payload)
    const fresh = await jobs.createJob(payload)
    await db.sql`UPDATE intro_jobs SET status = 'running', started_at = NOW() - interval '30 minutes', attempts = 1 WHERE id = ${stale}`
    await db.sql`UPDATE intro_jobs SET status = 'running', started_at = NOW() - interval '30 minutes', attempts = ${jobs.MAX_ATTEMPTS} WHERE id = ${dead}`
    await db.sql`UPDATE intro_jobs SET created_at = NOW() - interval '5 minutes' WHERE id IN (${stale}, ${waiting})`

    const res = await jobs.sweepJobs(5, { provider: null })
    expect(res).toEqual({ requeued: 1, failed: 1, ran: 2 })
    expect((await jobs.getJob(stale))!.status).toBe("done")
    expect((await jobs.getJob(dead))!.status).toBe("error")
    expect((await jobs.getJob(waiting))!.status).toBe("done")
    expect((await jobs.getJob(fresh))!.status).toBe("pending")
  })

  itif(on)("keeps the profile in the settings table", async () => {
    expect(await settings.getProfile()).toMatchObject({ name: "", cta_text: "Book a call" })
    await settings.saveProfile({ name: "Jordan", resume: "r", default_tone: "technical" })
    expect(await settings.getProfile()).toMatchObject({ name: "Jordan", default_tone: "technical" })
    await expect(settings.saveProfile({ website: "ftp://x" })).rejects.toThrow()
  })
})

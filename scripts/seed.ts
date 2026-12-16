/**
 * Demo data: an invented sender profile and three invented pages with a few visits, so you can click around
 * without an AI key. Every person and company here is made up. Refuses to run with NODE_ENV=production.
 *
 *   npm run seed
 */
import { closeDb, sql } from "@/lib/db"
import { createPage, recordEvent, recordView } from "@/lib/intro/db"
import { profileSnapshot } from "@/lib/intro/jobs"
import type { GeneratedIntro, IntroBrief, IntroTheme } from "@/lib/intro/types"
import { saveProfile } from "@/lib/settings"

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to seed a production database.")
  process.exit(1)
}

const RESUME = `Jordan Rivera, data platform engineer.
Led the migration of 40 batch pipelines to a streaming platform, cutting data latency from 6 hours to 4 minutes.
Built a self-serve analytics layer used by 300 analysts across 5 business units.
Reduced warehouse spend by 38% by moving cold data to object storage and adding query budgets.
Mentored 6 engineers; two now lead their own teams.
Speaker on data contracts at two regional engineering meetups.`

async function main() {
  const profile = await saveProfile({
    name: "Jordan Rivera",
    headline: "Data platform engineer",
    website: "https://example.com",
    linkedin_url: "",
    resume: RESUME,
    cta_text: "Book a 20 minute call",
    cta_url: "https://cal.example.com/jordan/20min",
    default_theme: "midnight",
    default_tone: "warm",
    notify_email: "",
  })

  const pages: { brief: IntroBrief; theme: IntroTheme; gen: GeneratedIntro; views: number }[] = [
    {
      brief: { recipientName: "Ada Moreno", recipientCompany: "Northwind Analytics", recipientRole: "VP Engineering", briefText: "Senior data platform engineer. Must have run streaming pipelines at scale and cut warehouse cost.", tone: "warm" },
      theme: "midnight",
      views: 3,
      gen: {
        model: "template",
        research: [{ type: "search", query: "Ada Moreno Northwind Analytics", resultUrls: ["https://example.org/northwind-engineering-blog"] }],
        dropped: [{ section: "proofPoints", reason: "The quote was not found in your profile.", item: { title: "Scaled Kafka to 1M events/s" } }],
        messageSubject: "A one-page answer to your data platform role",
        messageBody: "Hi Ada,\n\nI wrote a short page on how my streaming and cost work lines up with the role:\n{{INTRO_URL}}\n\nJordan",
        content: {
          hero: { greeting: "Hi Ada,", headline: "Streaming pipelines and a smaller warehouse bill, already done once.", subheadline: "Two of the role's hardest asks are things I have shipped. Here is the short version." },
          fit: [
            { requirement: "Has run streaming pipelines at scale", evidence: "I moved 40 batch pipelines to streaming, so data that took 6 hours now lands in 4 minutes.", quote: "Led the migration of 40 batch pipelines to a streaming platform" },
            { requirement: "Cuts warehouse cost", evidence: "Cold data went to object storage and queries got budgets: spend fell 38%.", quote: "Reduced warehouse spend by 38%" },
          ],
          commonGround: [{ point: "Your team writes publicly about data contracts, a topic I have spoken on at two meetups.", sourceUrl: "https://example.org/northwind-engineering-blog" }],
          proofPoints: [{ title: "Self-serve analytics", description: "A layer 300 analysts use across 5 business units.", metric: "300 analysts", requirement: "Enables analysts", quote: "Built a self-serve analytics layer used by 300 analysts" }],
          about: "I build data platforms that people actually use, and I care as much about the bill as the latency.",
          cta: { text: "Book a 20 minute call", href: "https://cal.example.com/jordan/20min" },
        },
      },
    },
    {
      brief: { recipientName: "Sam Okafor", recipientCompany: "Bluebird Health", recipientRole: "Head of Data", briefText: "We need someone to mentor a young data team and set up data contracts.", tone: "direct" },
      theme: "atelier",
      views: 0,
      gen: {
        model: "template",
        research: [],
        dropped: [],
        messageSubject: "Data contracts and a growing team",
        messageBody: "Hi Sam,\n\nShort page on how I would help your team: {{INTRO_URL}}\n\nJordan",
        content: {
          hero: { greeting: "Hi Sam,", headline: "Data contracts, taught to a team that is still growing.", subheadline: "I have mentored six engineers and spoken on contracts. Here is what that looks like for you." },
          fit: [{ requirement: "Mentor a young data team", evidence: "Six engineers mentored; two now lead teams.", quote: "Mentored 6 engineers; two now lead their own teams." }],
          commonGround: [],
          proofPoints: [],
          about: "Direct, practical and happiest when the team no longer needs me in the room.",
          cta: { text: "Book a 20 minute call", href: "https://cal.example.com/jordan/20min" },
        },
      },
    },
    {
      brief: { recipientName: "Lee Park", recipientCompany: "Copperleaf Retail", recipientRole: "CTO", briefText: "Exploring a move from nightly batch to near real time inventory data.", tone: "technical" },
      theme: "monolith",
      views: 1,
      gen: {
        model: "template",
        research: [],
        dropped: [],
        messageSubject: "Nightly batch to near real time",
        messageBody: "Hi Lee,\n\n{{INTRO_URL}}\n\nJordan",
        content: {
          hero: { greeting: "Hi Lee,", headline: "From nightly batch to minutes, without a rewrite.", subheadline: "The same move I made for 40 pipelines, sized for inventory data." },
          fit: [{ requirement: "Near real time inventory data", evidence: "6 hours to 4 minutes on 40 pipelines.", quote: "cutting data latency from 6 hours to 4 minutes" }],
          commonGround: [],
          proofPoints: [{ title: "Latency", description: "Streaming replaced nightly loads.", metric: "4 minutes", requirement: "Fresh data", quote: "cutting data latency from 6 hours to 4 minutes" }],
          about: "I like boring, observable pipelines.",
          cta: { text: "Book a 20 minute call", href: "https://cal.example.com/jordan/20min" },
        },
      },
    },
  ]

  for (const p of pages) {
    const row = await createPage({ brief: p.brief, profileSnapshot: profileSnapshot(profile), generated: p.gen, theme: p.theme })
    for (let i = 0; i < p.views; i++) {
      await recordView({ pageId: row.id, ip: `203.0.113.${10 + i}`, userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15", referer: null, sessionId: `demo-session-${i}` })
      await recordEvent(row.id, `demo-session-${i}`, "scroll_depth", { percent: 75 })
    }
    if (p.views > 1) await sql`UPDATE intro_pages SET status = 'replied' WHERE id = ${row.id}`
    console.log(`Created /i/${row.slug}`)
  }
}

main()
  .then(() => closeDb())
  .catch(async (err) => {
    console.error(err)
    await closeDb()
    process.exit(1)
  })

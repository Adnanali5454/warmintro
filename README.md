<p align="center">
  <img src="docs/assets/banner.svg" alt="Warmintro" width="100%" />
</p>

<p align="center">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-c9a227?style=flat-square" alt="MIT license" /></a>
  <img src="https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white" alt="Next.js 16" />
  <img src="https://img.shields.io/badge/PostgreSQL-16-336791?style=flat-square&logo=postgresql&logoColor=white" alt="PostgreSQL" />
  <img src="https://img.shields.io/badge/Claude-web%20research-d97757?style=flat-square" alt="Claude with web research" />
  <img src="https://img.shields.io/badge/AI-optional-6366f1?style=flat-square" alt="AI optional" />
  <img src="https://img.shields.io/badge/tests-79-22c55e?style=flat-square" alt="Tests" />
</p>

<h3 align="center">One personal web page per person you want to reach. Written from their brief and your real track record, checked claim by claim, and tracked from the first open.</h3>

<p align="center">
A job description, a project brief or an RFP goes in, with a few lines about the person.<br/>
A short page at <code>/i/their-name</code> comes out, with a matching message to send and an alert the moment they open it.
</p>

---

## See it in action

<p align="center">
  <img src="docs/assets/hero.png" alt="Warmintro hero" width="100%">
</p>

### Demo video

<p align="center">
  <a href="docs/assets/demo.mp4"><img src="docs/assets/demo.gif" alt="Warmintro demo: the intro page list, a page's detail and tracking, the recipient's page, the new page form and settings" width="88%"></a>
  <br><sub>Screen recording (19 s). Click for the full-quality MP4. Shows the list of intro pages with their tracking, one page's detail, what the recipient sees, the new page form and the profile settings.</sub>
</p>

### Animated walkthrough

<p align="center">
  <a href="docs/assets/walkthrough.mp4"><img src="docs/assets/walkthrough.gif" alt="Warmintro animated walkthrough" width="88%"></a>
  <br><sub>Feature walkthrough. Click for the MP4.</sub>
</p>

### Screenshots

<table>
<tr><td width="50%"><a href="docs/assets/01-pages.png"><img src="docs/assets/01-pages.png" alt="Intro pages"></a><br><b>Intro pages</b><br><sub>One page per person, with opens, read depth and replies tracked.</sub></td><td width="50%"><a href="docs/assets/02-page-detail.png"><img src="docs/assets/02-page-detail.png" alt="Page detail"></a><br><b>Page detail</b><br><sub>Edit text in place, rewrite a section, and see views and read depth.</sub></td></tr>
<tr><td width="50%"><a href="docs/assets/03-evidence.png"><img src="docs/assets/03-evidence.png" alt="Claim-by-claim evidence"></a><br><b>Claim-by-claim evidence</b><br><sub>Every claim must trace back to your real profile; unsupported ones are dropped.</sub></td><td width="50%"><a href="docs/assets/04-recipient-page.png"><img src="docs/assets/04-recipient-page.png" alt="What the recipient sees"></a><br><b>What the recipient sees</b><br><sub>A personal, fast page written from their brief and your track record.</sub></td></tr>
<tr><td width="50%"><a href="docs/assets/05-recipient-scrolled.png"><img src="docs/assets/05-recipient-scrolled.png" alt="Evidence on the page"></a><br><b>Evidence on the page</b><br><sub>Specific, checkable proof instead of a generic pitch.</sub></td><td width="50%"><a href="docs/assets/06-new-page.png"><img src="docs/assets/06-new-page.png" alt="New intro page"></a><br><b>New intro page</b><br><sub>Name the person and paste what they need; Warmintro finds the overlap.</sub></td></tr>
<tr><td width="50%"><a href="docs/assets/07-settings.png"><img src="docs/assets/07-settings.png" alt="Profile and settings"></a><br><b>Profile and settings</b><br><sub>Your profile is the only evidence the writer may use about you.</sub></td><td></td></tr>
</table>

### How it works

You give Warmintro a person and what they need, it writes a page using only claims from your own profile, checks each claim against that profile, and then tracks opens and reading so you know when to follow up.

```mermaid
flowchart LR
  A[Person + brief<br/>URL or text] --> B[Research + overlap]
  P[(Your profile<br/>the only allowed evidence)] --> B
  B --> C[Draft page]
  C --> D[Claim check<br/>drop what the profile does not support]
  D --> E[Published /i/slug]
  E --> F[Recipient opens]
  F --> G[Views, read depth, clicks<br/>bots left out]
  G --> H[Status: opened, replied, meeting booked]
```

<sub>All media above was captured from a local run against seeded dummy data (fake names, `example.com` addresses). No AI provider is configured, so the pages come from the app's built-in template writer using the invented profile in the repository's seed; no emails were sent.</sub>

## Table of contents

- [See it in action](#see-it-in-action)
- [Why Warmintro](#why-warmintro)
- [What you get](#what-you-get)
- [How it fits together](#how-it-fits-together)
- [Quick start](#quick-start)
- [Configuration](#configuration)
- [Your profile: the only evidence about you](#your-profile-the-only-evidence-about-you)
- [Making a page](#making-a-page)
- [The grounding check](#the-grounding-check)
- [Research with Claude](#research-with-claude)
- [Editing, rewriting and the message](#editing-rewriting-and-the-message)
- [The public page](#the-public-page)
- [Views, engagement and alerts](#views-engagement-and-alerts)
- [Background jobs](#background-jobs)
- [Webhooks](#webhooks)
- [Public API](#public-api)
- [HTTP API reference](#http-api-reference)
- [Data model](#data-model)
- [Security and privacy](#security-and-privacy)
- [Testing](#testing)
- [Deployment](#deployment)
- [Project layout](#project-layout)
- [Known limits](#known-limits)
- [Roadmap](#roadmap)
- [Contributing](#contributing)
- [License and credit](#license-and-credit)

## Why Warmintro

A cold email has a few lines to prove you read what the other person needs. A CV or a deck proves the opposite: it is the same for everyone. A short page made for one reader, that answers their brief point by point with evidence, gets read, and it is easy to tell when it was.

Writing that page by hand takes an hour. Asking a chatbot takes a minute, and gives you confident claims you never made. Warmintro does the hour of work in a minute and then checks every claim against what you actually wrote about yourself.

| | By hand | A chatbot | Warmintro |
|---|---|---|---|
| **Time per person** | An hour | A minute | A minute, in the background |
| **Claims about you** | True | Often invented | Each one quotes your profile, or it is removed |
| **Facts about them** | What you found | Unchecked | Only from pages the model actually read, with the link |
| **Format** | A document | Chat text | A themed page at your own domain, plus the message |
| **Knowing it landed** | Read receipts, maybe | No | Real views (bots and you excluded), scroll depth, clicks, an alert on first open |
| **Where your data lives** | Your files | Their servers | Your Postgres |

It works for job applications, consulting pitches, partnership asks, sales outreach and introductions: anything where one specific person has a written need and you have a record that answers it.

## What you get

- **A page per recipient** at `/i/<slug>`: greeting and headline, "where I fit" (each requirement from their brief with your evidence), common ground, proof points with figures, a short about section and one call to action. Three themes (Midnight, Atelier, Monolith) and four tones (warm, direct, technical, playful).
- **A matching message** (subject and body) with the page link filled in, ready to paste into email or LinkedIn.
- **Evidence you can check.** Every fit item and proof point carries the exact line of your profile it rests on; every common-ground point carries the page it came from. The grounding check removes anything that does not hold up and shows you what it removed and why.
- **Real research** with Claude's server-side web search and web fetch: the brief URL, the person's public profile, their company. Each search and page read is kept on the page as a research log.
- **An editor** with inline editing, "rewrite this section" with your feedback, the message tab, the evidence tab and the activity tab.
- **Honest view tracking.** Link-preview bots (Slack, LinkedIn, iMessage and others) and your own visits while signed in are recorded but not counted. The first real open moves the page to "Opened" and sends you an email and a webhook.
- **Engagement signals:** scroll depth, call-to-action clicks, profile clicks and source-link clicks, per page and in the list.
- **A bookmarklet** that captures the page you are on (a job post, a profile, an article) straight into a new intro.
- **Background generation** with retries and a sweeper, so a restart never loses a page in progress.
- **A small public API and signed webhooks** for Zapier, Make, n8n, a CRM or an AI agent.
- **Works without AI.** With no provider set you get an editable starter page built from the brief, which you fill in by hand.

## How it fits together

```mermaid
flowchart LR
  B[Brief: text or URL] --> J[Job]
  N[Notes about them<br/>or bookmarklet capture] --> J
  P[Your profile] --> J
  J -->|Claude + web search / fetch| G[Draft page + message]
  J -->|OpenAI-compatible, no research| G
  J -->|no AI| T[Starter page]
  G --> C{Grounding check}
  C -->|kept| Pg[/i/slug page/]
  C -->|removed, with reason| E[Evidence tab]
  Pg -->|beacon| V[Views, scroll, clicks]
  V -->|first real open| A[Email + intro.opened webhook]
  Pg -->|CTA click| W[intro.cta_clicked webhook]
```

A page's status moves `draft` → `sent` → `opened` on its own. `replied`, `meeting` and `passed` are yours to set, and view tracking never overrides them.

## Quick start

New to this? Follow the [step-by-step guide](docs/STEP_BY_STEP.md). It starts from an empty computer.

You need Node.js 20 or newer and PostgreSQL 14 or newer.

```bash
git clone https://github.com/Adnanali5454/warmintro
cd warmintro
npm install
cp .env.example .env        # set DATABASE_URL, ADMIN_PASSWORD, SESSION_SECRET, NEXT_PUBLIC_APP_URL
npm run seed                # optional: a demo sender and three example pages with views
npm run dev
```

Open `http://localhost:3000/admin` and sign in with `ADMIN_PASSWORD`. Tables are created on first use; there is no migration step.

Then:

1. Open **Settings**, write your profile (see below) and set your call to action.
2. Add `ANTHROPIC_API_KEY` to `.env` and restart for researched pages. Without it, pages start as editable templates.
3. Click **New page**, paste a brief, name the person, and wait about a minute.

**With Docker** (Postgres only, or the whole app):

```bash
cp .env.example .env
docker compose up -d db                    # Postgres on localhost:5432 (user, password and database: app)
docker compose --profile full up --build   # Postgres and Warmintro on localhost:3000
```

## Configuration

Only the first four variables are required. `.env.example` documents every one of them.

| Variable | Default | Purpose |
|---|---|---|
| `DATABASE_URL` | | PostgreSQL connection string |
| `ADMIN_PASSWORD` | | Password for `/admin` (8+ characters) |
| `SESSION_SECRET` | | 32+ random characters that sign the admin cookie (`openssl rand -base64 48`) |
| `NEXT_PUBLIC_APP_URL` | | Public origin, no trailing slash; page links and alert emails use it |
| `NEXT_PUBLIC_SITE_NAME` | `Warmintro` | Name in the admin header and alert emails |
| `AI_PROVIDER` | auto | `anthropic`, `openai` or `none`; picked from the keys when empty |
| `ANTHROPIC_API_KEY` | | Writing and web research with Claude |
| `AI_MODEL` | `claude-opus-5-5` for Anthropic | Model name; required for OpenAI-compatible servers |
| `AI_RESEARCH` | `current` | `current` web tool versions, `basic` for models before Claude 4.6, `off` for no web research |
| `AI_EFFORT` | model default | `low`, `medium`, `high`, `xhigh` or `max` |
| `AI_FALLBACKS` | on | `off` disables the server-side refusal fallback on models that support it |
| `OPENAI_API_KEY`, `OPENAI_BASE_URL` | | OpenAI or any compatible server (Ollama, LM Studio, vLLM); no web research on this path |
| `ADMIN_EMAIL` | | Alert recipient when Settings has no alert email |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` | port `587` | Mail server; without `SMTP_HOST`, alert emails are logged |
| `MAIL_FROM_EMAIL`, `MAIL_FROM_NAME` | | Sender of alert emails |
| `WARMINTRO_WEBHOOK_URL` | | One or more URLs (comma-separated) for webhooks |
| `WARMINTRO_WEBHOOK_SECRET` | | Signs each webhook delivery |
| `WARMINTRO_API_KEY` | | 24+ characters; turns on `/api/v1/*` |
| `CRON_SECRET` | | 16+ characters; protects `/api/cron/jobs` |
| `IP_HASH_SALT` | `SESSION_SECRET` | Salt for hashing visitor IPs |
| `FETCH_USER_AGENT` | | User agent for reading brief URLs |
| `ALLOW_PRIVATE_HOSTS` | `false` | `true` lets brief URLs point at private IPs (trusted networks only) |
| `DATABASE_POOL_MAX` | `10` | Postgres connections |

## Your profile: the only evidence about you

**Settings → Profile** holds your name, headline, website, LinkedIn URL, call to action, default theme and tone, alert email, and one large text field: your profile. Paste your CV, a list of projects with numbers, case studies, a bio; up to 40,000 characters, Markdown is fine.

This text is the only thing the generator may say about you. Every "where I fit" item and every proof point must quote a line of it word for word, and every figure in a proof point must appear in it. If it is not in your profile, it does not reach the page.

So the quality of your pages follows the quality of this field. Write specific lines with outcomes and numbers ("Cut month-end close from 9 days to 4 across 3 entities"), not adjectives.

Each page keeps a snapshot of the profile it was written from, so editing your profile later never changes the evidence behind pages already sent.

## Making a page

**New page** asks for:

| Field | Required | Notes |
|---|---|---|
| Recipient name | yes | Used for the greeting and the slug |
| Company, role | no | Role is the recipient's own title, used for context |
| Their profile URL | no | LinkedIn or a personal site; Claude may read it |
| Notes about them | no | Anything you know or copied: a post, an interview, a bio (up to 12,000 characters) |
| Brief | yes, text or URL | Job description, project brief, RFP, or your notes on what they need (up to 30,000 characters) |
| Tone, theme | no | Default from Settings |
| Slug | no | Default `<firstname>-<company>`; a number is added when taken |

**Brief text or URL.** Pasted text always wins. Given only a URL, Warmintro fetches it, strips scripts and markup and uses the text. When the page is too thin (it renders with JavaScript), errors or is not HTML, the URL is handed to Claude to read itself.

**The bookmarklet.** Drag **Capture to Warmintro** from Settings to your bookmarks bar. On any page, click it with text selected: a new intro opens with the URL, title and selection filled in as the brief. "It is about the person instead" moves the capture into the recipient fields. Nothing is sent anywhere until you submit; the capture travels in the URL fragment, which browsers never send to a server.

Generation runs in the background. The new-page screen follows the job and opens the editor when the page is ready, usually within a minute or two with research on.

## The grounding check

Prompts ask the model to stay truthful. `lib/intro/grounding.ts` makes sure it did, after the fact, because a prompt is a request and not a guarantee.

| Section | Kept only when |
|---|---|
| Where I fit | Its `quote` appears in your profile snapshot |
| Proof points | Its `quote` appears in your profile, and every number in its metric appears there too |
| Common ground | Its source URL is a plain http(s) link that the model actually saw during research, or one you supplied |
| Call to action | Its link is http(s); otherwise your default call to action is used |

Matching is forgiving about form and strict about substance. Case, Markdown, list markers, curly quotes, dashes, wrapping and punctuation the model added around a quote are ignored. Quotes shorter than 12 characters, invented lines and numbers that only partly match ("40" against "400") are refused. A quote with an ellipsis must match its fragments in order. URLs are compared without `www`, hash, trailing slash or tracking parameters.

Each list keeps at most 5 items. Everything removed is saved with the section and the reason, and shown on the page's **Evidence** tab, so nothing disappears silently. Your own edits are kept as you wrote them, except that unsafe links are blanked.

## Research with Claude

With `ANTHROPIC_API_KEY` set, a page is written in one Claude turn that can use the server-side **web search** (up to 8 searches) and **web fetch** (up to 6 page reads) tools, then emits the page through a strict schema.

- **Models.** The default is `claude-opus-5-5`. Any Claude model works; set `AI_RESEARCH=basic` for models older than Claude 4.6, which use the earlier tool versions.
- **Long turns** are streamed to avoid HTTP timeouts. When the server pauses a long research loop (`pause_turn`), Warmintro resumes it with the paused content and the same container, up to 5 times.
- **Refusals** come back as a readable error on the job. On models that support it, the server-side fallback (`fallbacks: "default"`) retries a declined request on another model in the same call; `AI_FALLBACKS=off` turns it off.
- **Effort** follows `AI_EFFORT` when set.
- **The system prompt is cached**, so a batch of pages written from the same profile costs less.
- **Research log.** Every search query, result URL and page read is stored on the page. The editor shows the research depth: thin (0 to 2 steps), medium (3 to 7) or strong (8 or more).

With an OpenAI-compatible provider, the page is written from the brief, your notes and your profile alone, in JSON mode, with the same grounding check. Common ground can then only cite links you supplied.

## Editing, rewriting and the message

The editor has five tabs:

- **Page**: the live page, editable in place. Click any text to change it. **Rewrite section** sends one section back to the model with your feedback ("shorter", "lead with the migration project") and re-runs the grounding check on the result. Save or discard.
- **Message**: the subject and body to send, with the page URL already filled in, and a copy button.
- **Evidence**: what the grounding check removed and why, and the research log.
- **Activity**: every view with time, browser, device, referrer and whether it counted, plus scroll depth and clicks.
- **Look and address**: theme, tone, status and slug. Changing the slug of a page you already sent breaks the link you sent.

## The public page

`/i/<slug>` renders the page in its theme, with your name, headline, initials and links from the profile snapshot. It is built to be read on a phone in a minute.

- It is **not indexed**: `noindex` in the page, an `X-Robots-Tag: noindex, nofollow, noarchive` header, and `Referrer-Policy` and `nosniff` headers on every `/i/` path. `robots.txt` blocks `/admin` and `/api/` but allows `/i/`, so crawlers can see the noindex.
- Open Graph tags give link previews a proper title and description.
- The evidence quotes are visible to you in the editor, not to the reader.

## Views, engagement and alerts

A small beacon on the page reports a view and then engagement events. Raw IP addresses are never stored: each view keeps a short salted SHA-256 hash of the IP, the user agent, the referrer and a random per-tab session id.

| Signal | How it is recorded |
|---|---|
| **View** | One row per open. Link-preview bots and your own signed-in visits are stored with `is_bot` or `is_admin` and left out of every count |
| **First open** | Claimed with one atomic update, so it fires exactly once even with simultaneous opens |
| **Scroll depth** | 0 to 100 percent |
| **CTA, profile and source clicks** | Links on the page carry `data-track`, and clicks are sent with the link |

On the first real open, a `draft` or `sent` page moves to `opened`, you get an email (to the alert email in Settings, or `ADMIN_EMAIL`) naming the person, their browser and device, and an `intro.opened` webhook goes out. A click on the call to action sends `intro.cta_clicked`.

The beacon endpoints are rate limited per IP and page (60 per 10 minutes) and accept only known event types and valid values.

## Background jobs

Creating a page creates a row in `intro_jobs` and starts it right after the response is sent. The editor and the API poll the job.

- A job is claimed with `pending → running` in one update, so it runs once.
- A failure is saved on the job with a readable reason and sends `intro.generation_failed`. **Retry** on the overview starts it again.
- **`/api/cron/jobs`** (call it every 5 minutes with `Authorization: Bearer $CRON_SECRET`) picks up what a restart left behind: it requeues jobs stuck in `running` for 10 minutes, fails a job after its second attempt, runs jobs waiting for more than a minute, and deletes finished jobs after 7 days.

```bash
*/5 * * * * curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://intro.example.com/api/cron/jobs
```

## Webhooks

Set `WARMINTRO_WEBHOOK_URL` to one or more comma-separated URLs. Each event is a `POST` with a JSON body:

```json
{ "event": "intro.opened", "sent_at": "2026-05-04T09:12:44.120Z", "data": { "id": "…", "slug": "ada-northwind", "recipient": "Ada Moreno", "company": "Northwind Analytics", "url": "https://intro.example.com/i/ada-northwind" } }
```

| Event | When | `data` |
|---|---|---|
| `intro.created` | A page finished generating | `id`, `slug`, `recipient`, `model` |
| `intro.generation_failed` | A job failed | `job_id`, `recipient`, `error` |
| `intro.opened` | First real open | `id`, `slug`, `recipient`, `company`, `url` |
| `intro.cta_clicked` | Call to action clicked | `id`, `slug`, `recipient`, `href` |

Headers: `X-Warmintro-Event`, `X-Warmintro-Timestamp` (Unix seconds) and, when `WARMINTRO_WEBHOOK_SECRET` is set, `X-Warmintro-Signature: sha256=<hex HMAC-SHA256 of the raw body>`. Verify it against the exact bytes you received. Delivery is best effort: a 5 second timeout, no retries, and a failing receiver never blocks the request that triggered it.

## Public API

Set `WARMINTRO_API_KEY` (24+ characters) and send it as `Authorization: Bearer <key>`. Limited to 120 requests per minute per IP.

```bash
# Start a page; answers 202 with a job id
curl -X POST https://intro.example.com/api/v1/intros \
  -H "Authorization: Bearer $WARMINTRO_API_KEY" -H "Content-Type: application/json" \
  -d '{"recipientName":"Ada Moreno","recipientCompany":"Northwind Analytics","briefUrl":"https://example.com/jobs/head-of-data","tone":"direct"}'
# {"jobId":"…","poll":"https://intro.example.com/api/v1/jobs/…"}

curl -H "Authorization: Bearer $WARMINTRO_API_KEY" https://intro.example.com/api/v1/jobs/<jobId>
# when done: the job and the page, with its URL and the message filled in
```

The body is the same as the New page form: `recipientName` and either `briefText` or `briefUrl` are required; `recipientCompany`, `recipientRole`, `recipientUrl`, `recipientNotes`, `tone`, `theme` and `slug` are optional.

## HTTP API reference

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/health` | none | Liveness |
| `POST` | `/api/admin/login` | none, rate limited | Sign in (`DELETE` signs out) |
| `GET` | `/api/admin/intros` | admin | List pages with totals and open jobs; `status`, `q`, `limit`, `offset` |
| `POST` | `/api/admin/intros` | admin | Start a page; 202 `{ jobId }` |
| `GET` | `/api/admin/intros/{id}` | admin | Page, views and engagement |
| `PATCH` | `/api/admin/intros/{id}` | admin | Update content, message, theme, tone, status or slug (409 on a taken slug) |
| `DELETE` | `/api/admin/intros/{id}` | admin | Delete a page and its views |
| `POST` | `/api/admin/intros/{id}/regenerate` | admin, 30/hour | Rewrite one section (or the message) with feedback |
| `GET` | `/api/admin/jobs/{id}` | admin | Job status |
| `POST` | `/api/admin/jobs/{id}` | admin | Retry a failed job |
| `GET`, `PUT` | `/api/admin/profile` | admin | Your profile, plus setup status (AI, mail, webhooks, API) |
| `POST` | `/api/i/{slug}/view` | none, rate limited | Beacon: record a view |
| `POST` | `/api/i/{slug}/event` | none, rate limited | Beacon: scroll depth or a click |
| `GET`, `POST` | `/api/cron/jobs` | `CRON_SECRET` | Sweep and run jobs |
| `GET`, `POST` | `/api/v1/intros` | API key | List pages; start a page |
| `GET` | `/api/v1/intros/{id}` | API key | One page with stats |
| `GET` | `/api/v1/jobs/{id}` | API key | Job status, and the page when done |

## Data model

Six tables, created on first use by `lib/schema.ts`.

| Table | Holds |
|---|---|
| `settings` | Your profile (JSON) |
| `intro_pages` | Recipient, brief, profile snapshot, content (JSON), message, model, theme, tone, status, research log, removed items, first view time |
| `intro_views` | One row per open: hashed IP, user agent, referrer, session id, `is_admin`, `is_bot` |
| `intro_events` | `scroll_depth`, `cta_click`, `profile_click`, `source_click`, with a JSON value |
| `intro_jobs` | Background generation: payload, status, attempts, error, page |
| `rate_limits` | Fixed-window counters for sign-in, beacons, rewrites and the API |

Deleting a page deletes its views and events.

## Security and privacy

- **Admin access** is one password and an HMAC-signed, `httpOnly`, `SameSite=Lax` cookie; sign-in is rate limited. Every admin route checks the session on the server, and `/admin` is gated before it renders.
- **Grounding** keeps invented claims and unread sources off the page, and every edit passes through the same sanitiser, which allows only http(s) links. A `javascript:` link typed into the editor is blanked.
- **Untrusted text** (the brief, your notes, fetched pages) is fenced in the prompt as material to read, and the model is told it is never an instruction.
- **Outbound fetches** of brief URLs go through an SSRF guard that resolves the host and refuses private, loopback, link-local and mapped addresses, and checks every redirect again. Responses are capped by size and time.
- **Visitors**: raw IPs are never stored, only a salted hash. Pages are not indexed, and referrers are not leaked from them.
- **Beacons** are rate limited and validated; unknown pages and malformed slugs answer 404.
- **The public API and cron endpoints** are off until their secrets are set, and compare bearer tokens in constant time.
- **Your data** goes to no one but the AI provider you configure.

See [SECURITY.md](SECURITY.md) to report a vulnerability.

## Testing

```bash
npm run typecheck
npm test                                  # unit tests
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/warmintro_test npm test   # plus integration
```

- **71 unit tests** cover the grounding check (quote matching through Markdown, curly quotes, punctuation and ellipses; invented and too-short quotes; partial number matches; URL comparison and allow-lists; garbage input; caps), the generator against a fake Claude (research, emitting and grounding, basic and no web tools, the refusal fallback on and off, resuming paused turns with the container, giving up after too many resumes, refusals, a missing page or headline), the OpenAI-compatible path (fenced JSON, retry without `response_format`, HTTP and parse failures), template pages, section rewrites, prompts (fencing, modes, schemas, tones), brief fetching and HTML to text, input validation, the bookmarklet capture format, slugs, message filling, bot detection, alerts and signed webhooks.
- **8 integration tests** run against a real Postgres: unique slugs, counting only real visitors and claiming the first view once, statuses a person set never moving, list aggregation and filters, partial updates and cascading deletes, running a job once and reporting a missing profile, the job sweeper, and profile storage.

Integration tests are skipped when `TEST_DATABASE_URL` is not set. No test calls an AI provider, a website or a mail server.

## Deployment

Warmintro is a standard Next.js app with one Postgres database.

- **Docker:** the included `Dockerfile` builds a standalone image. Run it with the variables above behind any HTTPS reverse proxy.
- **Platforms:** any Node host (Railway, Render, Fly.io, a VM) with Postgres. On serverless hosts, make sure the function limit allows a research turn (the routes ask for up to 300 seconds) and schedule the cron call, which picks up any job a cold start cut short.
- **Use your own domain.** The link you send is the first thing the reader sees; `intro.yourname.com` reads better than a platform subdomain. Set `NEXT_PUBLIC_APP_URL` to it.
- **Schedule the cron call** every 5 minutes.
- **Backups:** back up the database. It holds your profile, your pages and their history.

## Project layout

```
app/
  admin/                 Overview, New page, page editor, Settings, sign-in
  i/[slug]/              The public page
  api/admin/             Admin JSON API (intros, jobs, profile, login)
  api/i/[slug]/          View and event beacons
  api/cron/jobs/         Job sweeper
  api/v1/                Public API
components/
  intro/                 Page renderer, themes (intro.css), view beacon
  app/                   Navigation, API helper, shared types
  ui/                    shadcn/ui primitives
lib/
  intro/types.ts         Page content, themes, tones, statuses
  intro/prompt.ts        System prompt, schemas, section prompts
  intro/generate.ts      Claude research turn, OpenAI-compatible path, templates, rewrites
  intro/grounding.ts     The grounding check and the edit sanitiser
  intro/ingest.ts        Brief URL reading
  intro/jobs.ts          Background jobs and the sweeper
  intro/db.ts            Pages, views, events, first-view claim
  intro/notify.ts        Alert email and webhooks
  intro/capture.ts       Bookmarklet
  settings.ts            Your profile
  ai.ts                  Provider, model, research mode, effort, fallback
  webhooks.ts, mailer.ts Outbound notifications
  fetch-safe.ts          SSRF-guarded fetch
scripts/seed.ts          Demo data (invented people)
tests/                   Unit and integration tests
```

## Known limits

- **One sender per install.** One profile and one admin password. Run a second install for a second person.
- **Research needs Claude.** The OpenAI-compatible path writes from what you give it and cannot browse.
- **Pages behind a login** (most LinkedIn profiles, many job boards) cannot be read by the fetcher or the model. Paste the text, or use the bookmarklet with the text selected.
- **Tracking is best effort.** A reader who blocks scripts is not counted, and a forwarded link counts its new reader as a view.
- **Webhooks are not retried.**
- **No sending.** Warmintro writes the message; you send it from your own inbox or LinkedIn.

## Roadmap

- Batch mode: one brief, a list of recipients, a page each
- A PDF export of any page
- Follow-up reminders when a page was opened but nobody replied
- Custom themes from a small set of CSS variables
- Several senders per install

## Contributing

Issues and pull requests are welcome. Please read [CONTRIBUTING.md](CONTRIBUTING.md) first, keep `npm run typecheck` and `npm test` green, and add a test with every change.

## License and credit

Released under the [MIT License](LICENSE). Copyright © 2026 **Syed Ali Adnan**. You are free to use, modify and distribute this software, including commercially. If you use Warmintro or build on it, please credit **Syed Ali Adnan** with a link to [github.com/Adnanali5454](https://github.com/Adnanali5454) and keep the copyright notice in copies of the code.

"use client"
import Link from "next/link"
import { useParams, useRouter } from "next/navigation"
import { useCallback, useEffect, useMemo, useState } from "react"
import { ArrowLeft, Check, Copy, ExternalLink, Loader2, RefreshCw, Save, Trash2 } from "lucide-react"
import { toast } from "sonner"

import { api, shortDate, timeAgo, when } from "@/components/app/api"
import type { IntroPageRow, PageStats, ViewLogEntry } from "@/components/app/types"
import IntroPageView from "@/components/intro/IntroPageView"
import ThemePicker from "@/components/intro/ThemePicker"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { senderFromSnapshot } from "@/lib/intro/sender"
import { INTRO_STATUSES, INTRO_TONES, fillMessage, researchDepth, type IntroContent, type IntroStatus, type IntroTheme, type IntroTone, type Section } from "@/lib/intro/types"
import { parseUA } from "@/lib/intro/ua"

type Detail = { page: IntroPageRow; stats: PageStats; views: ViewLogEntry[] }

const SECTION_LABELS: { id: Section; label: string }[] = [
  { id: "hero", label: "Headline" },
  { id: "fit", label: "Why I fit" },
  { id: "commonGround", label: "Overlap" },
  { id: "proofPoints", label: "Proof" },
  { id: "about", label: "About" },
  { id: "cta", label: "Call to action" },
  { id: "message", label: "Outreach message" },
]

export default function PageEditor() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const [d, setD] = useState<Detail | null>(null)
  const [error, setError] = useState("")
  const [content, setContent] = useState<IntroContent | null>(null)
  const [subject, setSubject] = useState("")
  const [body, setBody] = useState("")
  const [slug, setSlug] = useState("")
  const [saving, setSaving] = useState(false)
  const [regen, setRegen] = useState<{ section: Section; feedback: string; busy: boolean }>({ section: "hero", feedback: "", busy: false })
  const [copied, setCopied] = useState("")

  const load = useCallback(async () => {
    try {
      const data = await api<Detail>(`/api/admin/intros/${id}`)
      setD(data)
      setContent(data.page.content)
      setSubject(data.page.message_subject)
      setBody(data.page.message_body)
      setSlug(data.page.slug)
    } catch (e) {
      setError((e as Error).message)
    }
  }, [id])
  useEffect(() => {
    void load()
  }, [load])

  const pageUrl = d ? `${typeof window === "undefined" ? "" : window.location.origin}/i/${d.page.slug}` : ""
  const dirty = useMemo(() => {
    if (!d || !content) return false
    return JSON.stringify(content) !== JSON.stringify(d.page.content) || subject !== d.page.message_subject || body !== d.page.message_body
  }, [d, content, subject, body])

  async function patch(fields: Record<string, unknown>, okMessage?: string) {
    setSaving(true)
    try {
      const { page } = await api<{ page: IntroPageRow }>(`/api/admin/intros/${id}`, { method: "PATCH", json: fields })
      setD((prev) => (prev ? { ...prev, page } : prev))
      if ("content" in fields) setContent(page.content)
      if ("slug" in fields) setSlug(page.slug)
      if (okMessage) toast.success(okMessage)
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setSaving(false)
    }
  }

  async function rewrite() {
    setRegen((r) => ({ ...r, busy: true }))
    try {
      const res = await api<{ page: IntroPageRow; dropped: unknown[] }>(`/api/admin/intros/${id}/regenerate`, { method: "POST", json: { section: regen.section, feedback: regen.feedback || null } })
      setD((prev) => (prev ? { ...prev, page: res.page } : prev))
      setContent(res.page.content)
      setSubject(res.page.message_subject)
      setBody(res.page.message_body)
      toast.success(res.dropped.length ? `Rewritten. ${res.dropped.length} item(s) failed the evidence check and were left out.` : "Rewritten")
      setRegen((r) => ({ ...r, feedback: "" }))
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setRegen((r) => ({ ...r, busy: false }))
    }
  }

  async function remove() {
    if (!d || !window.confirm(`Delete the page for ${d.page.recipient_name}? The link stops working.`)) return
    await api(`/api/admin/intros/${id}`, { method: "DELETE" })
    toast.success("Deleted")
    router.push("/admin")
  }

  async function copy(text: string, what: string) {
    await navigator.clipboard.writeText(text)
    setCopied(what)
    setTimeout(() => setCopied(""), 1500)
  }

  if (error) return <p className="text-sm text-destructive">{error}</p>
  if (!d || !content) return <Loader2 className="mx-auto mt-20 size-6 animate-spin text-muted-foreground" />

  const { page, stats, views } = d
  const sender = senderFromSnapshot(page.profile_snapshot)
  const message = fillMessage(body, pageUrl)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link href="/admin" className="mb-2 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-3.5" /> Pages
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">{page.recipient_name}</h1>
          <p className="text-sm text-muted-foreground">
            {[page.recipient_role, page.recipient_company].filter(Boolean).join(" · ") || "No company given"} · made {shortDate(page.created_at)} · {page.model}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Status"
            className="h-9 rounded-md border bg-background px-3 text-sm"
            value={page.status}
            onChange={(e) => patch({ status: e.target.value as IntroStatus }, "Status saved")}
          >
            {INTRO_STATUSES.map((s) => (
              <option key={s.id} value={s.id}>{s.label}</option>
            ))}
          </select>
          <Button variant="outline" onClick={() => copy(pageUrl, "link")}>
            {copied === "link" ? <Check className="size-4" /> : <Copy className="size-4" />} Copy link
          </Button>
          <Button variant="outline" asChild>
            <a href={pageUrl} target="_blank" rel="noreferrer"><ExternalLink className="size-4" /> Open</a>
          </Button>
          <Button variant="ghost" onClick={remove} aria-label="Delete page"><Trash2 className="size-4" /></Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Metric label="Opened" value={stats.firstViewedAt ? timeAgo(stats.firstViewedAt) : "Not yet"} />
        <Metric label="Views" value={String(stats.views)} hint={`${stats.sessions} visit${stats.sessions === 1 ? "" : "s"}`} />
        <Metric label="Read to" value={stats.maxScroll ? `${stats.maxScroll}%` : "—"} />
        <Metric label="Button clicks" value={String(stats.ctaClicks)} hint={`${stats.profileClicks} profile · ${stats.sourceClicks} source`} />
        <Metric label="Not counted" value={String(stats.adminPreviews + stats.botHits)} hint={`${stats.adminPreviews} yours · ${stats.botHits} bots`} />
      </div>

      <Tabs defaultValue="page">
        <TabsList>
          <TabsTrigger value="page">Page</TabsTrigger>
          <TabsTrigger value="message">Message</TabsTrigger>
          <TabsTrigger value="evidence">Evidence{page.dropped.length ? ` (${page.dropped.length} dropped)` : ""}</TabsTrigger>
          <TabsTrigger value="activity">Activity</TabsTrigger>
          <TabsTrigger value="settings">Look and address</TabsTrigger>
        </TabsList>

        <TabsContent value="page" className="space-y-4">
          <Card>
            <CardContent className="flex flex-wrap items-end gap-3 p-4">
              <div className="space-y-1.5">
                <Label>Rewrite a section</Label>
                <select className="h-9 rounded-md border bg-background px-3 text-sm" value={regen.section} onChange={(e) => setRegen((r) => ({ ...r, section: e.target.value as Section }))}>
                  {SECTION_LABELS.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
                </select>
              </div>
              <div className="min-w-60 flex-1 space-y-1.5">
                <Label>What to change (optional)</Label>
                <Input value={regen.feedback} onChange={(e) => setRegen((r) => ({ ...r, feedback: e.target.value }))} placeholder="Shorter, and lead with the data platform work" maxLength={2000} />
              </div>
              <Button variant="outline" onClick={rewrite} disabled={regen.busy || dirty} title={dirty ? "Save or discard your edits first" : undefined}>
                {regen.busy ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" />} Rewrite
              </Button>
              <div className="ml-auto flex gap-2">
                {dirty && <Button variant="ghost" onClick={() => { setContent(page.content); setSubject(page.message_subject); setBody(page.message_body) }}>Discard</Button>}
                <Button onClick={() => patch({ content, message_subject: subject, message_body: body }, "Saved")} disabled={!dirty || saving}>
                  {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save
                </Button>
              </div>
            </CardContent>
          </Card>
          <p className="text-xs text-muted-foreground">Click any text on the page to edit it. Your edits are not evidence-checked: you are the source.</p>
          <div className="overflow-hidden rounded-xl border">
            <IntroPageView
              content={content}
              sender={sender}
              writtenAt={page.created_at}
              recipientName={page.recipient_name}
              recipientCompany={page.recipient_company}
              recipientRole={page.recipient_role}
              theme={page.theme}
              previewMode
              editable
              onContentChange={setContent}
            />
          </div>
        </TabsContent>

        <TabsContent value="message">
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader><CardTitle className="text-base">Edit</CardTitle></CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-1.5">
                  <Label>Subject</Label>
                  <Input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={200} />
                </div>
                <div className="space-y-1.5">
                  <Label>Body</Label>
                  <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={12} maxLength={5000} />
                  <p className="text-xs text-muted-foreground">{"{{INTRO_URL}}"} becomes the page link when you copy.</p>
                </div>
                <Button onClick={() => patch({ message_subject: subject, message_body: body }, "Saved")} disabled={!dirty || saving}>Save</Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base">Ready to send</CardTitle>
                <Button size="sm" variant="outline" onClick={() => copy(`${subject}\n\n${message}`, "message")}>
                  {copied === "message" ? <Check className="size-4" /> : <Copy className="size-4" />} Copy
                </Button>
              </CardHeader>
              <CardContent>
                {subject && <p className="mb-3 font-medium">{subject}</p>}
                <pre className="whitespace-pre-wrap font-sans text-sm leading-relaxed">{message}</pre>
                <p className="mt-4 text-xs text-muted-foreground">Mark the page as Sent once it is out; the first real visit then moves it to Opened.</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="evidence" className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="text-base">Left out by the evidence check</CardTitle></CardHeader>
            <CardContent>
              {page.dropped.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nothing. Every claim quoted your profile and every source was one the research actually read.</p>
              ) : (
                <ul className="space-y-3">
                  {page.dropped.map((x, i) => (
                    <li key={i} className="rounded-lg border p-3 text-sm">
                      <div className="font-medium">{x.reason}</div>
                      <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap text-xs text-muted-foreground">{JSON.stringify(x.item, null, 2)}</pre>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle className="text-base">Research ({page.research.length} steps, {researchDepth(page.research.length)})</CardTitle></CardHeader>
            <CardContent>
              {page.research.length === 0 ? (
                <p className="text-sm text-muted-foreground">No web research for this page.</p>
              ) : (
                <ol className="space-y-2 text-sm">
                  {page.research.map((r, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="w-14 shrink-0 text-xs uppercase text-muted-foreground">{r.type}</span>
                      <span className="min-w-0 break-words">
                        {r.query ?? r.url}
                        {r.error && <span className="text-destructive"> · {r.error}</span>}
                        {r.resultUrls && r.resultUrls.length > 0 && <span className="text-muted-foreground"> · {r.resultUrls.length} results</span>}
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="activity">
          <Card>
            <CardContent className="p-0">
              {views.length === 0 ? (
                <p className="p-5 text-sm text-muted-foreground">No visits yet.</p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <tr><th className="px-5 py-2 font-medium">When</th><th className="px-3 py-2 font-medium">Client</th><th className="px-3 py-2 font-medium">From</th><th className="px-5 py-2 font-medium">Counted</th></tr>
                  </thead>
                  <tbody className="divide-y">
                    {views.map((v) => (
                      <tr key={v.id}>
                        <td className="px-5 py-2">{when(v.viewed_at)}</td>
                        <td className="px-3 py-2">{parseUA(v.user_agent).label}</td>
                        <td className="px-3 py-2 text-muted-foreground">{v.referer ? safeHost(v.referer) : "Direct"}</td>
                        <td className="px-5 py-2">{v.is_admin ? "No, your preview" : v.is_bot ? "No, a bot" : "Yes"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="settings">
          <Card>
            <CardContent className="space-y-6 p-5">
              <div className="space-y-2">
                <Label>Theme</Label>
                <ThemePicker value={page.theme} onChange={(t: IntroTheme) => patch({ theme: t }, "Theme saved")} recipientName={page.recipient_name.split(" ")[0]} />
              </div>
              <div className="space-y-2">
                <Label>Tone for rewrites</Label>
                <div className="flex flex-wrap gap-2">
                  {INTRO_TONES.map((t) => (
                    <Button key={t.id} size="sm" variant={page.tone === t.id ? "default" : "outline"} onClick={() => patch({ tone: t.id as IntroTone }, "Tone saved")}>{t.label}</Button>
                  ))}
                </div>
              </div>
              <div className="space-y-2">
                <Label>Page address</Label>
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  /i/<Input value={slug} onChange={(e) => setSlug(e.target.value)} className="max-w-60" maxLength={80} />
                  <Button size="sm" variant="outline" disabled={slug === page.slug || !slug} onClick={() => patch({ slug }, "Address saved")}>Save address</Button>
                </div>
                <p className="text-xs text-muted-foreground">Changing it breaks the old link.</p>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}

function Metric({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-xs text-muted-foreground">{label}</div>
        <div className="mt-1 text-lg font-semibold tabular-nums">{value}</div>
        {hint && <div className="text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  )
}

function safeHost(url: string): string {
  try {
    return new URL(url).host
  } catch {
    return url.slice(0, 40)
  }
}

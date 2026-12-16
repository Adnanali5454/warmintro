"use client"
import { useEffect, useRef, useState } from "react"
import { Bookmark, CheckCircle2, CircleDashed, Loader2, Save } from "lucide-react"
import { toast } from "sonner"

import { api } from "@/components/app/api"
import { PageHeader } from "@/components/app/page-header"
import type { Profile, SetupStatus } from "@/components/app/types"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { bookmarkletSource } from "@/lib/intro/capture"
import { INTRO_THEMES, INTRO_TONES } from "@/lib/intro/types"

export default function Settings() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [status, setStatus] = useState<SetupStatus | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const bookmarklet = useRef<HTMLAnchorElement>(null)

  useEffect(() => {
    api<{ profile: Profile; status: SetupStatus }>("/api/admin/profile")
      .then((d) => {
        setProfile(d.profile)
        setStatus(d.status)
      })
      .catch((e) => setError(e.message))
  }, [])

  // React refuses javascript: URLs in JSX, so the bookmarklet link is set directly on the element.
  useEffect(() => {
    bookmarklet.current?.setAttribute("href", bookmarkletSource(window.location.origin))
  }, [profile])

  if (error) return <p className="text-sm text-destructive">{error}</p>
  if (!profile || !status) return <Loader2 className="mx-auto mt-20 size-6 animate-spin text-muted-foreground" />

  const set = <K extends keyof Profile>(k: K, v: Profile[K]) => setProfile((p) => (p ? { ...p, [k]: v } : p))

  async function save(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const d = await api<{ profile: Profile; status: SetupStatus }>("/api/admin/profile", { method: "PUT", json: profile })
      setProfile(d.profile)
      setStatus(d.status)
      toast.success("Profile saved")
    } catch (err) {
      toast.error((err as Error).message)
    } finally {
      setSaving(false)
    }
  }

  const ai = status.ai
  const checks = [
    {
      ok: Boolean(ai.provider),
      label: ai.provider ? `AI: ${ai.provider}, ${ai.model}` : "AI provider",
      hint: ai.provider
        ? ai.research === "off"
          ? "Web research is off (AI_RESEARCH=off): pages use only the brief, your notes and your profile."
          : `Web research is on (${ai.research === "current" ? "search and fetch with dynamic filtering" : "basic search and fetch"}).`
        : "Set ANTHROPIC_API_KEY (or OPENAI_API_KEY). Without one you get a starter page to fill in by hand.",
    },
    { ok: Boolean(profile.resume.trim()), label: "Profile text", hint: "Every claim on a page must quote it." },
    {
      ok: status.mail && Boolean(profile.notify_email || status.adminEmail),
      label: "First-open email",
      hint: !status.mail ? "Set SMTP_HOST to send the email (it is only logged until then)." : profile.notify_email || status.adminEmail ? "One email the first time each recipient opens their page." : "Add an alert email below or set ADMIN_EMAIL.",
    },
    { ok: status.webhooks > 0, label: "Webhooks (optional)", hint: status.webhooks ? `${status.webhooks} target(s) get intro.created, intro.opened, intro.cta_clicked and intro.generation_failed.` : "Set WARMINTRO_WEBHOOK_URL to push events to Zapier, n8n or a CRM." },
    { ok: status.apiKey, label: "API (optional)", hint: status.apiKey ? "/api/v1 is on with WARMINTRO_API_KEY." : "Set WARMINTRO_API_KEY (24+ characters) to start pages from scripts and agents." },
  ]

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Your profile is the only evidence the writer may use about you." />

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <form onSubmit={save}>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Your profile</CardTitle>
              <CardDescription>Stored in your database and sent only to the AI provider you configure. A copy is kept with each page, so later edits do not change pages already sent.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Name"><Input value={profile.name} onChange={(e) => set("name", e.target.value)} maxLength={120} placeholder="Ada Lovelace" /></Field>
                <Field label="Headline"><Input value={profile.headline} onChange={(e) => set("headline", e.target.value)} maxLength={200} placeholder="Data platform lead" /></Field>
                <Field label="Website"><Input type="url" value={profile.website} onChange={(e) => set("website", e.target.value)} placeholder="https://example.com" /></Field>
                <Field label="LinkedIn URL"><Input type="url" value={profile.linkedin_url} onChange={(e) => set("linkedin_url", e.target.value)} placeholder="https://www.linkedin.com/in/your-name" /></Field>
              </div>
              <Field label="Profile text" hint={`Your resume, bio, case studies and numbers, as plain text. ${profile.resume.length.toLocaleString()} / 40,000 characters.`}>
                <Textarea value={profile.resume} onChange={(e) => set("resume", e.target.value)} rows={16} maxLength={40000} className="font-mono text-xs" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Button text"><Input value={profile.cta_text} onChange={(e) => set("cta_text", e.target.value)} maxLength={80} /></Field>
                <Field label="Button link" hint="A booking page or your contact page (http or https)."><Input value={profile.cta_url} onChange={(e) => set("cta_url", e.target.value)} placeholder="https://cal.example.com/you/30min" /></Field>
                <Field label="Default theme">
                  <select className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={profile.default_theme} onChange={(e) => set("default_theme", e.target.value as Profile["default_theme"])}>
                    {INTRO_THEMES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                </Field>
                <Field label="Default tone">
                  <select className="h-9 w-full rounded-md border bg-background px-3 text-sm" value={profile.default_tone} onChange={(e) => set("default_tone", e.target.value as Profile["default_tone"])}>
                    {INTRO_TONES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                </Field>
                <Field label="Alert email" hint="Where first-open alerts go. Falls back to ADMIN_EMAIL."><Input type="email" value={profile.notify_email} onChange={(e) => set("notify_email", e.target.value)} placeholder="you@example.com" /></Field>
              </div>
              <div className="flex justify-end">
                <Button type="submit" disabled={saving}>{saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Save profile</Button>
              </div>
            </CardContent>
          </Card>
        </form>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle className="text-base">Setup</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {checks.map((c) => (
                <div key={c.label} className="flex gap-3">
                  {c.ok ? <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" /> : <CircleDashed className="mt-0.5 size-4 shrink-0 text-muted-foreground" />}
                  <div>
                    <div className="text-sm font-medium">{c.label}</div>
                    <div className="text-xs text-muted-foreground">{c.hint}</div>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Capture from any page</CardTitle>
              <CardDescription>Drag this to your bookmarks bar. On a job post or a profile, select the useful text (or nothing, for the whole page) and click it.</CardDescription>
            </CardHeader>
            <CardContent>
              <a ref={bookmarklet} href="#" onClick={(e) => e.preventDefault()} className="inline-flex items-center gap-2 rounded-md border bg-background px-3 py-2 text-sm font-medium shadow-sm">
                <Bookmark className="size-4" /> Make an intro
              </a>
              <p className="mt-3 text-xs text-muted-foreground">The text travels in the link fragment to your own admin page and is never sent anywhere else.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

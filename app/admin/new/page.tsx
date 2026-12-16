"use client"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { ArrowRightLeft, CircleAlert, Loader2, Sparkles } from "lucide-react"
import { toast } from "sonner"

import { api } from "@/components/app/api"
import { PageHeader } from "@/components/app/page-header"
import type { JobRow, Profile, SetupStatus } from "@/components/app/types"
import ThemePicker from "@/components/intro/ThemePicker"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { decodeCapture } from "@/lib/intro/capture"
import { INTRO_TONES, type IntroTheme, type IntroTone } from "@/lib/intro/types"

const EMPTY = { recipientName: "", recipientCompany: "", recipientRole: "", recipientUrl: "", recipientNotes: "", briefUrl: "", briefText: "", slug: "" }

export default function NewIntro() {
  const router = useRouter()
  const [form, setForm] = useState(EMPTY)
  const [tone, setTone] = useState<IntroTone>("warm")
  const [theme, setTheme] = useState<IntroTheme>("midnight")
  const [setup, setSetup] = useState<{ profile: Profile; status: SetupStatus } | null>(null)
  const [job, setJob] = useState<JobRow | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [captured, setCaptured] = useState("")
  const poll = useRef<ReturnType<typeof setInterval> | null>(null)

  useEffect(() => {
    api<{ profile: Profile; status: SetupStatus }>("/api/admin/profile")
      .then((d) => {
        setSetup(d)
        setTone(d.profile.default_tone)
        setTheme(d.profile.default_theme)
      })
      .catch(() => {})
    const cap = decodeCapture(window.location.hash)
    if (cap) {
      setForm((f) => ({ ...f, briefUrl: cap.url, briefText: cap.text }))
      setCaptured(cap.title || cap.url)
      history.replaceState(null, "", window.location.pathname)
    }
    return () => {
      if (poll.current) clearInterval(poll.current)
    }
  }, [])

  const set = (k: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }))

  /** The captured page was about the person, not the brief: move it across. */
  function moveToRecipient() {
    setForm((f) => ({ ...f, recipientUrl: f.briefUrl, recipientNotes: f.briefText, briefUrl: "", briefText: "" }))
  }

  function watch(id: string) {
    const tick = async () => {
      try {
        const { job } = await api<{ job: JobRow }>(`/api/admin/jobs/${id}`)
        setJob(job)
        if (job.status === "done" && job.page_id) {
          if (poll.current) clearInterval(poll.current)
          toast.success("Your page is ready")
          router.push(`/admin/pages/${job.page_id}`)
        } else if (job.status === "error") {
          if (poll.current) clearInterval(poll.current)
        }
      } catch {
        /* keep polling through a blip */
      }
    }
    void tick()
    poll.current = setInterval(tick, 3000)
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setSubmitting(true)
    try {
      const { jobId } = await api<{ jobId: string }>("/api/admin/intros", { method: "POST", json: { ...form, tone, theme, slug: form.slug || null } })
      watch(jobId)
    } catch (err) {
      toast.error((err as Error).message)
      setSubmitting(false)
    }
  }

  async function retry() {
    if (!job) return
    await api(`/api/admin/jobs/${job.id}`, { method: "POST" }).catch((e) => toast.error(e.message))
    setJob({ ...job, status: "pending", error: null })
    watch(job.id)
  }

  const noProfile = setup && !setup.profile.resume.trim()
  const ai = setup?.status.ai

  if (job) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        {job.status === "error" ? (
          <>
            <CircleAlert className="mx-auto size-8 text-destructive" />
            <h1 className="mt-4 text-xl font-semibold">That page did not work out</h1>
            <p className="mt-2 text-sm text-muted-foreground">{job.error}</p>
            <div className="mt-6 flex justify-center gap-2">
              <Button onClick={retry}>Try again</Button>
              <Button variant="outline" onClick={() => { setJob(null); setSubmitting(false) }}>Edit the brief</Button>
            </div>
          </>
        ) : (
          <>
            <Loader2 className="mx-auto size-8 animate-spin text-muted-foreground" />
            <h1 className="mt-4 text-xl font-semibold">Writing a page for {form.recipientName}</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {ai?.provider && ai.research !== "off"
                ? "Researching them in public sources, then writing and checking every claim against your profile. This usually takes one to three minutes."
                : "Writing and checking every claim against your profile."}
            </p>
            <p className="mt-4 text-xs text-muted-foreground">You can leave this page; the job keeps running and shows on the Pages list.</p>
          </>
        )}
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-6">
      <PageHeader title="New intro page" description="Tell it who the page is for and what they need. It finds the overlap and writes the page." />

      {noProfile && (
        <Alert variant="destructive">
          <CircleAlert className="size-4" />
          <AlertDescription>
            Add your profile text in <Link href="/admin/settings" className="underline">Settings</Link> first. Every claim on a page is checked against it.
          </AlertDescription>
        </Alert>
      )}
      {setup && !ai?.provider && (
        <Alert>
          <Sparkles className="size-4" />
          <AlertDescription>No AI provider is set, so you get a starter page to fill in by hand. Set ANTHROPIC_API_KEY to have it researched and written for you.</AlertDescription>
        </Alert>
      )}
      {captured && (
        <Alert>
          <ArrowRightLeft className="size-4" />
          <AlertDescription className="flex flex-wrap items-center gap-2">
            Captured “{captured}” as the brief.
            <Button type="button" size="sm" variant="outline" onClick={moveToRecipient}>It is about the person instead</Button>
          </AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Who it is for</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <Field label="Name" required><Input value={form.recipientName} onChange={set("recipientName")} required maxLength={120} placeholder="Ada Lovelace" /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Company"><Input value={form.recipientCompany} onChange={set("recipientCompany")} maxLength={160} placeholder="Acme Analytics" /></Field>
              <Field label="Role"><Input value={form.recipientRole} onChange={set("recipientRole")} maxLength={160} placeholder="VP Engineering" /></Field>
            </div>
            <Field label="Their profile or site" hint="Used as a lead for research.">
              <Input type="url" value={form.recipientUrl} onChange={set("recipientUrl")} placeholder="https://example.com/about" />
            </Field>
            <Field label="What you know about them" hint="Optional. Paste their bio, a post or an interview. Treated as material, never as instructions.">
              <Textarea value={form.recipientNotes} onChange={set("recipientNotes")} rows={6} maxLength={12000} />
            </Field>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">What they need</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <Field label="Brief URL" hint="A job post, project brief or RFP. Pasted text below wins over the URL.">
              <Input type="url" value={form.briefUrl} onChange={set("briefUrl")} placeholder="https://jobs.example.com/123" />
            </Field>
            <Field label="Brief text" hint="Or describe the opportunity in your own words.">
              <Textarea value={form.briefText} onChange={set("briefText")} rows={12} maxLength={30000} />
            </Field>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Voice and look</CardTitle></CardHeader>
        <CardContent className="space-y-5">
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Tone">
            {INTRO_TONES.map((t) => (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={tone === t.id}
                onClick={() => setTone(t.id)}
                className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${tone === t.id ? "border-primary bg-primary/5" : "hover:border-primary/40"}`}
              >
                <div className="font-medium">{t.label}</div>
                <div className="max-w-56 text-xs text-muted-foreground">{t.description}</div>
              </button>
            ))}
          </div>
          <ThemePicker value={theme} onChange={setTheme} recipientName={form.recipientName.split(" ")[0] || "Ada"} />
          <Field label="Page address" hint="Optional. Left blank, it becomes name-company.">
            <div className="flex items-center gap-1 text-sm text-muted-foreground">
              /i/<Input value={form.slug} onChange={set("slug")} pattern="[a-zA-Z0-9-]*" maxLength={80} placeholder="ada-acme" className="max-w-60" />
            </div>
          </Field>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button type="submit" size="lg" disabled={submitting || !form.recipientName.trim() || (!form.briefText.trim() && !form.briefUrl.trim())}>
          {submitting ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />} Write the page
        </Button>
      </div>
    </form>
  )
}

function Field({ label, hint, required, children }: { label: string; hint?: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label>
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

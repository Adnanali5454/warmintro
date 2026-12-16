"use client"
import Link from "next/link"
import { useCallback, useEffect, useState } from "react"
import { CircleAlert, Eye, Loader2, MailOpen, MessageSquareReply, Plus, RotateCw, Search } from "lucide-react"
import { toast } from "sonner"

import { api, shortDate, timeAgo } from "@/components/app/api"
import { PageHeader } from "@/components/app/page-header"
import { StatusBadge } from "@/components/app/status-badge"
import type { IntroListItem, JobRow } from "@/components/app/types"
import { Button } from "@/components/ui/button"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { INTRO_STATUSES } from "@/lib/intro/types"

type ListResponse = {
  items: IntroListItem[]
  total: number
  totals: { pages: number; opened: number; replied: number; views: number }
  jobs: JobRow[]
}

function Stat({ icon: Icon, label, value, hint }: { icon: typeof Eye; label: string; value: number | string; hint?: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Icon className="size-4" /> {label}
        </div>
        <div className="mt-2 text-2xl font-semibold tabular-nums tracking-tight">{value}</div>
        {hint && <div className="mt-1 text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  )
}

export default function Overview() {
  const [data, setData] = useState<ListResponse | null>(null)
  const [error, setError] = useState("")
  const [q, setQ] = useState("")
  const [status, setStatus] = useState("")

  const load = useCallback(() => {
    const params = new URLSearchParams()
    if (q.trim()) params.set("q", q.trim())
    if (status) params.set("status", status)
    return api<ListResponse>(`/api/admin/intros?${params}`)
      .then((d) => {
        setData(d)
        setError("")
      })
      .catch((e) => setError(e.message))
  }, [q, status])

  useEffect(() => {
    const t = setTimeout(load, 250)
    return () => clearTimeout(t)
  }, [load])

  // While a page is being written, check every few seconds.
  const busy = data?.jobs.some((j) => j.status === "pending" || j.status === "running")
  useEffect(() => {
    if (!busy) return
    const t = setInterval(load, 4000)
    return () => clearInterval(t)
  }, [busy, load])

  async function retry(id: string) {
    try {
      await api(`/api/admin/jobs/${id}`, { method: "POST" })
      toast.success("Started again")
      load()
    } catch (e) {
      toast.error((e as Error).message)
    }
  }

  if (error && !data) return <p className="text-sm text-destructive">{error}</p>
  if (!data) return <div className="grid gap-4 md:grid-cols-4">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-28" />)}</div>

  const { totals } = data
  const openRate = totals.pages ? Math.round((totals.opened / totals.pages) * 100) : 0

  return (
    <div className="space-y-6">
      <PageHeader
        title="Intro pages"
        description="One page per person, written from your profile and what is public about them."
        actions={
          <Button asChild>
            <Link href="/admin/new">
              <Plus className="size-4" /> New page
            </Link>
          </Button>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat icon={Plus} label="Pages" value={totals.pages} />
        <Stat icon={MailOpen} label="Opened" value={totals.opened} hint={totals.pages ? `${openRate}% of pages` : undefined} />
        <Stat icon={MessageSquareReply} label="Replied or meeting" value={totals.replied} hint="Set the status on a page" />
        <Stat icon={Eye} label="Views by recipients" value={totals.views} hint="Your previews and bots are left out" />
      </div>

      {data.jobs.length > 0 && (
        <Card>
          <CardContent className="divide-y p-0">
            {data.jobs.map((j) => (
              <div key={j.id} className="flex flex-wrap items-center gap-3 px-5 py-3 text-sm">
                {j.status === "error" ? <CircleAlert className="size-4 text-destructive" /> : <Loader2 className="size-4 animate-spin text-muted-foreground" />}
                <span className="font-medium">{j.recipient_name}</span>
                <StatusBadge status={j.status} />
                <span className="min-w-0 flex-1 truncate text-muted-foreground">
                  {j.status === "error" ? j.error : j.status === "running" ? `Researching and writing, started ${timeAgo(j.started_at)}` : "Waiting to start"}
                </span>
                {j.status === "error" && (
                  <Button size="sm" variant="outline" onClick={() => retry(j.id)}>
                    <RotateCw className="size-3.5" /> Retry
                  </Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-60 flex-1">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name, company or role" className="pl-9" aria-label="Search pages" />
        </div>
        <div className="flex flex-wrap gap-1">
          {[{ id: "", label: "All" }, ...INTRO_STATUSES].map((s) => (
            <Button key={s.id} size="sm" variant={status === s.id ? "default" : "ghost"} onClick={() => setStatus(s.id)}>
              {s.label}
            </Button>
          ))}
        </div>
      </div>

      {data.items.length === 0 ? (
        <Card>
          <CardContent className="py-14 text-center">
            <p className="font-medium">{q || status ? "No pages match." : "No pages yet."}</p>
            {!q && !status && (
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                Add your profile in Settings, then make your first page. It takes about a minute with research on.
              </p>
            )}
          </CardContent>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-left text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-5 py-3 font-medium">Recipient</th>
                  <th className="px-3 py-3 font-medium">Status</th>
                  <th className="px-3 py-3 text-right font-medium">Views</th>
                  <th className="px-3 py-3 text-right font-medium">Read</th>
                  <th className="px-3 py-3 text-right font-medium">Clicks</th>
                  <th className="px-3 py-3 font-medium">Last opened</th>
                  <th className="px-5 py-3 font-medium">Made</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.items.map((p) => (
                  <tr key={p.id} className="hover:bg-muted/30">
                    <td className="px-5 py-3">
                      <Link href={`/admin/pages/${p.id}`} className="font-medium hover:underline">
                        {p.recipient_name}
                      </Link>
                      <div className="text-xs text-muted-foreground">{[p.recipient_role, p.recipient_company].filter(Boolean).join(" · ") || "—"}</div>
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-3 py-3 text-right tabular-nums">{p.views}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{p.max_scroll ? `${p.max_scroll}%` : "—"}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{p.cta_clicks}</td>
                    <td className="px-3 py-3 text-muted-foreground">{p.last_viewed_at ? timeAgo(p.last_viewed_at) : "Not yet"}</td>
                    <td className="px-5 py-3 text-muted-foreground">{shortDate(p.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.total > data.items.length && <p className="border-t px-5 py-3 text-xs text-muted-foreground">Showing {data.items.length} of {data.total}. Search to narrow down.</p>}
        </Card>
      )}
    </div>
  )
}

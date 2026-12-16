"use client"

import { useEffect, useRef } from "react"

type EventType = "scroll_depth" | "cta_click" | "profile_click" | "source_click"

/**
 * Engagement beacon for the public page.
 *
 *   - Reports one view on load (POST /api/i/[slug]/view). The server decides whether it counts:
 *     admin previews and link-preview bots are stored but never count as opens.
 *   - Reports scroll depth at 25, 50, 75, 90 and 100 percent, each once.
 *   - Reports clicks on links marked data-track="cta" | "profile" | "source".
 *   - A per-tab session id lets the admin tell repeat views apart from new visitors.
 *
 * A ref guards against React Strict Mode mounting twice in development.
 */
export default function ViewBeacon({ slug }: { slug: string }) {
  const fired = useRef(false)
  useEffect(() => {
    if (fired.current) return
    fired.current = true
    const base = `/api/i/${encodeURIComponent(slug)}`

    let sessionId = ""
    try {
      sessionId = sessionStorage.getItem("warmintro_session") || ""
      if (!sessionId) {
        sessionId = (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2) + Date.now().toString(36)).replace(/[^A-Za-z0-9_-]/g, "")
        sessionStorage.setItem("warmintro_session", sessionId)
      }
    } catch {
      /* private mode: carry on without a session id */
    }

    void fetch(`${base}/view`, {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ sessionId, referrer: document.referrer || null }),
    }).catch(() => {})

    const sendEvent = (type: EventType, value: Record<string, unknown>) => {
      const body = JSON.stringify({ sessionId, type, value })
      try {
        if (navigator.sendBeacon?.(`${base}/event`, new Blob([body], { type: "application/json" }))) return
      } catch {
        /* fall through to fetch */
      }
      void fetch(`${base}/event`, { method: "POST", keepalive: true, headers: { "Content-Type": "application/json" }, body }).catch(() => {})
    }

    const thresholds = [25, 50, 75, 90, 100]
    const hit = new Set<number>()
    let raf: number | null = null
    const onScroll = () => {
      if (raf != null) return
      raf = requestAnimationFrame(() => {
        raf = null
        const doc = document.documentElement
        if (doc.scrollHeight <= 0) return
        const pct = Math.round(((doc.scrollTop + doc.clientHeight) / doc.scrollHeight) * 100)
        for (const t of thresholds) {
          if (pct >= t && !hit.has(t)) {
            hit.add(t)
            sendEvent("scroll_depth", { percent: t })
          }
        }
      })
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    onScroll()

    const onClick = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLAnchorElement>("a[data-track]")
      if (!el) return
      const kind = el.dataset.track
      const type: EventType | null = kind === "cta" ? "cta_click" : kind === "profile" ? "profile_click" : kind === "source" ? "source_click" : null
      if (type) sendEvent(type, { href: el.getAttribute("href") || "" })
    }
    document.addEventListener("click", onClick, true)

    return () => {
      if (raf != null) cancelAnimationFrame(raf)
      window.removeEventListener("scroll", onScroll)
      document.removeEventListener("click", onClick, true)
    }
  }, [slug])

  return null
}

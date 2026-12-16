"use client"

import { useEffect, useRef, useState } from "react"

/**
 * If the metric string contains a number, animate it from 0 to that
 * number once it scrolls into view. Otherwise just render the string
 * unchanged. With reduced motion set, it always renders the string unchanged. Numeric prefix/suffix (e.g., "$2M lift", "+18 NPS") are
 * preserved verbatim.
 */
export default function MetricCounter({ value, className }: { value: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [shown, setShown] = useState(value)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    // Reduced motion: show the figure as written, no count-up.
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return

    const match = value.match(/(-?\d+(?:[.,]\d+)?)/)
    if (!match) return
    const numeric = parseFloat(match[1].replace(/,/g, ""))
    if (!Number.isFinite(numeric)) return
    const before = value.slice(0, match.index ?? 0)
    const after = value.slice((match.index ?? 0) + match[1].length)

    let started = false
    const observer = new IntersectionObserver(
      (entries) => {
        if (started || !entries[0]?.isIntersecting) return
        started = true
        const start = performance.now()
        const duration = 1200
        const tick = (now: number) => {
          const t = Math.min(1, (now - start) / duration)
          const eased = 1 - Math.pow(1 - t, 3)
          const current = numeric * eased
          const formatted = Number.isInteger(numeric)
            ? Math.round(current).toLocaleString()
            : current.toFixed(1)
          setShown(`${before}${formatted}${after}`)
          if (t < 1) requestAnimationFrame(tick)
        }
        requestAnimationFrame(tick)
        observer.disconnect()
      },
      { threshold: 0.4 },
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [value])

  return (
    <span ref={ref} className={className}>
      {shown}
    </span>
  )
}

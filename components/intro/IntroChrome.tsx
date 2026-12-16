"use client"

import { useEffect, useRef } from "react"

/**
 * Client-only chrome for the intro page: a thin reading-progress line along the top and the
 * highlight on the section dots at the side. Nothing here moves on its own; both follow the scroll.
 */
export default function IntroChrome() {
  const progressRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const progress = progressRef.current
    if (!progress) return

    const railLinks = Array.from(document.querySelectorAll<HTMLElement>(".intro-rail a[data-section]"))
    const sections = railLinks
      .map((a) => {
        const id = a.dataset.section
        return id ? document.getElementById(id) : null
      })
      .filter((el): el is HTMLElement => !!el)

    const onScroll = () => {
      const doc = document.documentElement
      const total = doc.scrollHeight - doc.clientHeight
      const ratio = total > 0 ? Math.min(1, Math.max(0, doc.scrollTop / total)) : 0
      progress.style.setProperty("--p", String(ratio))

      // Highlight the dot for the section currently nearest the viewport top.
      if (sections.length > 0) {
        const probe = window.innerHeight * 0.35
        let activeIdx = 0
        for (let i = 0; i < sections.length; i++) {
          const r = sections[i].getBoundingClientRect()
          if (r.top - probe <= 0) activeIdx = i
        }
        for (let i = 0; i < railLinks.length; i++) {
          railLinks[i].classList.toggle("active", i === activeIdx)
        }
      }
    }

    window.addEventListener("scroll", onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener("scroll", onScroll)
  }, [])

  return <div ref={progressRef} className="intro-progress" aria-hidden />
}

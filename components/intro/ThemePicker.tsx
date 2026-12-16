"use client"

import "./intro.css"

import { INTRO_THEMES, type IntroTheme } from "@/lib/intro/types"

/**
 * Theme picker for the intro generator.
 *
 * Each thumbnail is a stylized mini-rendering of that theme — the actual
 * theme class is applied so colors/typography/borders/CTA are accurate.
 * Click to select. Active theme gets a thin gold ring.
 */
export default function ThemePicker({
  value,
  onChange,
  recipientName = "Jane",
  className = "",
}: {
  value: IntroTheme
  onChange: (next: IntroTheme) => void
  recipientName?: string
  className?: string
}) {
  return (
    <div className={`grid grid-cols-1 sm:grid-cols-3 gap-3 ${className}`}>
      {INTRO_THEMES.map((t) => {
        const active = t.id === value
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange(t.id)}
            aria-pressed={active}
            className={`text-left rounded-xl p-1 transition-shadow ${
              active
                ? "ring-2 ring-amber-400 ring-offset-2 ring-offset-background"
                : "ring-1 ring-border hover:ring-amber-200"
            }`}
          >
            <ThemeThumbnail theme={t.id} recipientName={recipientName} />
            <div className="px-2 pt-2 pb-1">
              <div className="text-sm font-medium">{t.label}</div>
              <div className="text-xs text-muted-foreground leading-tight">{t.description}</div>
            </div>
          </button>
        )
      })}
    </div>
  )
}

function ThemeThumbnail({ theme, recipientName }: { theme: IntroTheme; recipientName: string }) {
  const firstName = recipientName.trim().split(/\s+/)[0] || recipientName || "you"
  return (
    <div className={`intro-page intro-theme-${theme} intro-thumb`} aria-hidden>
      <div className="intro-thumb-frame">
        <div className="intro-thumb-eyebrow">For {firstName}</div>
        <div className="intro-thumb-h1 intro-display">Made for you</div>
        <div className="intro-thumb-sub">A short note tailored to the role</div>
        <div className="intro-thumb-cards">
          <div className="intro-thumb-card" />
          <div className="intro-thumb-card" />
        </div>
      </div>
      <div className="intro-thumb-cta">Button</div>
    </div>
  )
}

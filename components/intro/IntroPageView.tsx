"use client"

import EditableText from "./EditableText"
import IntroChrome from "./IntroChrome"
import MetricCounter from "./MetricCounter"
import "./intro.css"

import type {
  CommonGroundItem,
  FitItem,
  IntroContent,
  IntroTheme,
  ProofPoint,
} from "@/lib/intro/types"

/** Who the page is from. Comes from the profile snapshot stored with the page. */
export interface IntroSender {
  name: string
  headline: string
  website: string
  linkedinUrl: string
  initials: string
}

interface Props {
  content: IntroContent
  sender: IntroSender
  /** When the page was written (ISO string); shown in the header and footer. */
  writtenAt: string
  recipientName: string
  recipientCompany: string | null
  recipientRole: string | null
  /** Visual theme. Defaults to "midnight". */
  theme?: IntroTheme
  /** When true, the global chrome (mesh, spotlight, scroll progress, side
   *  rail, marquee) is suppressed so this can be embedded in the admin
   *  detail page next to an editor without polluting the document body. */
  previewMode?: boolean
  /** When true, every text field becomes click-to-edit, and hover on
   *  array items reveals + delete / + add affordances. Edits flow back
   *  via onContentChange. Only meaningful in preview mode. */
  editable?: boolean
  onContentChange?: (next: IntroContent) => void
}

export default function IntroPageView({
  content,
  sender,
  writtenAt,
  recipientName,
  recipientCompany,
  recipientRole,
  theme = "midnight",
  previewMode = false,
  editable = false,
  onContentChange,
}: Props) {
  const dateLabel = new Date(writtenAt).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" })
  const updateContent = (patch: Partial<IntroContent>) => {
    if (!onContentChange) return
    onContentChange({ ...content, ...patch })
  }
  const updateHero = (patch: Partial<IntroContent["hero"]>) =>
    updateContent({ hero: { ...content.hero, ...patch } })
  const updateCta = (patch: Partial<IntroContent["cta"]>) =>
    updateContent({ cta: { ...content.cta, ...patch } })

  const updateFit = (i: number, next: FitItem) =>
    updateContent({ fit: content.fit.map((it, idx) => (idx === i ? next : it)) })
  const removeFit = (i: number) =>
    updateContent({ fit: content.fit.filter((_, idx) => idx !== i) })
  const addFit = () =>
    updateContent({
      fit: [
        ...content.fit,
        { requirement: "", evidence: "", quote: "" },
      ],
    })

  const updateCommonGround = (i: number, next: CommonGroundItem) =>
    updateContent({
      commonGround: content.commonGround.map((it, idx) => (idx === i ? next : it)),
    })
  const removeCommonGround = (i: number) =>
    updateContent({ commonGround: content.commonGround.filter((_, idx) => idx !== i) })
  const addCommonGround = () =>
    updateContent({ commonGround: [...content.commonGround, { point: "", sourceUrl: "" }] })

  const updateProofPoint = (i: number, next: ProofPoint) =>
    updateContent({
      proofPoints: content.proofPoints.map((it, idx) => (idx === i ? next : it)),
    })
  const removeProofPoint = (i: number) =>
    updateContent({ proofPoints: content.proofPoints.filter((_, idx) => idx !== i) })
  const addProofPoint = () =>
    updateContent({
      proofPoints: [
        ...content.proofPoints,
        {
          title: "",
          description: "",
          metric: "",
          requirement: "",
          quote: "",
        },
      ],
    })

  const { hero, fit, commonGround, proofPoints, about, cta } = content
  const secondary = sender.linkedinUrl
    ? { href: sender.linkedinUrl, label: "View my LinkedIn" }
    : sender.website
      ? { href: sender.website, label: "Visit my website" }
      : null
  const tagline = [recipientCompany, recipientRole].filter(Boolean).join(" · ")

  type RailItem = { id: string; label: string }
  const rail: RailItem[] = []
  rail.push({ id: "intro-hero", label: "Intro" })
  if (fit?.length > 0 || editable) rail.push({ id: "intro-fit", label: "Fit" })
  if (commonGround?.length > 0 || editable) rail.push({ id: "intro-common", label: "Overlap" })
  if (proofPoints?.length > 0 || editable) rail.push({ id: "intro-proof", label: "Proof" })
  if (about || editable) rail.push({ id: "intro-about", label: "About" })
  if ((cta?.text && cta?.href) || editable) rail.push({ id: "intro-cta", label: "Talk" })

  return (
    <div className={`intro-page intro-theme-${theme}${previewMode ? " intro-preview-mode" : ""}`}>
      {!previewMode && <IntroChrome />}

      {/* Side rail with section dots */}
      {!previewMode && (
        <nav className="intro-rail" aria-label="Sections">
          {rail.map((r, i) => (
            <a
              key={r.id}
              href={`#${r.id}`}
              data-section={r.id}
              className={i === 0 ? "active" : ""}
              aria-label={r.label}
              title={r.label}
            />
          ))}
        </nav>
      )}

      {/* ────────────────────────  HERO  ──────────────────────── */}
      <section id="intro-hero" className="intro-content intro-hero">
        <div className="intro-wrap">
          <dl className="intro-meta">
            <dt>To</dt>
            <dd>
              {recipientName}
              {recipientCompany ? ` · ${recipientCompany}` : ""}
              {recipientRole ? ` · ${recipientRole}` : ""}
            </dd>
            <dt>From</dt>
            <dd>
              {sender.name || "Me"}
              {sender.headline ? ` · ${sender.headline}` : ""}
            </dd>
            <dt>Date</dt>
            <dd>{dateLabel}</dd>
          </dl>

          <p className="intro-greeting">
            <EditableText
              as="span"
              value={hero.greeting}
              onChange={(greeting) => updateHero({ greeting })}
              editable={editable}
              multiline
              placeholder="Greeting"
            />
          </p>

          <h1 className="intro-display">
            <EditableText
              as="span"
              value={hero.headline}
              onChange={(headline) => updateHero({ headline })}
              editable={editable}
              placeholder="Headline"
            />
          </h1>

          <p className="intro-sub">
            <EditableText
              as="span"
              value={hero.subheadline}
              onChange={(subheadline) => updateHero({ subheadline })}
              editable={editable}
              multiline
              placeholder="Subheadline"
            />
          </p>

          {tagline && <p className="intro-for">Written for {tagline}</p>}
        </div>
      </section>

      <div className="intro-divider intro-content" />

      {/* ─────────────────────  FIT  ─────────────────────── */}
      {(fit?.length > 0 || editable) && (
        <section id="intro-fit" className="intro-content intro-sec">
          <div className="intro-wrap">
            <div className="intro-head">
              <h2 className="intro-h2">Why I am a fit</h2>
            </div>

            <ul className="intro-list">
              {fit.map((item, i) => (
                <li key={i} className="intro-card intro-fit intro-item">
                  <div className="intro-fit-num">{i + 1}</div>
                  <div className="intro-fit-body">
                    <div className="intro-q">
                      <EditableText
                        as="span"
                        value={item.requirement}
                        onChange={(v) => updateFit(i, { ...item, requirement: v })}
                        editable={editable}
                        multiline
                        placeholder="Requirement"
                      />
                    </div>
                    <div className="intro-muted">
                      <EditableText
                        as="span"
                        value={item.evidence}
                        onChange={(v) => updateFit(i, { ...item, evidence: v })}
                        editable={editable}
                        multiline
                        placeholder="How I meet it"
                      />
                    </div>
                    {editable && (
                      <div className="intro-quote">
                        Evidence quote:&nbsp;
                        <EditableText
                          as="span"
                          value={item.quote}
                          onChange={(v) => updateFit(i, { ...item, quote: v })}
                          editable={editable}
                          multiline
                          placeholder="The line of your profile this rests on"
                        />
                      </div>
                    )}
                  </div>
                  {editable && <RemoveBtn onClick={() => removeFit(i)} />}
                </li>
              ))}
            </ul>

            {editable && <AddBtn label="Add fit point" onClick={addFit} />}
          </div>
        </section>
      )}

      {/* ─────────────────────  COMMON GROUND  ────────────────────── */}
      {(commonGround?.length > 0 || editable) && (
        <section id="intro-common" className="intro-content intro-sec">
          <div className="intro-wrap">
            <div className="intro-head">
              <h2 className="intro-h2">Where we overlap</h2>
            </div>
            <ul className="intro-grid">
              {commonGround.map((item, i) => (
                <li key={i} className="intro-card intro-common intro-item">
                  <div className="intro-idx">{String(i + 1).padStart(2, "0")}</div>
                  <div className="intro-common-text">
                    <EditableText
                      as="span"
                      value={item.point}
                      onChange={(v) => updateCommonGround(i, { ...item, point: v })}
                      editable={editable}
                      multiline
                      placeholder="A point of overlap, one or two sentences"
                    />
                  </div>
                  <div className="intro-src">
                    {editable ? (
                      <EditableText
                        as="span"
                        value={item.sourceUrl}
                        onChange={(v) => updateCommonGround(i, { ...item, sourceUrl: v })}
                        editable={editable}
                        placeholder="Source URL"
                        className="truncate"
                      />
                    ) : item.sourceUrl ? (
                      <a href={item.sourceUrl} target="_blank" rel="noreferrer nofollow" data-track="source">
                        <span>Source</span>
                        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                          <path d="M7 17L17 7M9 7h8v8" />
                        </svg>
                      </a>
                    ) : null}
                  </div>
                  {editable && <RemoveBtn onClick={() => removeCommonGround(i)} />}
                </li>
              ))}
            </ul>
            {editable && <AddBtn label="Add overlap" onClick={addCommonGround} />}
          </div>
        </section>
      )}

      {/* ─────────────────────  PROOF POINTS  ────────────────────── */}
      {(proofPoints?.length > 0 || editable) && (
        <section id="intro-proof" className="intro-content intro-sec">
          <div className="intro-wrap">
            <div className="intro-head">
              <h2 className="intro-h2">Proof</h2>
            </div>

            <div className="intro-grid">
              {proofPoints.map((point, i) => (
                <div key={i} className="intro-card intro-proof intro-item">
                  <div className="intro-answers">
                    <span>Answers</span>
                    <EditableText
                      as="span"
                      value={point.requirement}
                      onChange={(v) => updateProofPoint(i, { ...point, requirement: v })}
                      editable={editable}
                      placeholder="The requirement this answers"
                    />
                  </div>
                  {(point.metric || editable) && (
                    <div className="intro-metric">
                      {editable ? (
                        <EditableText
                          as="span"
                          value={point.metric || ""}
                          onChange={(v) => updateProofPoint(i, { ...point, metric: v })}
                          editable={editable}
                          placeholder="Metric, optional"
                        />
                      ) : (
                        <MetricCounter value={point.metric!} />
                      )}
                    </div>
                  )}
                  <div className="intro-proof-title">
                    <EditableText
                      as="span"
                      value={point.title}
                      onChange={(v) => updateProofPoint(i, { ...point, title: v })}
                      editable={editable}
                      placeholder="Proof point title"
                    />
                  </div>
                  <div className="intro-muted">
                    <EditableText
                      as="span"
                      value={point.description}
                      onChange={(v) => updateProofPoint(i, { ...point, description: v })}
                      editable={editable}
                      multiline
                      placeholder="Proof point description"
                    />
                  </div>
                  {editable && (
                    <div className="intro-quote">
                      Evidence quote:&nbsp;
                      <EditableText
                        as="span"
                        value={point.quote}
                        onChange={(v) => updateProofPoint(i, { ...point, quote: v })}
                        editable={editable}
                        multiline
                        placeholder="The line of your profile this rests on"
                      />
                    </div>
                  )}
                  {editable && <RemoveBtn onClick={() => removeProofPoint(i)} />}
                </div>
              ))}
            </div>
            {editable && <AddBtn label="Add proof point" onClick={addProofPoint} />}
          </div>
        </section>
      )}

      {/* ─────────────────────  ABOUT  ─────────────────────── */}
      {(about || editable) && (
        <section id="intro-about" className="intro-content intro-sec">
          <div className="intro-wrap intro-wrap--narrow">
            <div className="intro-about">
              <EditableText
                as="div"
                value={about}
                onChange={(next) => updateContent({ about: next })}
                editable={editable}
                multiline
                placeholder="Two or three short paragraphs about you, written for this reader"
              />
            </div>
          </div>
        </section>
      )}

      {/* ─────────────────────  CTA  ─────────────────────── */}
      {((cta?.text && cta?.href) || editable) && (
        <section id="intro-cta" className="intro-content intro-sec">
          <div className="intro-wrap intro-wrap--narrow intro-end">
            <h2 className="intro-h2">Let&apos;s talk</h2>
            <div className="intro-actions">
              <a
                href={cta.href || "#"}
                className="intro-cta"
                data-track="cta"
                target={cta.href?.startsWith("http") ? "_blank" : undefined}
                rel="noreferrer"
                onClick={(e) => editable && e.preventDefault()}
              >
                <EditableText
                  as="span"
                  value={cta.text}
                  onChange={(text) => updateCta({ text })}
                  editable={editable}
                  placeholder="Button text"
                />
              </a>
              {secondary && (
                <a href={secondary.href} target="_blank" rel="noreferrer" className="intro-cta-secondary" data-track="profile" onClick={(e) => editable && e.preventDefault()}>
                  {secondary.label}
                </a>
              )}
            </div>
            {editable && (
              <div className="intro-edit-href">
                Button link:&nbsp;
                <EditableText
                  as="span"
                  value={cta.href}
                  onChange={(href) => updateCta({ href })}
                  editable={editable}
                  placeholder="https://cal.example.com/you/30min"
                />
              </div>
            )}
            <p className="intro-reply">Or simply reply to the message that brought you here.</p>
          </div>
        </section>
      )}

      <footer className="intro-content">
        <div className="intro-foot">
          <div className="intro-sign">
            <div className="intro-seal" aria-hidden>
              {sender.initials}
            </div>
            <div>
              <b>{sender.name || "Me"}</b>
              <span className="intro-k">
                Written for {recipientName} · {dateLabel}
              </span>
            </div>
          </div>
          <div className="intro-k">This page is private and not indexed</div>
        </div>
      </footer>
    </div>
  )
}

function RemoveBtn({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label="Remove item" className="intro-rm">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 6 6 18M6 6l12 12" />
      </svg>
    </button>
  )
}

function AddBtn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <div className="intro-add-row">
      <button type="button" onClick={onClick} className="intro-add">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 5v14M5 12h14" />
        </svg>
        {label}
      </button>
    </div>
  )
}

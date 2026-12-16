"use client"

import { useEffect, useRef, useState } from "react"

/**
 * Click-to-edit text. Renders as plain text by default; clicking it
 * (when `editable` is true) swaps in an input or textarea sized to
 * match. Enter (or blur, or Save) commits; Escape reverts.
 *
 * Used inside the live preview pane on /admin/intro/[id] so the admin
 * can tweak hero, about, CTA copy without bouncing back to the form.
 * The form on the left and the preview on the right share the same
 * draft state — editing here flows back through onChange.
 */
export default function EditableText({
  value,
  onChange,
  editable = false,
  multiline = false,
  className = "",
  placeholder,
  as = "span",
}: {
  value: string
  onChange: (next: string) => void
  editable?: boolean
  multiline?: boolean
  className?: string
  placeholder?: string
  as?: "span" | "div" | "p" | "h1" | "h2"
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(value)
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement | null>(null)

  useEffect(() => {
    if (editing) setDraft(value)
  }, [editing, value])

  useEffect(() => {
    if (editing && inputRef.current) {
      inputRef.current.focus()
      inputRef.current.select()
    }
  }, [editing])

  const Tag = as

  const interactProps = editable
    ? {
        role: "button" as const,
        tabIndex: 0,
        title: "Click to edit",
        onClick: () => setEditing(true),
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault()
            setEditing(true)
          }
        },
      }
    : {}

  const editableHoverClass = editable && !editing
    ? "cursor-text outline outline-1 outline-transparent hover:outline-amber-300/60 hover:bg-amber-50/5 transition-colors rounded"
    : ""

  if (!editing) {
    return (
      <Tag className={`${className} ${editableHoverClass}`} {...interactProps}>
        {value || (placeholder ? <span className="opacity-50">{placeholder}</span> : "")}
      </Tag>
    )
  }

  function commit() {
    setEditing(false)
    if (draft !== value) onChange(draft)
  }
  function cancel() {
    setEditing(false)
    setDraft(value)
  }

  if (multiline) {
    return (
      <textarea
        ref={(el) => {
          inputRef.current = el
        }}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === "Escape") cancel()
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") commit()
        }}
        rows={Math.min(12, Math.max(3, draft.split("\n").length + 1))}
        className={`${className} block w-full bg-transparent border border-amber-300/60 rounded px-2 py-1.5 outline-none focus:border-amber-400 resize-y font-[inherit]`}
        placeholder={placeholder}
      />
    )
  }

  return (
    <input
      ref={(el) => {
        inputRef.current = el
      }}
      type="text"
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit()
        if (e.key === "Escape") cancel()
      }}
      className={`${className} bg-transparent border border-amber-300/60 rounded px-2 py-0.5 outline-none focus:border-amber-400 font-[inherit] w-full`}
      placeholder={placeholder}
    />
  )
}

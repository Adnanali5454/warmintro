/**
 * The bookmarklet hands captured page text to /admin/new in the URL fragment (never sent to any server):
 * `#capture=<base64 of UTF-8 JSON {u, t, s}>` with the page URL, its title and the selected or visible text.
 */
export interface Capture {
  url: string
  title: string
  text: string
}

export const MAX_CAPTURE_CHARS = 15_000

export function decodeCapture(hash: string): Capture | null {
  const m = /(?:^#|&)capture=([^&]+)/.exec(hash)
  if (!m) return null
  try {
    const bin = atob(decodeURIComponent(m[1]))
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
    const raw = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>
    const str = (v: unknown, n: number) => (typeof v === "string" ? v.slice(0, n) : "")
    const url = str(raw.u, 2000)
    return { url: /^https?:\/\//i.test(url) ? url : "", title: str(raw.t, 300), text: str(raw.s, MAX_CAPTURE_CHARS).trim() }
  } catch {
    return null
  }
}

/** The bookmarklet source, pointing at this app's origin. Kept small: some browsers cap bookmark length. */
export function bookmarkletSource(origin: string): string {
  const code = `(function(){var s=String(window.getSelection()||'').trim();if(s.length<40)s=(document.body.innerText||'');s=s.replace(/\\n{3,}/g,'\\n\\n').slice(0,${MAX_CAPTURE_CHARS});var j=JSON.stringify({u:location.href,t:document.title,s:s});var b=btoa(unescape(encodeURIComponent(j)));window.open(${JSON.stringify(origin)}+'/admin/new#capture='+encodeURIComponent(b),'_blank');})();`
  return `javascript:${code}`
}

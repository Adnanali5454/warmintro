import crypto from "node:crypto"
import { afterEach, describe, expect, it, vi } from "vitest"
import { sendWebhook, signWebhookBody, webhookTargets } from "@/lib/webhooks"

afterEach(() => {
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
})

describe("webhook targets", () => {
  it("reads one or several http(s) URLs and drops anything else", () => {
    vi.stubEnv("WARMINTRO_WEBHOOK_URL", " https://a.example/hook , ftp://nope, http://b.example/x ,,")
    expect(webhookTargets()).toEqual(["https://a.example/hook", "http://b.example/x"])
  })

  it("is empty when unset", () => {
    vi.stubEnv("WARMINTRO_WEBHOOK_URL", "")
    expect(webhookTargets()).toEqual([])
  })
})

describe("signing", () => {
  it("is a sha256 HMAC of the exact body", () => {
    const body = JSON.stringify({ a: 1 })
    const expected = "sha256=" + crypto.createHmac("sha256", "s3cret").update(body).digest("hex")
    expect(signWebhookBody(body, "s3cret")).toBe(expected)
  })
})

describe("sending", () => {
  it("does nothing without a target", async () => {
    vi.stubEnv("WARMINTRO_WEBHOOK_URL", "")
    const fetchMock = vi.fn()
    vi.stubGlobal("fetch", fetchMock)
    await sendWebhook("intro.generation_failed", { email: "ada@example.com" })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("posts a signed JSON envelope to every target", async () => {
    vi.stubEnv("WARMINTRO_WEBHOOK_URL", "https://a.example/hook,https://b.example/hook")
    vi.stubEnv("WARMINTRO_WEBHOOK_SECRET", "topsecret")
    const fetchMock = vi.fn(async () => new Response(null, { status: 204 }))
    vi.stubGlobal("fetch", fetchMock)
    await sendWebhook("intro.opened", { slug: "pricing-worksheet" })
    expect(fetchMock).toHaveBeenCalledTimes(2)
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe("https://a.example/hook")
    const headers = init.headers as Record<string, string>
    const body = JSON.parse(String(init.body))
    expect(body.event).toBe("intro.opened")
    expect(body.data).toEqual({ slug: "pricing-worksheet" })
    expect(headers["X-Warmintro-Event"]).toBe("intro.opened")
    expect(headers["X-Warmintro-Signature"]).toBe(signWebhookBody(String(init.body), "topsecret"))
  })

  it("sends no signature header without a secret", async () => {
    vi.stubEnv("WARMINTRO_WEBHOOK_URL", "https://a.example/hook")
    vi.stubEnv("WARMINTRO_WEBHOOK_SECRET", "")
    const fetchMock = vi.fn(async () => new Response("ok"))
    vi.stubGlobal("fetch", fetchMock)
    await sendWebhook("intro.generation_failed", {})
    const headers = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].headers as Record<string, string>
    expect(headers["X-Warmintro-Signature"]).toBeUndefined()
  })

  it("never throws when a receiver fails or is unreachable", async () => {
    vi.stubEnv("WARMINTRO_WEBHOOK_URL", "https://down.example/hook,https://error.example/hook")
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("down")) throw new Error("ECONNREFUSED")
        return new Response("boom", { status: 500 })
      }),
    )
    await expect(sendWebhook("intro.generation_failed", {})).resolves.toBeUndefined()
    expect(warn).toHaveBeenCalledTimes(2)
    warn.mockRestore()
  })
})

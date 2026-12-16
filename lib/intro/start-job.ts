import { after } from "next/server"

import { getProfile } from "@/lib/settings"
import { type CreateIntroInput, toBrief } from "./input"
import { createJob, runJob } from "./jobs"

/** Queues a page and starts it after the response is sent. The cron sweeper catches it if this worker dies. */
export async function startIntroJob(input: CreateIntroInput): Promise<string> {
  const profile = await getProfile()
  const payload = toBrief(input, { tone: profile.default_tone, theme: profile.default_theme })
  const id = await createJob(payload)
  after(async () => {
    try {
      await runJob(id)
    } catch (err) {
      console.error(`[jobs] ${id} crashed:`, err)
    }
  })
  return id
}

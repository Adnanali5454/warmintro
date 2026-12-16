import type { Metadata } from "next"
import { notFound } from "next/navigation"

import IntroPageView from "@/components/intro/IntroPageView"
import ViewBeacon from "@/components/intro/ViewBeacon"
import { getPageBySlug } from "@/lib/intro/db"
import { senderFromSnapshot } from "@/lib/intro/sender"

export const dynamic = "force-dynamic"

type Props = { params: Promise<{ slug: string }> }

async function load(slug: string) {
  if (!/^[a-z0-9-]{1,80}$/.test(slug)) return null
  return getPageBySlug(slug)
}

/** Private pages: never indexed, never followed, never cached by search engines. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const page = await load((await params).slug)
  if (!page) return { title: "Not found", robots: { index: false, follow: false } }
  const sender = senderFromSnapshot(page.profile_snapshot)
  const title = sender.name ? `${sender.name} for ${page.recipient_name}` : `For ${page.recipient_name}`
  return {
    title: { absolute: title },
    description: page.content.hero.subheadline || page.content.hero.headline,
    robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
    openGraph: { title, description: page.content.hero.headline, type: "website" },
    referrer: "strict-origin-when-cross-origin",
  }
}

export default async function IntroPage({ params }: Props) {
  const { slug } = await params
  const page = await load(slug)
  if (!page) notFound()
  return (
    <>
      <IntroPageView
        content={page.content}
        sender={senderFromSnapshot(page.profile_snapshot)}
        writtenAt={page.created_at}
        recipientName={page.recipient_name}
        recipientCompany={page.recipient_company}
        recipientRole={page.recipient_role}
        theme={page.theme}
      />
      <ViewBeacon slug={page.slug} />
    </>
  )
}

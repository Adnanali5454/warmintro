import type { Metadata } from "next"
import { siteName } from "@/lib/site"
import "./globals.css"

export function generateMetadata(): Metadata {
  return {
    title: { default: siteName(), template: `%s · ${siteName()}` },
    description: "One personalised, evidence-checked intro page per prospect, from your own server.",
  }
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen font-sans antialiased">{children}</body>
    </html>
  )
}

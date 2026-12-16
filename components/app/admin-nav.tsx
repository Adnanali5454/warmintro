"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { cn } from "@/lib/utils"

const LINKS = [
  { href: "/admin", label: "Pages", match: (p: string) => p === "/admin" || p.startsWith("/admin/pages") },
  { href: "/admin/new", label: "New page", match: (p: string) => p.startsWith("/admin/new") },
  { href: "/admin/settings", label: "Settings", match: (p: string) => p.startsWith("/admin/settings") },
]

export function AdminNav() {
  const pathname = usePathname() ?? ""
  if (pathname.startsWith("/admin/login")) return null
  return (
    <nav className="flex items-center gap-1 overflow-x-auto text-sm">
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={cn(
            "rounded-md px-3 py-1.5 text-muted-foreground transition-colors hover:text-foreground",
            l.match(pathname) && "bg-muted font-medium text-foreground",
          )}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  )
}

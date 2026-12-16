import { NextResponse } from "next/server"

import { isUuid } from "@/lib/http"
import { getPage, getStats } from "@/lib/intro/db"
import { publicPage, v1Guard } from "@/lib/intro/v1"
import { errorResponse, notFound } from "@/lib/route"

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const denied = await v1Guard(request)
  if (denied) return denied
  const { id } = await params
  if (!isUuid(id)) return notFound()
  try {
    const page = await getPage(id)
    if (!page) return notFound()
    return NextResponse.json(publicPage(page, await getStats(id)))
  } catch (err) {
    return errorResponse(err, "v1.intros.get")
  }
}

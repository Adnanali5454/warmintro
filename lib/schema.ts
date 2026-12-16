import { sql } from "@/lib/db"

/** Idempotent schema. Every statement must be safe to run on every boot. */
export async function initializeSchema(): Promise<void> {
  await sql`CREATE EXTENSION IF NOT EXISTS pgcrypto`

  await sql`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value JSONB NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`

  await sql`
    CREATE TABLE IF NOT EXISTS intro_pages (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      slug TEXT NOT NULL UNIQUE,
      recipient_name TEXT NOT NULL,
      recipient_company TEXT,
      recipient_role TEXT,
      recipient_url TEXT,
      recipient_notes TEXT,
      brief_url TEXT,
      brief_text TEXT NOT NULL DEFAULT '',
      profile_snapshot TEXT NOT NULL DEFAULT '',
      content JSONB NOT NULL,
      message_subject TEXT NOT NULL DEFAULT '',
      message_body TEXT NOT NULL DEFAULT '',
      model TEXT NOT NULL DEFAULT 'template',
      theme TEXT NOT NULL DEFAULT 'midnight',
      tone TEXT NOT NULL DEFAULT 'warm',
      status TEXT NOT NULL DEFAULT 'draft'
        CHECK (status IN ('draft', 'sent', 'opened', 'replied', 'meeting', 'passed')),
      research JSONB NOT NULL DEFAULT '[]'::jsonb,
      dropped JSONB NOT NULL DEFAULT '[]'::jsonb,
      first_viewed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`
  await sql`CREATE INDEX IF NOT EXISTS intro_pages_created_idx ON intro_pages (created_at DESC)`

  // One row per page open. IPs are stored as a salted hash, never in the clear.
  await sql`
    CREATE TABLE IF NOT EXISTS intro_views (
      id BIGSERIAL PRIMARY KEY,
      page_id UUID NOT NULL REFERENCES intro_pages(id) ON DELETE CASCADE,
      viewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      ip_hash TEXT,
      user_agent TEXT,
      referer TEXT,
      session_id TEXT,
      is_admin BOOLEAN NOT NULL DEFAULT false,
      is_bot BOOLEAN NOT NULL DEFAULT false
    )`
  await sql`CREATE INDEX IF NOT EXISTS intro_views_page_idx ON intro_views (page_id, viewed_at DESC)`

  await sql`
    CREATE TABLE IF NOT EXISTS intro_events (
      id BIGSERIAL PRIMARY KEY,
      page_id UUID NOT NULL REFERENCES intro_pages(id) ON DELETE CASCADE,
      session_id TEXT,
      event_type TEXT NOT NULL CHECK (event_type IN ('scroll_depth', 'cta_click', 'profile_click', 'source_click')),
      value JSONB NOT NULL DEFAULT '{}'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`
  await sql`CREATE INDEX IF NOT EXISTS intro_events_page_idx ON intro_events (page_id, event_type)`

  // Generation runs in the background; the job row is what the editor polls.
  await sql`
    CREATE TABLE IF NOT EXISTS intro_jobs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'done', 'error')),
      payload JSONB NOT NULL,
      error TEXT,
      page_id UUID REFERENCES intro_pages(id) ON DELETE SET NULL,
      attempts INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      started_at TIMESTAMPTZ,
      completed_at TIMESTAMPTZ
    )`
  await sql`CREATE INDEX IF NOT EXISTS intro_jobs_open_idx ON intro_jobs (created_at) WHERE status IN ('pending', 'running')`
}

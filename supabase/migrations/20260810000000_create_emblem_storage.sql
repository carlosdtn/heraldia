-- Persisted, shareable emblems.
--
-- This is the "user submission" tier from AGENTS.md, not the shared research
-- tier: each row is one person's generated emblem, created explicitly by
-- calling /api/generate-emblem. Unlike the research/visual-brief caches, rows
-- here are never looked up by surname -- only by their own unguessable id --
-- so two people generating the same surname get two independent, unlinked
-- rows.
--
-- No family context ever reaches this table. visual_brief is the schema from
-- lib/schemas/visual-brief.ts, which has no familyBranch field at all, so
-- there is nothing to strip: the table is shareable by construction.
--
-- The PNG itself lives in Storage, keyed by "<id>.png"; Postgres holds only
-- the row, never the image bytes.

create table if not exists public.heraldia_emblems (
  id uuid primary key default gen_random_uuid(),
  surname text not null,
  style text not null,
  visual_brief jsonb not null,
  model text not null,
  created_at timestamptz not null default now()
);

alter table public.heraldia_emblems enable row level security;

drop policy if exists "deny all direct access" on public.heraldia_emblems;
create policy "deny all direct access"
  on public.heraldia_emblems
  for all
  using (false)
  with check (false);

revoke all on table public.heraldia_emblems from public, anon, authenticated;
-- No update/delete grant: emblems are immutable once created.
grant select, insert
  on table public.heraldia_emblems
  to service_role;

-- Private bucket. The id is an unguessable uuid, but the bucket is not public
-- so browsing/enumeration is impossible even in principle; the app/api/emblem
-- route proxies bytes through the service role instead of exposing a public
-- Storage URL.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('heraldia-emblems', 'heraldia-emblems', false, 5242880, array['image/png'])
on conflict (id) do nothing;

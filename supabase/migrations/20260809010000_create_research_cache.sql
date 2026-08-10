-- Shared research cache.
--
-- Surname research is public-record material — etymology, documented origin,
-- modern distribution — and does not vary between visitors, so one lookup can
-- serve everyone. This is the shared tier described in AGENTS.md and must never
-- hold anything a specific person typed about their own family.
--
-- The key is the normalized surname alone. Family context is user-declared, is
-- not evidence, and must not change what another visitor receives, so it is
-- deliberately absent from both the key and the stored payload.

create table if not exists public.heraldia_research_cache (
  normalized_surname text primary key,
  research jsonb not null,
  research_model text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists heraldia_research_cache_expires_at_idx
  on public.heraldia_research_cache (expires_at);

alter table public.heraldia_research_cache enable row level security;

drop policy if exists "deny all direct access" on public.heraldia_research_cache;
create policy "deny all direct access"
  on public.heraldia_research_cache
  for all
  using (false)
  with check (false);

revoke all on table public.heraldia_research_cache from public, anon, authenticated;
grant select, insert, update, delete
  on table public.heraldia_research_cache
  to service_role;

-- Reading and pruning in one statement keeps expired rows from accumulating
-- without a scheduled job: every miss on an expired key also clears it.
create or replace function public.read_heraldia_research_cache(
  p_normalized_surname text
)
returns table (
  research jsonb,
  research_model text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.heraldia_research_cache as entry
  where entry.expires_at <= now();

  return query
  select entry.research, entry.research_model, entry.created_at
  from public.heraldia_research_cache as entry
  where entry.normalized_surname = p_normalized_surname
    and entry.expires_at > now();
end;
$$;

create or replace function public.write_heraldia_research_cache(
  p_normalized_surname text,
  p_research jsonb,
  p_research_model text,
  p_ttl_days integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_ttl_days < 1 then
    raise exception 'invalid research cache ttl';
  end if;

  insert into public.heraldia_research_cache as entry (
    normalized_surname,
    research,
    research_model,
    expires_at
  ) values (
    p_normalized_surname,
    p_research,
    p_research_model,
    now() + make_interval(days => p_ttl_days)
  )
  on conflict (normalized_surname) do update
  set research = excluded.research,
      research_model = excluded.research_model,
      created_at = now(),
      expires_at = excluded.expires_at;
end;
$$;

revoke execute on function public.read_heraldia_research_cache(text)
  from public, anon, authenticated;
revoke execute on function public.write_heraldia_research_cache(text, jsonb, text, integer)
  from public, anon, authenticated;

grant execute on function public.read_heraldia_research_cache(text)
  to service_role;
grant execute on function public.write_heraldia_research_cache(text, jsonb, text, integer)
  to service_role;

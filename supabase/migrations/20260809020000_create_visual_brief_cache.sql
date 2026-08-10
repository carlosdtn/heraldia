-- Shared visual-brief cache.
--
-- Caching research alone still left a model call on every request: the brief
-- ran on each hit, which is roughly half the total latency. The brief is a pure
-- function of (normalized surname, style) once family context is withheld from
-- its prompt, so it belongs in the same shared tier as the research it derives
-- from. With both caches warm a repeat request makes no model call at all.
--
-- Style is part of the key because the same evidence yields a different brief
-- per style. Family context is not, for the same reason it is absent from the
-- research cache: it is user-declared and must not reach another visitor.

create table if not exists public.heraldia_visual_brief_cache (
  normalized_surname text not null,
  style text not null,
  visual_brief jsonb not null,
  research_model text not null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  primary key (normalized_surname, style)
);

create index if not exists heraldia_visual_brief_cache_expires_at_idx
  on public.heraldia_visual_brief_cache (expires_at);

alter table public.heraldia_visual_brief_cache enable row level security;

drop policy if exists "deny all direct access" on public.heraldia_visual_brief_cache;
create policy "deny all direct access"
  on public.heraldia_visual_brief_cache
  for all
  using (false)
  with check (false);

revoke all on table public.heraldia_visual_brief_cache from public, anon, authenticated;
grant select, insert, update, delete
  on table public.heraldia_visual_brief_cache
  to service_role;

create or replace function public.read_heraldia_visual_brief_cache(
  p_normalized_surname text,
  p_style text
)
returns table (
  visual_brief jsonb,
  research_model text,
  created_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.heraldia_visual_brief_cache as entry
  where entry.expires_at <= now();

  return query
  select entry.visual_brief, entry.research_model, entry.created_at
  from public.heraldia_visual_brief_cache as entry
  where entry.normalized_surname = p_normalized_surname
    and entry.style = p_style
    and entry.expires_at > now();
end;
$$;

create or replace function public.write_heraldia_visual_brief_cache(
  p_normalized_surname text,
  p_style text,
  p_visual_brief jsonb,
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
    raise exception 'invalid visual brief cache ttl';
  end if;

  insert into public.heraldia_visual_brief_cache as entry (
    normalized_surname,
    style,
    visual_brief,
    research_model,
    expires_at
  ) values (
    p_normalized_surname,
    p_style,
    p_visual_brief,
    p_research_model,
    now() + make_interval(days => p_ttl_days)
  )
  on conflict (normalized_surname, style) do update
  set visual_brief = excluded.visual_brief,
      research_model = excluded.research_model,
      created_at = now(),
      expires_at = excluded.expires_at;
end;
$$;

revoke execute on function public.read_heraldia_visual_brief_cache(text, text)
  from public, anon, authenticated;
revoke execute on function public.write_heraldia_visual_brief_cache(text, text, jsonb, text, integer)
  from public, anon, authenticated;

grant execute on function public.read_heraldia_visual_brief_cache(text, text)
  to service_role;
grant execute on function public.write_heraldia_visual_brief_cache(text, text, jsonb, text, integer)
  to service_role;

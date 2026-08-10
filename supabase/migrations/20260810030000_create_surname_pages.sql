-- Permanent canonical URL registry. Research may be refreshed or become stale,
-- but a surname URL never changes or disappears once assigned.

create table if not exists public.heraldia_surname_pages (
  normalized_surname text primary key,
  slug text not null unique,
  display_surname text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint heraldia_surname_pages_slug_check
    check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$')
);

alter table public.heraldia_surname_pages enable row level security;

drop policy if exists "deny all direct access" on public.heraldia_surname_pages;
create policy "deny all direct access"
  on public.heraldia_surname_pages
  for all
  using (false)
  with check (false);

revoke all on table public.heraldia_surname_pages from public, anon, authenticated;
grant select, insert, update on table public.heraldia_surname_pages to service_role;

create or replace function public.register_heraldia_surname_page(
  p_normalized_surname text,
  p_display_surname text,
  p_base_slug text
)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_existing_slug text;
  v_candidate text;
  v_suffix integer := 2;
begin
  if p_normalized_surname = ''
    or p_display_surname = ''
    or p_base_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    raise exception 'invalid surname page input';
  end if;

  select page.slug into v_existing_slug
  from public.heraldia_surname_pages as page
  where page.normalized_surname = p_normalized_surname;
  if v_existing_slug is not null then
    return v_existing_slug;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(p_base_slug, 0));

  select page.slug into v_existing_slug
  from public.heraldia_surname_pages as page
  where page.normalized_surname = p_normalized_surname;
  if v_existing_slug is not null then
    return v_existing_slug;
  end if;

  v_candidate := p_base_slug;
  while exists (
    select 1 from public.heraldia_surname_pages as page
    where page.slug = v_candidate
  ) loop
    v_candidate := p_base_slug || '-' || v_suffix;
    v_suffix := v_suffix + 1;
  end loop;

  insert into public.heraldia_surname_pages (
    normalized_surname,
    slug,
    display_surname
  ) values (
    p_normalized_surname,
    v_candidate,
    p_display_surname
  );

  return v_candidate;
end;
$$;

create or replace function public.read_heraldia_surname_page(p_slug text)
returns table (
  slug text,
  normalized_surname text,
  display_surname text,
  research jsonb,
  research_created_at timestamptz,
  research_expires_at timestamptz
)
language sql
security definer
set search_path = ''
as $$
  select
    page.slug,
    page.normalized_surname,
    page.display_surname,
    cache.research,
    cache.created_at,
    cache.expires_at
  from public.heraldia_surname_pages as page
  left join public.heraldia_research_cache as cache
    on cache.normalized_surname = page.normalized_surname
  where page.slug = p_slug
  limit 1;
$$;

create or replace function public.list_heraldia_surname_pages()
returns table (slug text, updated_at timestamptz)
language sql
security definer
set search_path = ''
as $$
  select page.slug, greatest(page.updated_at, coalesce(cache.created_at, page.updated_at))
  from public.heraldia_surname_pages as page
  left join public.heraldia_research_cache as cache
    on cache.normalized_surname = page.normalized_surname
  order by page.slug;
$$;

-- Expired research remains available to the canonical page as stale historical
-- content. Normal research reads still treat it as a miss and refresh it.
create or replace function public.read_heraldia_research_cache(
  p_normalized_surname text
)
returns table (research jsonb, research_model text, created_at timestamptz)
language sql
security definer
set search_path = ''
as $$
  select entry.research, entry.research_model, entry.created_at
  from public.heraldia_research_cache as entry
  where entry.normalized_surname = p_normalized_surname
    and entry.expires_at > now();
$$;

revoke execute on function public.register_heraldia_surname_page(text, text, text)
  from public, anon, authenticated;
revoke execute on function public.read_heraldia_surname_page(text)
  from public, anon, authenticated;
revoke execute on function public.list_heraldia_surname_pages()
  from public, anon, authenticated;

grant execute on function public.register_heraldia_surname_page(text, text, text)
  to service_role;
grant execute on function public.read_heraldia_surname_page(text)
  to service_role;
grant execute on function public.list_heraldia_surname_pages()
  to service_role;

-- Research and visual briefs contain generated prose. Cache each language
-- independently so changing the interface locale never translates an existing
-- result and a cache hit cannot return Spanish content to an English request.

alter table public.heraldia_research_cache
  add column locale text not null default 'en';

alter table public.heraldia_research_cache
  add constraint heraldia_research_cache_locale_check
  check (locale in ('en', 'es'));

alter table public.heraldia_research_cache
  drop constraint heraldia_research_cache_pkey;

alter table public.heraldia_research_cache
  add primary key (normalized_surname, locale);

alter table public.heraldia_visual_brief_cache
  add column locale text not null default 'en';

alter table public.heraldia_visual_brief_cache
  add constraint heraldia_visual_brief_cache_locale_check
  check (locale in ('en', 'es'));

alter table public.heraldia_visual_brief_cache
  drop constraint heraldia_visual_brief_cache_pkey;

alter table public.heraldia_visual_brief_cache
  add primary key (normalized_surname, style, locale);

create or replace function public.read_heraldia_research_cache(
  p_normalized_surname text,
  p_locale text
)
returns table (research jsonb, research_model text, created_at timestamptz)
language sql
security definer
set search_path = ''
as $$
  select entry.research, entry.research_model, entry.created_at
  from public.heraldia_research_cache as entry
  where entry.normalized_surname = p_normalized_surname
    and entry.locale = p_locale
    and entry.expires_at > now();
$$;

create or replace function public.write_heraldia_research_cache(
  p_normalized_surname text,
  p_locale text,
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
  if p_locale is null or p_locale not in ('en', 'es') or p_ttl_days < 1 then
    raise exception 'invalid localized research cache input';
  end if;

  insert into public.heraldia_research_cache as entry (
    normalized_surname,
    locale,
    research,
    research_model,
    expires_at
  ) values (
    p_normalized_surname,
    p_locale,
    p_research,
    p_research_model,
    now() + make_interval(days => p_ttl_days)
  )
  on conflict (normalized_surname, locale) do update
  set research = excluded.research,
      research_model = excluded.research_model,
      created_at = now(),
      expires_at = excluded.expires_at;
end;
$$;

create or replace function public.read_heraldia_visual_brief_cache(
  p_normalized_surname text,
  p_style text,
  p_locale text
)
returns table (visual_brief jsonb, research_model text, created_at timestamptz)
language sql
security definer
set search_path = ''
as $$
  select entry.visual_brief, entry.research_model, entry.created_at
  from public.heraldia_visual_brief_cache as entry
  where entry.normalized_surname = p_normalized_surname
    and entry.style = p_style
    and entry.locale = p_locale
    and entry.expires_at > now();
$$;

create or replace function public.write_heraldia_visual_brief_cache(
  p_normalized_surname text,
  p_style text,
  p_locale text,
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
  if p_locale is null or p_locale not in ('en', 'es') or p_ttl_days < 1 then
    raise exception 'invalid localized visual brief cache input';
  end if;

  insert into public.heraldia_visual_brief_cache as entry (
    normalized_surname,
    style,
    locale,
    visual_brief,
    research_model,
    expires_at
  ) values (
    p_normalized_surname,
    p_style,
    p_locale,
    p_visual_brief,
    p_research_model,
    now() + make_interval(days => p_ttl_days)
  )
  on conflict (normalized_surname, style, locale) do update
  set visual_brief = excluded.visual_brief,
      research_model = excluded.research_model,
      created_at = now(),
      expires_at = excluded.expires_at;
end;
$$;

create or replace function public.read_heraldia_surname_page(
  p_slug text,
  p_locale text
)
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
    and cache.locale = p_locale
  where page.slug = p_slug
  limit 1;
$$;

-- Compatibility overloads keep the currently deployed app working while the
-- migration and application release roll out independently. Legacy calls use
-- English, which was the only generated language before this migration.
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
    and entry.locale = 'en'
    and entry.expires_at > now();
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
    locale,
    research,
    research_model,
    expires_at
  ) values (
    p_normalized_surname,
    'en',
    p_research,
    p_research_model,
    now() + make_interval(days => p_ttl_days)
  )
  on conflict (normalized_surname, locale) do update
  set research = excluded.research,
      research_model = excluded.research_model,
      created_at = now(),
      expires_at = excluded.expires_at;
end;
$$;

create or replace function public.read_heraldia_visual_brief_cache(
  p_normalized_surname text,
  p_style text
)
returns table (visual_brief jsonb, research_model text, created_at timestamptz)
language sql
security definer
set search_path = ''
as $$
  select entry.visual_brief, entry.research_model, entry.created_at
  from public.heraldia_visual_brief_cache as entry
  where entry.normalized_surname = p_normalized_surname
    and entry.style = p_style
    and entry.locale = 'en'
    and entry.expires_at > now();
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
    locale,
    visual_brief,
    research_model,
    expires_at
  ) values (
    p_normalized_surname,
    p_style,
    'en',
    p_visual_brief,
    p_research_model,
    now() + make_interval(days => p_ttl_days)
  )
  on conflict (normalized_surname, style, locale) do update
  set visual_brief = excluded.visual_brief,
      research_model = excluded.research_model,
      created_at = now(),
      expires_at = excluded.expires_at;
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
    and cache.locale = 'en'
  where page.slug = p_slug
  limit 1;
$$;

-- The old app ignores the additional locale column, so recreating this return
-- shape before the application deployment remains backwards compatible.
drop function public.list_heraldia_surname_pages();

create function public.list_heraldia_surname_pages()
returns table (slug text, locale text, updated_at timestamptz)
language sql
security definer
set search_path = ''
as $$
  select
    page.slug,
    cache.locale,
    greatest(page.updated_at, cache.created_at)
  from public.heraldia_surname_pages as page
  inner join public.heraldia_research_cache as cache
    on cache.normalized_surname = page.normalized_surname
  order by page.slug, cache.locale;
$$;

revoke execute on function public.read_heraldia_research_cache(text, text)
  from public, anon, authenticated;
revoke execute on function public.write_heraldia_research_cache(text, text, jsonb, text, integer)
  from public, anon, authenticated;
revoke execute on function public.read_heraldia_visual_brief_cache(text, text, text)
  from public, anon, authenticated;
revoke execute on function public.write_heraldia_visual_brief_cache(text, text, text, jsonb, text, integer)
  from public, anon, authenticated;
revoke execute on function public.read_heraldia_surname_page(text, text)
  from public, anon, authenticated;
revoke execute on function public.read_heraldia_research_cache(text)
  from public, anon, authenticated;
revoke execute on function public.write_heraldia_research_cache(text, jsonb, text, integer)
  from public, anon, authenticated;
revoke execute on function public.read_heraldia_visual_brief_cache(text, text)
  from public, anon, authenticated;
revoke execute on function public.write_heraldia_visual_brief_cache(text, text, jsonb, text, integer)
  from public, anon, authenticated;
revoke execute on function public.read_heraldia_surname_page(text)
  from public, anon, authenticated;
revoke execute on function public.list_heraldia_surname_pages()
  from public, anon, authenticated;

grant execute on function public.read_heraldia_research_cache(text, text)
  to service_role;
grant execute on function public.write_heraldia_research_cache(text, text, jsonb, text, integer)
  to service_role;
grant execute on function public.read_heraldia_visual_brief_cache(text, text, text)
  to service_role;
grant execute on function public.write_heraldia_visual_brief_cache(text, text, text, jsonb, text, integer)
  to service_role;
grant execute on function public.read_heraldia_surname_page(text, text)
  to service_role;
grant execute on function public.read_heraldia_research_cache(text)
  to service_role;
grant execute on function public.write_heraldia_research_cache(text, jsonb, text, integer)
  to service_role;
grant execute on function public.read_heraldia_visual_brief_cache(text, text)
  to service_role;
grant execute on function public.write_heraldia_visual_brief_cache(text, text, jsonb, text, integer)
  to service_role;
grant execute on function public.read_heraldia_surname_page(text)
  to service_role;
grant execute on function public.list_heraldia_surname_pages()
  to service_role;

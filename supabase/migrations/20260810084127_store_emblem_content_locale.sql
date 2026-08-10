alter table public.heraldia_emblems
  add column if not exists content_locale text;

alter table public.heraldia_emblems
  drop constraint if exists heraldia_emblems_content_locale_check;

alter table public.heraldia_emblems
  add constraint heraldia_emblems_content_locale_check
  check (content_locale is null or content_locale in ('en', 'es'));

comment on column public.heraldia_emblems.content_locale is
  'Language of generated content. Null only for emblems created before locale persistence.';

-- Separate internal canonical cache artifacts from explicitly shared personal
-- submissions. Existing rows already had public links issued by the previous
-- application version, so they remain shareable to avoid breaking URLs.

alter table public.heraldia_emblems
  add column if not exists emblem_kind text not null default 'personal',
  add column if not exists shareable_at timestamptz;

alter table public.heraldia_emblems
  drop constraint if exists heraldia_emblems_emblem_kind_check;

alter table public.heraldia_emblems
  add constraint heraldia_emblems_emblem_kind_check
  check (emblem_kind in ('canonical', 'personal'));

with ranked as (
  select
    id,
    row_number() over (
      partition by normalized_surname, style
      order by created_at, id
    ) as position
  from public.heraldia_emblems
)
update public.heraldia_emblems as emblem
set emblem_kind = case when ranked.position = 1 then 'canonical' else 'personal' end,
    shareable_at = coalesce(emblem.shareable_at, emblem.created_at)
from ranked
where ranked.id = emblem.id;

create unique index if not exists heraldia_emblems_one_canonical_idx
  on public.heraldia_emblems (normalized_surname, style)
  where emblem_kind = 'canonical';

create index if not exists heraldia_emblems_shareable_idx
  on public.heraldia_emblems (shareable_at)
  where shareable_at is not null;

-- Publishing is cheap compared with generation, but still writes a multi-MB
-- object. Give it its own durable limit so the public endpoint cannot be used
-- as an unbounded file host.
alter table public.heraldia_rate_limits
  drop constraint if exists heraldia_rate_limits_limit_kind_check;

alter table public.heraldia_rate_limits
  add constraint heraldia_rate_limits_limit_kind_check
  check (limit_kind in ('research', 'image', 'publish'));

create or replace function public.acquire_heraldia_rate_limit(
  p_client_key text,
  p_limit_kind text,
  p_daily_limit integer,
  p_cooldown_seconds integer,
  p_max_concurrent integer,
  p_lease_timeout_seconds integer
)
returns table (
  allowed boolean,
  reason text,
  request_count integer,
  remaining integer,
  retry_after_seconds integer,
  window_date date
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := clock_timestamp();
  v_window_date date := (v_now at time zone 'utc')::date;
  v_bucket public.heraldia_rate_limits%rowtype;
begin
  if p_limit_kind not in ('research', 'image', 'publish')
    or p_daily_limit < 1
    or p_cooldown_seconds < 0
    or p_max_concurrent < 1
    or p_lease_timeout_seconds < 30 then
    raise exception 'invalid rate limit configuration';
  end if;

  delete from public.heraldia_rate_limits as bucket
  where bucket.client_key = p_client_key
    and bucket.window_date < v_window_date - 7;

  insert into public.heraldia_rate_limits (client_key, limit_kind, window_date)
  values (p_client_key, p_limit_kind, v_window_date)
  on conflict do nothing;

  select bucket.* into v_bucket
  from public.heraldia_rate_limits as bucket
  where bucket.client_key = p_client_key
    and bucket.limit_kind = p_limit_kind
    and bucket.window_date = v_window_date
  for update;

  if v_bucket.active_count > 0
    and v_bucket.lease_expires_at is not null
    and v_bucket.lease_expires_at <= v_now then
    update public.heraldia_rate_limits as bucket
    set active_count = 0, lease_expires_at = null
    where bucket.client_key = p_client_key
      and bucket.limit_kind = p_limit_kind
      and bucket.window_date = v_window_date;
    v_bucket.active_count := 0;
    v_bucket.lease_expires_at := null;
  end if;

  if v_bucket.request_count >= p_daily_limit then
    allowed := false;
    reason := 'DAILY_LIMIT';
    request_count := v_bucket.request_count;
    remaining := 0;
    retry_after_seconds := greatest(1, ceil(extract(epoch from (
      ((v_window_date + 1)::timestamp at time zone 'utc') - v_now
    )))::integer);
    window_date := v_window_date;
    return next;
    return;
  end if;

  if v_bucket.active_count >= p_max_concurrent then
    allowed := false;
    reason := 'CONCURRENT_LIMIT';
    request_count := v_bucket.request_count;
    remaining := greatest(0, p_daily_limit - v_bucket.request_count);
    retry_after_seconds := 10;
    window_date := v_window_date;
    return next;
    return;
  end if;

  if v_bucket.active_count = 0
    and v_bucket.last_started_at is not null
    and v_bucket.last_started_at + make_interval(secs => p_cooldown_seconds) > v_now then
    allowed := false;
    reason := 'COOLDOWN';
    request_count := v_bucket.request_count;
    remaining := greatest(0, p_daily_limit - v_bucket.request_count);
    retry_after_seconds := greatest(1, ceil(extract(epoch from (
      v_bucket.last_started_at
      + make_interval(secs => p_cooldown_seconds)
      - v_now
    )))::integer);
    window_date := v_window_date;
    return next;
    return;
  end if;

  update public.heraldia_rate_limits as bucket
  set request_count = bucket.request_count + 1,
      active_count = bucket.active_count + 1,
      last_started_at = v_now,
      lease_expires_at = v_now + make_interval(secs => p_lease_timeout_seconds)
  where bucket.client_key = p_client_key
    and bucket.limit_kind = p_limit_kind
    and bucket.window_date = v_window_date
  returning bucket.* into v_bucket;

  allowed := true;
  reason := null;
  request_count := v_bucket.request_count;
  remaining := greatest(0, p_daily_limit - v_bucket.request_count);
  retry_after_seconds := 0;
  window_date := v_window_date;
  return next;
end;
$$;

revoke execute on function public.acquire_heraldia_rate_limit(text, text, integer, integer, integer, integer)
  from public, anon, authenticated;

grant execute on function public.acquire_heraldia_rate_limit(text, text, integer, integer, integer, integer)
  to service_role;

-- Looks for new Gmail messages while nobody has the inbox open.
-- pg_cron -> mail-watch (Edge Function) -> website, only when new mail arrived.
create table if not exists private.mail_watch (
  id boolean primary key default true check (id),
  marker text,
  failures int not null default 0,
  last_error text,
  checked_at timestamptz
);
alter table private.mail_watch enable row level security;
insert into private.mail_watch default values on conflict do nothing;

do $$ begin
  if not exists (select 1 from vault.secrets where name = 'mail_watch_key') then
    perform vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'mail_watch_key');
  end if;
end $$;

-- Null removes the login and stops the checks.
create or replace function public.mail_watch_set(login jsonb) returns void
language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select id into v_id from vault.secrets where name = 'mail_watch_login';
  if login is null then
    delete from vault.secrets where id = v_id;
  elsif v_id is null then
    perform vault.create_secret(login::text, 'mail_watch_login');
  else
    perform vault.update_secret(v_id, login::text);
  end if;
  update private.mail_watch set marker = null, failures = 0, last_error = null where id;
end $$;

create or replace function public.mail_watch_read() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'key', (select decrypted_secret from vault.decrypted_secrets where name = 'mail_watch_key'),
    'login', (select decrypted_secret::jsonb from vault.decrypted_secrets where name = 'mail_watch_login'),
    'marker', w.marker, 'failures', w.failures, 'last_error', w.last_error, 'checked_at', w.checked_at)
  from private.mail_watch w
$$;

create or replace function public.mail_watch_report(new_marker text, problem text) returns void
language sql security definer set search_path = '' as $$
  update private.mail_watch set
    marker = coalesce(new_marker, marker),
    failures = case when problem is null then 0 else failures + 1 end,
    last_error = left(problem, 300),
    checked_at = now()
  where id
$$;

create or replace function private.mail_watch_tick() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from vault.secrets where name = 'mail_watch_login') then return; end if;
  -- After repeated problems, try only every 30 minutes.
  if exists (select 1 from private.mail_watch
             where failures >= 3 and checked_at > now() - interval '29 minutes') then return; end if;
  perform net.http_post(
    url := 'https://asqounqfqanypvxnkjhx.supabase.co/functions/v1/mail-watch',
    headers := jsonb_build_object('content-type', 'application/json', 'x-watch-key',
      (select decrypted_secret from vault.decrypted_secrets where name = 'mail_watch_key')),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000);
end $$;

revoke all on function public.mail_watch_set(jsonb), public.mail_watch_read(),
  public.mail_watch_report(text, text), private.mail_watch_tick() from public, anon, authenticated;
grant execute on function public.mail_watch_set(jsonb), public.mail_watch_read(),
  public.mail_watch_report(text, text) to service_role;

select cron.schedule('mail-watch', '*/2 * * * *', 'select private.mail_watch_tick()');
select cron.schedule('mail-watch-clean', '17 4 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '3 days'$$);

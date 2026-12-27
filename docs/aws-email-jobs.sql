-- Email jobs for the new Supabase database (run after the data load).
-- Safe by default: nothing is sent until the vault secret 'email_site_url' exists.
-- Not in supabase/migrations on purpose: it must never run on the Lovable database.

create or replace function public.email_queue_dispatch() returns void
language plpgsql security definer set search_path = '' as $$
declare site text; key text;
begin
  if not exists (select 1 from pgmq.q_auth_emails)
     and not exists (select 1 from pgmq.q_transactional_emails) then
    begin
      perform pg_catalog.pg_advisory_xact_lock(7700000000000001);
      if exists (select 1 from pgmq.q_auth_emails)
         or exists (select 1 from pgmq.q_transactional_emails) then
        return;
      end if;
      perform cron.unschedule('process-email-queue');
    exception when others then
      raise warning 'email_queue_dispatch: cron unschedule failed: %', sqlerrm;
    end;
    return;
  end if;

  if (select retry_after_until from public.email_send_state where id = 1) > now() then
    return;
  end if;

  select decrypted_secret into site from vault.decrypted_secrets where name = 'email_site_url';
  select decrypted_secret into key from vault.decrypted_secrets where name = 'email_queue_service_role_key';
  if site is null or key is null then return; end if;

  perform net.http_post(
    url := site || '/lovable/email/queue/process',
    headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || key),
    body := '{}'::jsonb
  );
end;
$$;

create or replace function public.email_queue_wake() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Emails are switched off until the site address is set.
  if not exists (select 1 from vault.decrypted_secrets where name = 'email_site_url') then
    return null;
  end if;
  perform pg_catalog.pg_advisory_xact_lock(7700000000000001);
  if not exists (select 1 from cron.job where jobname = 'process-email-queue') then
    perform cron.schedule('process-email-queue', '5 seconds', 'select public.email_queue_dispatch();');
  end if;
  return null;
exception when others then
  raise warning 'email_queue_wake failed (enqueue preserved): %', sqlerrm;
  return null;
end;
$$;

revoke all on function public.email_queue_dispatch() from public, anon, authenticated;
revoke all on function public.email_queue_wake() from public, anon, authenticated;
grant execute on function public.email_queue_dispatch() to service_role;
grant execute on function public.email_queue_wake() to service_role;

drop trigger if exists email_queue_wake_auth on pgmq.q_auth_emails;
create trigger email_queue_wake_auth after insert on pgmq.q_auth_emails
  for each statement execute function public.email_queue_wake();
drop trigger if exists email_queue_wake_transactional on pgmq.q_transactional_emails;
create trigger email_queue_wake_transactional after insert on pgmq.q_transactional_emails
  for each statement execute function public.email_queue_wake();

-- TO SWITCH EMAILS ON (go-live only; reminders go to real customers):
--   1. Store the server key in the vault as 'email_queue_service_role_key'.
--   2. select vault.create_secret('https://tuktuk24lisbon.com', 'email_site_url');
--   3. Daily reminders and review requests, 09:00 UTC:
--      select cron.schedule('booking-emails-daily', '0 9 * * *', $c$
--        select net.http_post(
--          url := (select decrypted_secret from vault.decrypted_secrets where name = 'email_site_url') || '/api/public/cron/booking-emails',
--          headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization',
--            'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'email_queue_service_role_key')),
--          body := '{}'::jsonb) $c$);

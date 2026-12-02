-- Run AFTER supabase/schema.sql (and again after any data restore, since a
-- restore can bring back the old Lovable-pointing function bodies).
--
-- Replace the placeholders before running. Never commit the filled-in copy:
--   {{SITE_URL}}          e.g. https://tuktuk24lisbon.com   (no trailing slash)
--   {{SERVICE_ROLE_KEY}}  this project's service_role / sb_secret key

-- 1. Secrets in Vault: the worker URL and the key the database uses to call it.
DO $$
DECLARE
  s record;
BEGIN
  FOR s IN SELECT * FROM (VALUES
      ('email_queue_service_role_key', '{{SERVICE_ROLE_KEY}}'),
      ('email_queue_site_url', '{{SITE_URL}}')
    ) AS v(name, value)
  LOOP
    IF EXISTS (SELECT 1 FROM vault.secrets WHERE name = s.name) THEN
      PERFORM vault.update_secret((SELECT id FROM vault.secrets WHERE name = s.name), s.value);
    ELSE
      PERFORM vault.create_secret(s.value, s.name);
    END IF;
  END LOOP;
END $$;

-- 2. Email queue functions, now reading the site URL from Vault instead of a
--    hard-coded *.lovable.app address. Logic is otherwise identical.
CREATE OR REPLACE FUNCTION public.email_queue_post()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_queue_site_url')
           || '/lovable/email/queue/process',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_queue_service_role_key'
      )
    ),
    body := '{}'::jsonb
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.email_queue_dispatch()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pgmq.q_auth_emails)
     AND NOT EXISTS (SELECT 1 FROM pgmq.q_transactional_emails) THEN
    BEGIN
      PERFORM pg_catalog.pg_advisory_xact_lock(7700000000000001);
      IF EXISTS (SELECT 1 FROM pgmq.q_auth_emails)
         OR EXISTS (SELECT 1 FROM pgmq.q_transactional_emails) THEN
        RETURN;
      END IF;
      PERFORM cron.unschedule('process-email-queue');
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'email_queue_dispatch: cron unschedule failed: %', SQLERRM;
    END;
    RETURN;
  END IF;

  IF (SELECT retry_after_until FROM public.email_send_state WHERE id = 1) > now() THEN
    RETURN;
  END IF;

  PERFORM public.email_queue_post();
END;
$function$;

CREATE OR REPLACE FUNCTION public.email_queue_wake()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  PERFORM pg_catalog.pg_advisory_xact_lock(7700000000000001);
  IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'process-email-queue') THEN
    BEGIN
      PERFORM cron.schedule('process-email-queue', '5 seconds', $cron$ SELECT public.email_queue_dispatch(); $cron$);
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'email_queue_wake: cron schedule failed: %', SQLERRM;
    END;
  END IF;

  BEGIN
    PERFORM public.email_queue_post();
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  RETURN NULL;
EXCEPTION WHEN OTHERS THEN
  RAISE WARNING 'email_queue_wake failed (enqueue preserved): %', SQLERRM;
  RETURN NULL;
END;
$function$;

-- 3. Wake the worker as soon as an email is queued (was set up outside the SQL history).
DROP TRIGGER IF EXISTS email_queue_wake ON pgmq.q_auth_emails;
CREATE TRIGGER email_queue_wake AFTER INSERT ON pgmq.q_auth_emails
  FOR EACH STATEMENT EXECUTE FUNCTION public.email_queue_wake();
DROP TRIGGER IF EXISTS email_queue_wake ON pgmq.q_transactional_emails;
CREATE TRIGGER email_queue_wake AFTER INSERT ON pgmq.q_transactional_emails
  FOR EACH STATEMENT EXECUTE FUNCTION public.email_queue_wake();

-- 4. Only the service role may touch the queue functions.
REVOKE ALL ON FUNCTION public.delete_email(text, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enqueue_email(text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.read_email_batch(text, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.email_queue_dispatch() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.email_queue_wake() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.email_queue_post() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.validate_review() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.delete_email(text, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION public.enqueue_email(text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.move_to_dlq(text, text, bigint, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.read_email_batch(text, integer, integer) TO service_role;

-- 5. Recurring jobs. Drop anything restored that still targets Lovable hosting.
SELECT cron.unschedule(jobid)
FROM cron.job
WHERE command ILIKE '%lovable.app%'
   OR command ILIKE '%lovableproject.com%'
   OR jobname IN ('booking-emails-daily', 'site-status-5min');

SELECT cron.schedule(
  'booking-emails-daily',
  '0 9 * * *',
  $job$
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_queue_site_url')
           || '/api/public/cron/booking-emails',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_queue_service_role_key')
    ),
    body := '{}'::jsonb
  );
  $job$
);

SELECT cron.schedule(
  'site-status-5min',
  '*/5 * * * *',
  $job$
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_queue_site_url')
           || '/api/public/cron/site-status',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_queue_service_role_key')
    ),
    body := '{}'::jsonb
  );
  $job$
);

-- 6. Public "media" bucket for tour/blog images (policies are in schema.sql).
INSERT INTO storage.buckets (id, name, public)
VALUES ('media', 'media', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Check: SELECT jobid, jobname, schedule, active FROM cron.job ORDER BY jobid;

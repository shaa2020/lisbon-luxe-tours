-- Run ONCE on the new Supabase project AFTER the Lovable database export has
-- been restored. Re-points every pg_cron job at the Vercel deployment.
--
-- Replace the two placeholders before running (SQL editor or Management API):
--   {{SITE_URL}}          e.g. https://tuktuk24lisbon.com  (no trailing slash)
--   {{SERVICE_ROLE_KEY}}  the NEW project's service_role key
-- Never commit the filled-in version.

-- 1. Service-role key in Vault (used by the jobs below as a Bearer token).
DO $$
DECLARE existing uuid;
BEGIN
  SELECT id INTO existing FROM vault.secrets WHERE name = 'email_queue_service_role_key';
  IF existing IS NULL THEN
    PERFORM vault.create_secret('{{SERVICE_ROLE_KEY}}', 'email_queue_service_role_key');
  ELSE
    PERFORM vault.update_secret(existing, '{{SERVICE_ROLE_KEY}}');
  END IF;
END $$;

-- 2. Drop restored jobs that still target Lovable hosting, plus our own (idempotent).
SELECT cron.unschedule(jobid)
FROM cron.job
WHERE command ILIKE '%lovable.app%'
   OR command ILIKE '%lovableproject.com%'
   OR jobname IN ('process-email-queue', 'booking-emails-daily', 'site-status-5min');

-- 3. Email queue worker: every 10 seconds, only when there is something to send
--    and the provider is not rate-limiting us.
SELECT cron.schedule(
  'process-email-queue',
  '10 seconds',
  $job$
  SELECT net.http_post(
    url := '{{SITE_URL}}/lovable/email/queue/process',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_queue_service_role_key')
    ),
    body := '{}'::jsonb
  )
  WHERE NOT EXISTS (
          SELECT 1 FROM public.email_send_state WHERE retry_after_until > now()
        )
    AND (EXISTS (SELECT 1 FROM pgmq.q_auth_emails)
         OR EXISTS (SELECT 1 FROM pgmq.q_transactional_emails));
  $job$
);

-- 4. Booking reminder / review-request emails, daily 09:00 UTC.
SELECT cron.schedule(
  'booking-emails-daily',
  '0 9 * * *',
  $job$
  SELECT net.http_post(
    url := '{{SITE_URL}}/api/public/cron/booking-emails',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_queue_service_role_key')
    ),
    body := '{}'::jsonb
  );
  $job$
);

-- 5. Website status check, every 5 minutes.
SELECT cron.schedule(
  'site-status-5min',
  '*/5 * * * *',
  $job$
  SELECT net.http_post(
    url := '{{SITE_URL}}/api/public/cron/site-status',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'email_queue_service_role_key')
    ),
    body := '{}'::jsonb
  );
  $job$
);

-- Check: SELECT jobid, jobname, schedule, active FROM cron.job ORDER BY jobid;

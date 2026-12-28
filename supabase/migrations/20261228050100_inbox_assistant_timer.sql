-- Every 2 minutes: calls the website only when a guest is waiting for the assistant.
CREATE OR REPLACE FUNCTION private.inbox_ai_tick()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path TO ''
AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.inbox_ai_due()) THEN RETURN; END IF;
  PERFORM net.http_post(
    url := 'https://tuktuk24lisbon.com/api/public/cron/inbox?ai=1',
    headers := jsonb_build_object('content-type', 'application/json', 'x-watch-key',
      (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'mail_watch_key')),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000);
END $$;
REVOKE ALL ON FUNCTION private.inbox_ai_tick() FROM PUBLIC, anon, authenticated;
SELECT cron.schedule('inbox-assistant', '1-59/2 * * * *', 'select private.inbox_ai_tick()');

-- The inbox assistant: its settings, and the timer that starts it only when a guest is waiting.
CREATE TABLE IF NOT EXISTS public.inbox_ai_settings (
  id boolean PRIMARY KEY DEFAULT true CHECK (id),
  mode text NOT NULL DEFAULT 'off' CHECK (mode IN ('off', 'drafts', 'auto')),
  delay_minutes integer NOT NULL DEFAULT 10 CHECK (delay_minutes BETWEEN 0 AND 720),
  facts text NOT NULL DEFAULT '' CHECK (length(facts) <= 6000),
  -- Messages from before this moment are never answered.
  enabled_at timestamptz,
  updated_by text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.inbox_ai_settings (id) VALUES (true) ON CONFLICT DO NOTHING;
-- Only the server reads and writes it.
ALTER TABLE public.inbox_ai_settings ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.inbox_ai_settings FROM anon, authenticated;
GRANT ALL ON public.inbox_ai_settings TO service_role;

CREATE OR REPLACE FUNCTION public.inbox_ai_due()
RETURNS TABLE (id uuid, phone text, channel text, source text, display_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $$
  SELECT c.id, c.phone, c.channel, c.source, c.display_name
  FROM public.inbox_ai_settings s
  JOIN public.conversations c
    ON c.last_message_at > greatest(s.enabled_at, now() - interval '23 hours')
  CROSS JOIN LATERAL (
    SELECT m.sender, m.sent_at, m.metadata
    FROM public.conversation_messages m
    WHERE m.conversation_id = c.id AND m.message_type IS DISTINCT FROM 'note'
    ORDER BY m.sent_at DESC
    LIMIT 1
  ) m
  WHERE s.mode <> 'off'
    AND c.channel IN ('email', 'whatsapp')
    AND c.source IN ('gmail', 'whatsapp_cloud_api')
    AND c.status <> 'done'
    -- A teammate is already looking after this guest.
    AND c.handled_by NOT LIKE '%@%'
    AND m.sender = 'customer'
    AND m.metadata ->> 'ai' IS NULL
    AND m.metadata ->> 'auto' IS NULL
    AND m.sent_at > greatest(s.enabled_at, now() - interval '23 hours')
    AND m.sent_at <= now() - make_interval(mins => CASE s.mode WHEN 'auto' THEN s.delay_minutes ELSE 0 END)
  ORDER BY m.sent_at
$$;
REVOKE ALL ON FUNCTION public.inbox_ai_due() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.inbox_ai_due() TO service_role;

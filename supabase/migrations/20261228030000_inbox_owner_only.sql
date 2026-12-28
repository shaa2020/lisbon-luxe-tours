-- Automatic emails (login codes, password resets, newsletters) are for the owner only.
CREATE POLICY "Automatic mail is for the owner" ON public.conversations
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (
    coalesce(source, '') NOT IN ('gmail:auto', 'gmail:other')
    OR authz.has_min_role((SELECT auth.uid()), 'owner'::app_role)
  );

CREATE POLICY "Automatic mail is for the owner" ON public.conversation_messages
  AS RESTRICTIVE FOR ALL TO authenticated
  USING (
    authz.has_min_role((SELECT auth.uid()), 'owner'::app_role)
    OR (
      metadata ->> 'auto' IS NULL
      AND EXISTS (SELECT 1 FROM public.conversations c WHERE c.id = conversation_id)
    )
  );

CREATE INDEX IF NOT EXISTS conversations_recent
  ON public.conversations (last_message_at DESC NULLS LAST);

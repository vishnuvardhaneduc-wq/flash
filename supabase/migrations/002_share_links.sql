-- Migration: Create share_links table for FR-008 Share Live Journey
CREATE TABLE IF NOT EXISTS public.share_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash TEXT UNIQUE NOT NULL,
  train_number TEXT NOT NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_share_links_token_hash ON public.share_links (token_hash);
CREATE INDEX IF NOT EXISTS idx_share_links_train_number ON public.share_links (train_number);

ALTER TABLE public.share_links ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can read active share links by token_hash" ON public.share_links;
CREATE POLICY "Anyone can read active share links by token_hash" ON public.share_links
  FOR SELECT USING (revoked_at IS NULL AND expires_at > NOW());

DROP POLICY IF EXISTS "Anyone can create share links" ON public.share_links;
CREATE POLICY "Anyone can create share links" ON public.share_links
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "Owners can revoke own share links" ON public.share_links;
CREATE POLICY "Owners can revoke own share links" ON public.share_links
  FOR UPDATE USING (auth.uid() = user_id OR user_id IS NULL);

GRANT SELECT, INSERT, UPDATE ON TABLE public.share_links TO authenticated, anon, service_role;

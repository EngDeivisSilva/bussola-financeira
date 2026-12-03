CREATE TABLE public.pluggy_connections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE,
  item_id UUID NOT NULL UNIQUE,
  connector_id INTEGER,
  institution_name TEXT,
  environment TEXT NOT NULL DEFAULT 'sandbox' CHECK (environment = 'sandbox'),
  status TEXT NOT NULL DEFAULT 'syncing',
  last_synced_at TIMESTAMPTZ,
  last_status_checked_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT ON public.pluggy_connections TO authenticated;
GRANT ALL ON public.pluggy_connections TO service_role;

ALTER TABLE public.pluggy_connections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read their own Pluggy connection"
ON public.pluggy_connections
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

ALTER TABLE public.conversations
ADD COLUMN data_source TEXT NOT NULL DEFAULT 'plaid_demo';

ALTER TABLE public.conversations
ADD CONSTRAINT conversations_data_source_check
CHECK (data_source IN ('plaid_demo', 'pluggy'));

CREATE INDEX conversations_user_source_updated_idx
ON public.conversations (user_id, data_source, updated_at DESC);

COMMENT ON COLUMN public.conversations.data_source IS 'Fonte exclusiva da conversa: plaid_demo para a amostra local Plaid ou pluggy para a conexão Pluggy Sandbox do usuário.';
COMMENT ON COLUMN public.pluggy_connections.item_id IS 'Identificador opaco da conexão Pluggy; gravação e alteração exclusivas pelo backend após validar clientUserId e propriedade.';
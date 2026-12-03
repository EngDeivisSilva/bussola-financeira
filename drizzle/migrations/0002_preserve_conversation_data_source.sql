CREATE OR REPLACE FUNCTION public.prevent_conversation_data_source_change()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.data_source IS DISTINCT FROM OLD.data_source THEN
    RAISE EXCEPTION 'A origem de dados de uma conversa não pode ser alterada.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER conversations_preserve_data_source
BEFORE UPDATE OF data_source ON public.conversations
FOR EACH ROW
EXECUTE FUNCTION public.prevent_conversation_data_source_change();
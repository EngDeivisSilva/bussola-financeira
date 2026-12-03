REVOKE ALL ON TABLE public.pluggy_connections FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.pluggy_connections TO authenticated;
GRANT ALL ON public.pluggy_connections TO service_role;
CREATE OR REPLACE FUNCTION public.get_pureflex_demo_state()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
  SELECT state
  FROM public.pureflex_demo_state
  WHERE id = 'global';
$$;

REVOKE ALL ON FUNCTION public.get_pureflex_demo_state() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_pureflex_demo_state() TO service_role;

NOTIFY pgrst, 'reload schema';

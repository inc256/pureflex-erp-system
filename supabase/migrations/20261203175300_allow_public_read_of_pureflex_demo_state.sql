REVOKE ALL ON FUNCTION public.get_pureflex_demo_state() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_pureflex_demo_state() TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';

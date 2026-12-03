GRANT EXECUTE ON FUNCTION public.replace_pureflex_demo_records(jsonb, jsonb)
  TO anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.set_pureflex_demo_preference(text, jsonb)
  TO anon, authenticated, service_role;

NOTIFY pgrst, 'reload schema';

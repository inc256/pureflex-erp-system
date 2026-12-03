ALTER TABLE public.pureflex_demo_state ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.pureflex_demo_state FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.pureflex_demo_state TO service_role;

INSERT INTO public.pureflex_demo_state (id)
VALUES ('global')
ON CONFLICT (id) DO NOTHING;

CREATE OR REPLACE FUNCTION public.replace_pureflex_demo_records(
  p_records jsonb,
  p_comments jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  UPDATE public.pureflex_demo_state
  SET state = jsonb_set(
    jsonb_set(
      COALESCE(state, '{}'::jsonb),
      '{recordsByModule}',
      p_records,
      true
    ),
    '{projectCommentsById}',
    p_comments,
    true
  ),
  updated_at = now()
  WHERE id = 'global';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pureflex demo state row is missing';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_pureflex_demo_preference(
  p_key text,
  p_payload jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF p_key IS NULL OR length(p_key) = 0 OR length(p_key) > 256 THEN
    RAISE EXCEPTION 'Invalid Pureflex demo preference key';
  END IF;

  UPDATE public.pureflex_demo_state
  SET state = CASE
    WHEN p_payload IS NULL THEN jsonb_set(
      COALESCE(state, '{}'::jsonb),
      '{preferences}',
      COALESCE(state -> 'preferences', '{}'::jsonb) - p_key,
      true
    )
    ELSE jsonb_set(
      jsonb_set(
        COALESCE(state, '{}'::jsonb),
        '{preferences}',
        COALESCE(state -> 'preferences', '{}'::jsonb),
        true
      ),
      ARRAY['preferences', p_key],
      p_payload,
      true
    )
  END,
  updated_at = now()
  WHERE id = 'global';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pureflex demo state row is missing';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.replace_pureflex_demo_state(p_state jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  IF jsonb_typeof(p_state) IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_state -> 'recordsByModule') IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_state -> 'projectCommentsById') IS DISTINCT FROM 'object'
    OR jsonb_typeof(p_state -> 'preferences') IS DISTINCT FROM 'object'
  THEN
    RAISE EXCEPTION 'Invalid Pureflex demo state';
  END IF;

  UPDATE public.pureflex_demo_state
  SET state = p_state,
      updated_at = now()
  WHERE id = 'global';

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pureflex demo state row is missing';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.replace_pureflex_demo_records(jsonb, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_pureflex_demo_preference(text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.replace_pureflex_demo_state(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.replace_pureflex_demo_records(jsonb, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_pureflex_demo_preference(text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.replace_pureflex_demo_state(jsonb) TO service_role;

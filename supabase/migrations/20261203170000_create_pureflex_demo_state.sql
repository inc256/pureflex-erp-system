CREATE TABLE IF NOT EXISTS public.pureflex_demo_state (
  id text PRIMARY KEY DEFAULT 'global' CHECK (id = 'global'),
  state jsonb NOT NULL DEFAULT jsonb_build_object(
    'recordsByModule', '{}'::jsonb,
    'projectCommentsById', '{}'::jsonb,
    'preferences', '{}'::jsonb
  ),
  updated_at timestamptz NOT NULL DEFAULT now()
);

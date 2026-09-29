CREATE TABLE user_ajustes (
  user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  valores jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

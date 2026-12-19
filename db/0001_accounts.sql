CREATE TABLE game_user (
  id text PRIMARY KEY,
  name text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 22),
  email text NOT NULL UNIQUE,
  email_verified boolean NOT NULL DEFAULT false,
  image text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE game_session (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES game_user(id) ON DELETE CASCADE,
  token text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  ip_address text,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX game_session_user_idx ON game_session(user_id);

CREATE TABLE game_account (
  id text PRIMARY KEY,
  user_id text NOT NULL REFERENCES game_user(id) ON DELETE CASCADE,
  account_id text NOT NULL,
  provider_id text NOT NULL,
  password text,
  access_token text,
  refresh_token text,
  id_token text,
  access_token_expires_at timestamptz,
  refresh_token_expires_at timestamptz,
  scope text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT game_account_provider_id UNIQUE(provider_id, account_id)
);
CREATE INDEX game_account_user_idx ON game_account(user_id);

CREATE TABLE game_verification (
  id text PRIMARY KEY,
  identifier text NOT NULL,
  value text NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX game_verification_identifier_idx ON game_verification(identifier);

-- A team can have multiple winners. Each account gets at most one win per match.
CREATE TABLE game_win (
  match_id uuid NOT NULL,
  user_id text NOT NULL REFERENCES game_user(id) ON DELETE CASCADE,
  fighter text NOT NULL,
  won_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(match_id, user_id)
);
CREATE INDEX game_win_period_idx ON game_win(won_at, user_id);

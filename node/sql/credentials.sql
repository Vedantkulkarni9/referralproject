-- Run against the referral_auth database. Profile details remain in MongoDB.
CREATE TABLE IF NOT EXISTS user_credentials (
  profile_id VARCHAR(24) PRIMARY KEY CHECK (profile_id ~ '^[a-f0-9]{24}$'),
  email TEXT NOT NULL UNIQUE CHECK (email = lower(btrim(email))),
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

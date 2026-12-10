CREATE TABLE access_codes (
 code_hash TEXT PRIMARY KEY,
 activated_at INTEGER,
 recovery_hash TEXT UNIQUE,
 session_hash TEXT UNIQUE,
 session_until INTEGER,
 revoked_at INTEGER
);
CREATE TABLE access_limits (bucket TEXT PRIMARY KEY, attempts INTEGER NOT NULL);

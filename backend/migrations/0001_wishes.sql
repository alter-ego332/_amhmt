-- Private data: accessible only from the Worker binding or the owner's D1 account.
CREATE TABLE wishes (
  seq INTEGER PRIMARY KEY AUTOINCREMENT,
  id TEXT NOT NULL UNIQUE,
  request_id TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 80),
  wish TEXT NOT NULL CHECK(length(wish) BETWEEN 1 AND 2000),
  created_at TEXT NOT NULL
);

-- Only short-lived keyed hashes, never raw IP addresses or wish contents.
CREATE TABLE rate_limits (
  bucket TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  count INTEGER NOT NULL
);
CREATE INDEX rate_expiry ON rate_limits(window_start);

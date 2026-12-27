-- larper67 ledger — 0002 stage 2A (ADDITIVE ONLY; schema 0001 is the frozen seam)
-- Adds: admin kill-switch state, single-use SIWE nonces, task list index.

CREATE TABLE admin_state (
  k TEXT PRIMARY KEY,
  v TEXT NOT NULL,
  updated_at INTEGER NOT NULL,
  updated_by TEXT NOT NULL DEFAULT ''
);

CREATE TABLE nonces (
  nonce TEXT PRIMARY KEY,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX idx_nonces_expires ON nonces(expires_at);

CREATE INDEX idx_tasks_created ON tasks(created_at DESC);

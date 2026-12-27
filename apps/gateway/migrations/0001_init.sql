-- larper67 ledger — schema 0001 (FROZEN SEAM — additive migrations only; gateway lane is sole owner)

CREATE TABLE agents (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  address TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL DEFAULT 'demo',
  erc8004_token_id TEXT,
  registration_tx TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE receipts (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL DEFAULT 'x402',
  payer TEXT NOT NULL,
  pay_to TEXT NOT NULL,
  asset TEXT NOT NULL,
  amount TEXT NOT NULL,
  network TEXT NOT NULL,
  tx_hash TEXT,
  route TEXT NOT NULL,
  status TEXT NOT NULL,
  task_id TEXT,
  agent_id TEXT,
  created_at INTEGER NOT NULL,
  settled_at INTEGER
);
CREATE INDEX idx_receipts_created ON receipts(created_at DESC);
CREATE INDEX idx_receipts_tx ON receipts(tx_hash);

CREATE TABLE tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_usd TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open',
  kind TEXT NOT NULL DEFAULT 'digital',
  created_by TEXT NOT NULL,
  claimed_by TEXT,
  receipt_id TEXT,
  proof_id TEXT,
  escrow_id TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX idx_tasks_status ON tasks(status);

CREATE TABLE proofs (
  id TEXT PRIMARY KEY,
  task_id TEXT NOT NULL,
  sha256 TEXT NOT NULL,
  r2_key TEXT NOT NULL,
  mime TEXT NOT NULL,
  gps_lat REAL,
  gps_lon REAL,
  note TEXT,
  submitted_by TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_proofs_task ON proofs(task_id);

CREATE TABLE policy_rules (
  agent_id TEXT PRIMARY KEY,
  max_per_tx TEXT NOT NULL,
  max_per_day TEXT NOT NULL,
  allowed_recipients TEXT,
  allowed_routes TEXT,
  active_hours TEXT,
  enabled INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL
);

CREATE TABLE events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  type TEXT NOT NULL,
  payload TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX idx_events_created ON events(created_at DESC);

CREATE TABLE sessions (
  id TEXT PRIMARY KEY,
  address TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);
CREATE INDEX idx_sessions_address ON sessions(address);

CREATE TABLE phase_flags (
  phase TEXT PRIMARY KEY,
  enabled INTEGER NOT NULL,
  gate TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

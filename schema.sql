-- Turso Schema for OmniDesk Multi-User
-- Run via: turso db shell <db-name> < schema.sql

-- Users table
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_email ON users(email);

-- API Keys (encrypted in production)
CREATE TABLE IF NOT EXISTS api_keys (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exchange TEXT NOT NULL,           -- 'binance', 'bybit', 'okx', etc.
  name TEXT NOT NULL,               -- User-friendly name
  encrypted_key TEXT NOT NULL,      -- AES-GCM encrypted
  encrypted_secret TEXT NOT NULL,   -- AES-GCM encrypted
  passphrase TEXT,                  -- For exchanges that need it (KuCoin, etc.)
  permissions TEXT DEFAULT 'read,trade', -- 'read', 'trade', 'withdraw'
  is_active INTEGER DEFAULT 1,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_api_keys_user ON api_keys(user_id);
CREATE INDEX IF NOT EXISTS idx_api_keys_active ON api_keys(user_id, is_active);

-- Trades
CREATE TABLE IF NOT EXISTS trades (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  api_key_id TEXT REFERENCES api_keys(id) ON DELETE SET NULL,
  symbol TEXT NOT NULL,              -- 'BTCUSDT', 'ETHUSDT', etc.
  side TEXT NOT NULL,                -- 'long' | 'short'
  qty REAL NOT NULL,
  price REAL NOT NULL,               -- Entry price
  exit_price REAL,                   -- Exit price (when closed)
  fee REAL DEFAULT 0,
  pnl REAL DEFAULT 0,               -- Realized PnL
  status TEXT DEFAULT 'open',        -- 'open', 'filled', 'cancelled', 'closed'
  strategy_id TEXT,                  -- Reference to strategy
  entry_time INTEGER NOT NULL,
  exit_time INTEGER,                 -- When position closed
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_trades_user ON trades(user_id);
CREATE INDEX IF NOT EXISTS idx_trades_status ON trades(user_id, status);
CREATE INDEX IF NOT EXISTS idx_trades_symbol ON trades(user_id, symbol);

-- Strategies (from Strategy Builder)
CREATE TABLE IF NOT EXISTS strategies (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  graph TEXT NOT NULL,              -- JSON string of StrategyGraph
  timeframe TEXT DEFAULT '15m',
  symbols TEXT DEFAULT '[]',        -- JSON array of symbols
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_strategies_user ON strategies(user_id);

-- Backtest Results
CREATE TABLE IF NOT EXISTS backtests (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  strategy_id TEXT REFERENCES strategies(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  config TEXT NOT NULL,             -- JSON string of BacktestConfig
  summary TEXT NOT NULL,            -- JSON string of BacktestSummary
  trades TEXT NOT NULL,             -- JSON array of trades
  equity_curve TEXT NOT NULL,       -- JSON array of [timestamp, equity]
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_backtests_user ON backtests(user_id);
CREATE INDEX IF NOT EXISTS idx_backtests_strategy ON backtests(strategy_id);

-- Sessions (optional - for server-side session store if needed)
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,         -- Hash of session token
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);

-- Settings per user
CREATE TABLE IF NOT EXISTS user_settings (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  settings TEXT NOT NULL,           -- JSON string of user preferences
  updated_at INTEGER NOT NULL
);

-- Audit log
CREATE TABLE IF NOT EXISTS audit_log (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action TEXT NOT NULL,             -- 'login', 'api_key_added', 'trade_placed', etc.
  details TEXT,                     -- JSON string
  ip TEXT,
  user_agent TEXT,
  created_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_log(user_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at);
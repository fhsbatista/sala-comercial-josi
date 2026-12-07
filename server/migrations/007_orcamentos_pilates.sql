CREATE TABLE IF NOT EXISTS orcamentos_pilates (
  id INTEGER PRIMARY KEY,
  nome TEXT NOT NULL,
  parametros_json TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_orcamentos_pilates_updated_at
  ON orcamentos_pilates (updated_at DESC);

CREATE TABLE IF NOT EXISTS serah_terima_pasien (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ruangan TEXT NOT NULL,
  no_rm TEXT NOT NULL,
  nama_pasien TEXT NOT NULL,
  tanggal_serah_terima TEXT NOT NULL,
  data_json TEXT NOT NULL,
  created_by TEXT,
  updated_by TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_serah_terima_pasien_ruangan_tanggal
  ON serah_terima_pasien (ruangan, tanggal_serah_terima DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_serah_terima_pasien_ruangan_no_rm
  ON serah_terima_pasien (ruangan, no_rm);

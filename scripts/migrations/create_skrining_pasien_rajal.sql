CREATE TABLE IF NOT EXISTS skrining_pasien_rajal (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ruangan TEXT NOT NULL,
  no_rm TEXT NOT NULL DEFAULT '',
  nama_pasien TEXT NOT NULL,
  tanggal TEXT NOT NULL,
  kategori TEXT NOT NULL,
  data_json TEXT NOT NULL,
  created_by TEXT,
  updated_by TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_skrining_pasien_rajal_ruangan_tanggal
  ON skrining_pasien_rajal (ruangan, tanggal DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_skrining_pasien_rajal_ruangan_nama
  ON skrining_pasien_rajal (ruangan, nama_pasien);

CREATE TABLE IF NOT EXISTS pasien_identitas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ruangan TEXT NOT NULL,
  no_rm TEXT NOT NULL,
  nama_pasien TEXT NOT NULL,
  jenis_kelamin TEXT NOT NULL DEFAULT '',
  tanggal_lahir TEXT NOT NULL DEFAULT '',
  alamat TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (ruangan, no_rm)
);

CREATE TABLE IF NOT EXISTS tanda_tangan_petugas (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ruangan TEXT NOT NULL,
  user_id INTEGER NOT NULL,
  nama_petugas TEXT NOT NULL,
  signature_data TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (ruangan, user_id)
);

CREATE TABLE IF NOT EXISTS tanda_tangan_petugas_public (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  ruangan TEXT NOT NULL,
  nama_petugas TEXT NOT NULL,
  nama_petugas_key TEXT NOT NULL,
  signature_data TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE (ruangan, nama_petugas_key)
);

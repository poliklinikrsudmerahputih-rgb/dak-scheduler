import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import nextEnv from "@next/env";
import { createClient } from "@libsql/client";

nextEnv.loadEnvConfig(process.cwd());

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const repositoryRoot = path.resolve(scriptDirectory, "..");
const databaseUrl = process.env.TURSO_DATABASE_URL;
const authToken = process.env.TURSO_AUTH_TOKEN;

if (!databaseUrl || !authToken) {
  console.error("TURSO_DATABASE_URL dan TURSO_AUTH_TOKEN harus tersedia.");
  process.exit(1);
}

const schemaPath = path.join(repositoryRoot, "scripts", "migrations", "create_skrining_pasien_rajal.sql");
const statements = fs.readFileSync(schemaPath, "utf8")
  .split(";")
  .map(statement => statement.trim())
  .filter(Boolean);
const client = createClient({ url: databaseUrl, authToken });

try {
  for (const statement of statements) {
    await client.execute(statement);
  }

  const screeningColumns = await client.execute("PRAGMA table_info('skrining_pasien_rajal')");
  const screeningColumnNames = new Set(screeningColumns.rows.map(column => String(column.name)));
  if (!screeningColumnNames.has("no_rm")) {
    await client.execute("ALTER TABLE skrining_pasien_rajal ADD COLUMN no_rm TEXT NOT NULL DEFAULT ''");
  }
  await client.execute(`CREATE INDEX IF NOT EXISTS idx_skrining_pasien_rajal_ruangan_no_rm
                        ON skrining_pasien_rajal (ruangan, no_rm)`);

  const columns = await client.execute("PRAGMA table_info('skrining_pasien_rajal')");
  const requiredColumns = ["id", "ruangan", "no_rm", "nama_pasien", "tanggal", "kategori", "data_json"];
  const existingColumns = new Set(columns.rows.map(column => String(column.name)));
  const missingColumns = requiredColumns.filter(column => !existingColumns.has(column));
  if (missingColumns.length > 0) {
    throw new Error(`Kolom wajib belum tersedia: ${missingColumns.join(", ")}`);
  }

  for (const [table, required] of [
    ["pasien_identitas", ["ruangan", "no_rm", "nama_pasien", "jenis_kelamin", "tanggal_lahir", "alamat"]],
    ["tanda_tangan_petugas", ["ruangan", "user_id", "nama_petugas", "signature_data"]],
    ["tanda_tangan_petugas_public", ["ruangan", "nama_petugas", "nama_petugas_key", "signature_data"]],
  ]) {
    const tableInfo = await client.execute(`PRAGMA table_info('${table}')`);
    const tableColumns = new Set(tableInfo.rows.map(column => String(column.name)));
    const missing = required.filter(column => !tableColumns.has(column));
    if (missing.length > 0) {
      throw new Error(`Kolom wajib belum tersedia pada ${table}: ${missing.join(", ")}`);
    }
  }

  const handoverTable = await client.execute(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'serah_terima_pasien' LIMIT 1"
  );
  if (handoverTable.rows.length > 0) {
    let lastId = 0;
    while (true) {
      const legacyRows = await client.execute({
        sql: `SELECT id, ruangan, no_rm, nama_pasien, data_json
              FROM serah_terima_pasien
              WHERE id > ?
              ORDER BY id
              LIMIT 250`,
        args: [lastId],
      });
      if (legacyRows.rows.length === 0) break;

      const identityQueries = [];
      for (const row of legacyRows.rows) {
        lastId = Number(row.id);
        let form;
        try {
          form = JSON.parse(String(row.data_json || "{}"));
        } catch {
          console.warn(`Melewati dokumen serah-terima ${lastId} dengan data identitas tidak valid.`);
          continue;
        }

        const ruangan = String(row.ruangan || "").trim().toUpperCase();
        const noRm = String(row.no_rm || "").trim().toLocaleUpperCase("id-ID");
        const namaPasien = String(row.nama_pasien || "").trim();
        if (!ruangan || !noRm || !namaPasien) continue;

        identityQueries.push({
          sql: `INSERT OR IGNORE INTO pasien_identitas
                  (ruangan, no_rm, nama_pasien, jenis_kelamin, tanggal_lahir, alamat)
                VALUES (?, ?, ?, ?, ?, ?)`,
          args: [
            ruangan,
            noRm,
            namaPasien,
            String(form.jenis_kelamin || "").trim(),
            String(form.tanggal_lahir || "").trim(),
            String(form.alamat || "").trim(),
          ],
        });
      }

      if (identityQueries.length > 0) await client.batch(identityQueries, "write");
    }
  }

  console.log("Tabel skrining, identitas pasien, tanda tangan petugas, dan indeks berhasil dibuat/diverifikasi.");
} catch (error) {
  console.error("Migrasi skrining pasien rawat jalan gagal:", error.message);
  process.exitCode = 1;
} finally {
  client.close();
}

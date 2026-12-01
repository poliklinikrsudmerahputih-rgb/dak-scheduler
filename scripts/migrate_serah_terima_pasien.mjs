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

const schemaPath = path.join(repositoryRoot, "scripts", "migrations", "create_serah_terima_pasien.sql");
const statements = fs.readFileSync(schemaPath, "utf8")
  .split(";")
  .map(statement => statement.trim())
  .filter(Boolean);
const client = createClient({ url: databaseUrl, authToken });

try {
  for (const statement of statements) {
    await client.execute(statement);
  }

  const columns = await client.execute("PRAGMA table_info('serah_terima_pasien')");
  const requiredColumns = ["id", "ruangan", "no_rm", "nama_pasien", "tanggal_serah_terima", "data_json"];
  const existingColumns = new Set(columns.rows.map(column => String(column.name)));
  const missingColumns = requiredColumns.filter(column => !existingColumns.has(column));
  if (missingColumns.length > 0) {
    throw new Error(`Kolom wajib belum tersedia: ${missingColumns.join(", ")}`);
  }

  console.log("Tabel serah_terima_pasien dan indeks berhasil dibuat/diverifikasi.");
} catch (error) {
  console.error("Migrasi serah terima pasien gagal:", error.message);
  process.exitCode = 1;
} finally {
  client.close();
}

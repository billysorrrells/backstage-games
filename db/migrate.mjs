import { createHash } from 'node:crypto';
import { readFile, readdir, realpath } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import pg from 'pg';

export async function migrate(connectionString) {
  if (!connectionString) throw new Error('Set MIGRATION_DATABASE_URL or DATABASE_URL before migrating.');
  const dir = new URL('./', import.meta.url);
  const files = (await readdir(dir)).filter(f => /^\d{4}_\w+\.sql$/.test(f)).sort();
  const client = new pg.Client({ connectionString, connectionTimeoutMillis: 5000 });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query("SET LOCAL lock_timeout = '10s'");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('comedy-combat:migrations'))");
    await client.query(`CREATE TABLE IF NOT EXISTS game_migration (
      name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now()
    )`);
    for (const file of files) {
      const sql = (await readFile(new URL(file, dir), 'utf8')).replaceAll('\r\n', '\n');
      const checksum = createHash('sha256').update(sql).digest('hex');
      const { rows } = await client.query('SELECT checksum FROM game_migration WHERE name = $1', [file]);
      if (rows.length) {
        if (rows[0].checksum !== checksum) throw new Error('Already applied migration changed: ' + file);
        continue;
      }
      await client.query(sql);
      await client.query('INSERT INTO game_migration (name, checksum) VALUES ($1, $2)', [file, checksum]);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(await realpath(process.argv[1])).href) {
  await migrate(process.env.MIGRATION_DATABASE_URL || process.env.DATABASE_URL);
  console.log('Comedy Combat database is up to date.');
}

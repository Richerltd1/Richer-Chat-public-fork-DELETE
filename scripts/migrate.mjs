import { readFile, readdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import pg from 'pg';
const directory = new URL('../database/', import.meta.url);
const files = (await readdir(directory)).filter(f => /^\d{3}_.+\.sql$/.test(f)).sort();
const migrations = await Promise.all(files.map(async file => {
  const sql = await readFile(new URL(file, directory), 'utf8');
  return { file, sql, hash: createHash('sha256').update(sql).digest('hex') };
}));
if (!process.argv.includes('--apply')) {
  process.stdout.write('Dry-run only. No database connection has been opened.\n');
  for (const m of migrations) process.stdout.write(`${m.file} ${m.hash}\n`);
} else {
  const connectionString = process.env.MIGRATION_DATABASE_URL;
  if (process.env.ALLOW_DATABASE_MIGRATIONS !== '1' || !connectionString) {
    process.stderr.write('Refused: explicit migration permission and a separate migration connection are required.\n'); process.exitCode=1;
  } else {
    let pool,client;
    try {
      const parsed=new URL(connectionString);
      if (!['postgres:','postgresql:'].includes(parsed.protocol) || [...parsed.searchParams.keys()].some(k=>/^ssl/i.test(k)||k.toLowerCase()==='uselibpqcompat')) throw new Error('Invalid migration connection');
      const local=['localhost','127.0.0.1','[::1]'].includes(parsed.hostname);
      pool=new pg.Pool({connectionString,max:1,connectionTimeoutMillis:5000,ssl:local?false:{rejectUnauthorized:true}});
      client=await pool.connect();
      await client.query('BEGIN');
      await client.query('SELECT pg_advisory_xact_lock(817203618)');
      await client.query('CREATE TABLE IF NOT EXISTS public.richer_schema_migrations (name text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
      for (const m of migrations) {
        const old = (await client.query('SELECT checksum FROM public.richer_schema_migrations WHERE name=$1',[m.file])).rows[0];
        if (old && old.checksum!==m.hash) throw new Error('Migration checksum mismatch');
        if (old) continue;
        await client.query(m.sql);
        await client.query('INSERT INTO public.richer_schema_migrations(name,checksum) VALUES($1,$2)',[m.file,m.hash]);
        process.stdout.write(`Applied ${m.file}\n`);
      }
      await client.query('COMMIT');
    } catch {
      try{await client?.query('ROLLBACK');}catch{}
      process.stderr.write('Migration failed. Any open transaction was rolled back. Inspect the database privately; no credentials are logged.\n'); process.exitCode=1;
    } finally { client?.release(); await pool?.end(); }
  }
}

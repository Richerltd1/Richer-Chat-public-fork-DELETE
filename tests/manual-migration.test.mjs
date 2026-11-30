import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import { makeManualMigration } from '../scripts/manual-migration.mjs';

const source=await readFile(new URL('../database/001_foundation.sql',import.meta.url),'utf8');

test('manual migration is transactional and records the exact source checksum',async()=>{
  const db=new PGlite();
  try {
    await db.exec(makeManualMigration(source));
    const ledger=(await db.query('SELECT name,checksum FROM public.richer_schema_migrations')).rows;
    assert.deepEqual(ledger,[{name:'001_foundation.sql',checksum:createHash('sha256').update(source).digest('hex')}]);
    assert.equal(Number((await db.query("SELECT count(*) FROM pg_tables WHERE schemaname='app'")).rows[0].count),13);
    assert.equal(Number((await db.query('SELECT count(*) FROM app.contacts')).rows[0].count),0);
    assert.equal(Number((await db.query('SELECT count(*) FROM app.staff')).rows[0].count),0);
    const r=(await db.query("SELECT rolcanlogin,rolsuper,rolbypassrls,rolcreatedb,rolcreaterole FROM pg_roles WHERE rolname='richer_runtime'")).rows[0];
    assert.ok(Object.values(r).every(value=>value===false));
  } finally {await db.close();}
});

test('ledger revokes Supabase client defaults and enables RLS',async()=>{
  const db=new PGlite();
  try {
    await db.exec("CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon,authenticated,service_role;");
    await db.exec(makeManualMigration(source));
    assert.equal((await db.query("SELECT relrowsecurity FROM pg_class WHERE oid='public.richer_schema_migrations'::regclass")).rows[0].relrowsecurity,true);
    for (const role of ['anon','authenticated','service_role']) {
      const privileges=(await db.query("SELECT has_table_privilege($1,'public.richer_schema_migrations','SELECT') AS readable, has_table_privilege($1,'public.richer_schema_migrations','INSERT') AS writable",[role])).rows[0];
      assert.deepEqual(privileges,{readable:false,writable:false});
    }
  } finally {await db.close();}
});

test('reapplying manually refuses without deleting or changing the first installation',async()=>{
  const db=new PGlite();
  try {
    await db.exec(makeManualMigration(source));
    await assert.rejects(db.exec(makeManualMigration(source)),/Already recorded/);
    await db.exec('ROLLBACK');
    assert.equal(Number((await db.query('SELECT count(*) FROM public.richer_schema_migrations')).rows[0].count),1);
    assert.equal(Number((await db.query("SELECT count(*) FROM pg_tables WHERE schemaname='app'")).rows[0].count),13);
  } finally {await db.close();}
});

test('unsafe existing runtime roles abort and roll back schema creation',async()=>{
  const db=new PGlite();
  try {
    await db.exec('CREATE ROLE richer_runtime LOGIN');
    await assert.rejects(db.exec(makeManualMigration(source)),/unsafe privileges/);
    await db.exec('ROLLBACK');
    assert.equal((await db.query("SELECT to_regnamespace('app') IS NULL AS absent")).rows[0].absent,true);
    assert.equal((await db.query("SELECT to_regclass('public.richer_schema_migrations') IS NULL AS absent")).rows[0].absent,true);
  } finally {await db.close();}
});

test('an existing app schema is left unchanged',async()=>{
  const db=new PGlite();
  try {
    await db.exec('CREATE SCHEMA app; CREATE TABLE app.existing_data(id integer); INSERT INTO app.existing_data VALUES(42);');
    await assert.rejects(db.exec(makeManualMigration(source)),/app schema already exists/);
    await db.exec('ROLLBACK');
    assert.equal((await db.query('SELECT id FROM app.existing_data')).rows[0].id,42);
  } finally {await db.close();}
});

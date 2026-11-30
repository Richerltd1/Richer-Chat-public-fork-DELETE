import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { loadConfig } from '../server/config.mjs';
test('default development mode is loopback-only and unconfigured',()=>{
  const c=loadConfig({}); assert.equal(c.host,'127.0.0.1'); assert.equal(c.configured,false); assert.equal(c.databaseUrl,null);
});
test('production cannot start without identity and database',()=>{
  assert.throws(()=>loadConfig({NODE_ENV:'production',PUBLIC_ORIGIN:'https://service.example.test'}));
});
test('identity endpoints cannot use HTTP, credentials or arbitrary query strings',()=>{
  for (const issuer of ['http://identity.example.test','https://user:password@identity.example.test','https://identity.example.test?token=example'])
    assert.throws(()=>loadConfig({AUTH_ISSUER:issuer}));
});
test('production cannot disable database certificate verification',()=>{
  assert.throws(()=>loadConfig({NODE_ENV:'production',PUBLIC_ORIGIN:'https://service.example.test',DATABASE_SSL_REQUIRED:'false'}));
});
test('DB connection URLs cannot override TLS verification settings',()=>{
  for (const query of ['sslmode=disable','sslmode=no-verify','sslrootcert=example','uselibpqcompat=true'])
    assert.throws(()=>loadConfig({DATABASE_URL:`postgresql://runtime:example@db.example.test/richer?${query}`}));
});
test('migration planning never requires or opens a DB connection',()=>{
  const r=spawnSync(process.execPath,['scripts/migrate.mjs'],{encoding:'utf8',env:{...process.env,MIGRATION_DATABASE_URL:'not-a-real-url'}});
  assert.equal(r.status,0); assert.match(r.stdout,/Dry-run only/); assert.match(r.stdout,/001_foundation.sql/);
});
test('migration apply refuses to run without an explicit gate',()=>{
  const r=spawnSync(process.execPath,['scripts/migrate.mjs','--apply'],{encoding:'utf8',env:{...process.env,ALLOW_DATABASE_MIGRATIONS:'0',MIGRATION_DATABASE_URL:''}});
  assert.equal(r.status,1); assert.match(r.stderr,/Refused/);
});

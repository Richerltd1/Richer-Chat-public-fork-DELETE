import { before,after,test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fixture,IDS } from './fixture.mjs';
let f; before(async()=>{f=await fixture();}); after(async()=>{await f?.close();});
test('all customer-bearing tables have RLS enabled',async()=>{
  const r=await f.db.query(`SELECT relname,relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='app' AND c.relkind='r'`);
  assert.equal(r.rows.length,13); assert.ok(r.rows.every(row=>row.relrowsecurity));
});
test('empty request context cannot see contacts or conversations',async()=>{
  assert.equal((await f.db.query('SELECT * FROM app.contacts')).rows.length,0);
  assert.equal((await f.db.query('SELECT * FROM app.conversations')).rows.length,0);
});
test('RLS remains effective even when a query omits a workspace filter',async()=>{
  const p=await f.principal('agent-1');
  const rows=await f.repository.transaction(p,async c=>(await c.query('SELECT id FROM app.contacts')).rows);
  assert.deepEqual(rows.map(x=>x.id),[IDS.contact]);
  assert.equal((await f.db.query('SELECT * FROM app.contacts')).rows.length,0);
});
test('runtime role cannot promote staff or enable a channel',async()=>{
  const p=await f.principal('agent-1');
  await assert.rejects(f.repository.transaction(p,c=>c.query("UPDATE app.staff SET role='manager' WHERE id=$1",[p.id])));
  await assert.rejects(f.repository.transaction(p,c=>c.query('UPDATE app.channels SET enabled=true')));
  assert.equal((await f.principal('agent-1')).role,'agent');
});
test('runtime role cannot insert an outgoing message or enqueue delivery',async()=>{
  const p=await f.principal('manager');
  await assert.rejects(f.repository.transaction(p,c=>c.query(`INSERT INTO app.messages(workspace_id,conversation_id,author_id,kind,body,delivery_status) VALUES($1,$2,$3,'outgoing','not sent','queued')`,[p.workspaceId,IDS.conversation,p.id])));
  await assert.rejects(f.repository.transaction(p,c=>c.query('SELECT * FROM app.outbox')));
});
test('cross-workspace contact/channel foreign keys are rejected',async()=>{
  await assert.rejects(f.asOwner(db=>db.query('INSERT INTO app.conversations(workspace_id,contact_id,channel_id,subject) VALUES($1,$2,$3,$4)',[IDS.workspace,IDS.otherContact,IDS.gmail,'invalid test'])));
});
test('audit is append-only and agent cannot read it',async()=>{
  const manager=await f.principal('manager');
  await f.repository.addNote(manager,IDS.conversation,{body:'fictional internal test note',idempotencyKey:randomUUID()});
  const rows=await f.repository.auditList(manager); assert.equal(rows.length,1);
  const agent=await f.principal('agent-1'); assert.equal((await f.repository.auditList(agent)).length,0);
  await assert.rejects(f.asOwner(db=>db.query('UPDATE app.audit_logs SET action=$1',['changed'])));
  await assert.rejects(f.asOwner(db=>db.query('DELETE FROM app.audit_logs')));
});
test('repository refuses owner/superuser credentials as runtime credentials',async()=>{
  assert.equal(await f.repository.ready(),true);
  await f.db.exec('RESET ROLE'); try {assert.equal(await f.repository.ready(),false);}finally{await f.db.exec('SET ROLE richer_runtime');}
});

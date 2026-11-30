import { before,after,test } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { fixture,IDS } from './fixture.mjs';
import { buildApp } from '../server/app.mjs';
import { loadConfig } from '../server/config.mjs';
let f; before(async()=>{f=await fixture();}); after(async()=>{await f?.close();});

test('health does not imply readiness or live delivery',async()=>{
  const bare=await buildApp({config:loadConfig({})});
  assert.equal((await bare.inject('/health')).statusCode,200);
  assert.equal((await bare.inject('/health')).json().liveDelivery,false);
  assert.equal((await bare.inject('/ready')).statusCode,503);
  assert.equal((await bare.inject('/api/me')).statusCode,503); await bare.close();
});
test('valid identity and a non-owner runtime role make the configured test API ready',async()=>{
  assert.equal((await f.app.inject('/ready')).statusCode,200);
  const r=await f.app.inject({url:'/api/me',headers:await f.headers()});
  assert.equal(r.statusCode,200); assert.equal(r.json().role,'manager');
});
test('protected data rejects missing or malformed authorization',async()=>{
  assert.equal((await f.app.inject('/api/conversations')).statusCode,401);
  assert.equal((await f.app.inject({url:'/api/me',headers:{authorization:'Bearer not-a-jwt'}})).statusCode,401);
});
test('wrong issuer, audience and expired tokens are rejected',async()=>{
  for (const overrides of [{issuer:'https://other.example.test'},{audience:'another-app'},{expiration:'-1h'}]) {
    const token=await f.token('manager',{},overrides);
    assert.equal((await f.app.inject({url:'/api/me',headers:{authorization:`Bearer ${token}`}})).statusCode,401);
  }
});
test('an unknown but correctly signed identity cannot self-register',async()=>{
  assert.equal((await f.app.inject({url:'/api/me',headers:await f.headers('unknown-person')})).statusCode,403);
  assert.equal((await f.app.inject({method:'POST',url:'/api/signup',headers:await f.headers(),payload:{role:'manager'}})).statusCode,404);
});
test('agent role is read from the DB; token and header role spoofing do not work',async()=>{
  const h=await f.headers('agent-1',{role:'manager',workspaceId:IDS.otherWorkspace}); h['x-role']='manager';
  assert.equal((await f.app.inject({url:'/api/me',headers:h})).json().role,'agent');
  assert.equal((await f.app.inject({url:'/api/admin/channels',headers:h})).statusCode,403);
  assert.equal((await f.app.inject({url:'/api/admin/audit',headers:h})).statusCode,403);
});
test('staff list is workspace-scoped and does not expose identity subjects',async()=>{
  const r=await f.app.inject({url:'/api/staff',headers:await f.headers('agent-1')});
  assert.equal(r.statusCode,200); assert.equal(r.json().items.length,3);
  assert.ok(r.json().items.every(x=>!Object.hasOwn(x,'auth_subject')));
});
test('conversation list is paginated and contains only this workspace and full phone field',async()=>{
  const r=await f.app.inject({url:'/api/conversations?limit=10&offset=0',headers:await f.headers('agent-1')});
  assert.equal(r.statusCode,200); assert.equal(r.json().total,1); assert.equal(r.json().items[0].phone,'+12025550100');
  assert.equal(r.json().items[0].id,IDS.conversation);
});
test('invalid pagination and unknown query fields are rejected',async()=>{
  for (const url of ['/api/conversations?limit=1000','/api/conversations?offset=-1','/api/conversations?workspaceId=anything'])
    assert.equal((await f.app.inject({url,headers:await f.headers()})).statusCode,400);
});
test('cross-workspace IDs return 404 for contacts and conversations',async()=>{
  for (const path of [`contacts/${IDS.otherContact}`,`conversations/${IDS.otherConversation}`]) {
    assert.equal((await f.app.inject({url:`/api/${path}`,headers:await f.headers('agent-1')})).statusCode,404);
  }
  const c=await f.app.inject({url:`/api/contacts/${IDS.contact}`,headers:await f.headers()});
  assert.equal(c.json().phone,'+12025550100');
});
test('conversation patch checks version and records audit metadata without message content',async()=>{
  const h=await f.headers('agent-1');
  const before=(await f.app.inject({url:`/api/conversations/${IDS.conversation}`,headers:h})).json();
  const patch={method:'PATCH',url:`/api/conversations/${IDS.conversation}`,headers:h,payload:{version:before.version,status:'snoozed'}};
  const r=await f.app.inject(patch); assert.equal(r.statusCode,200); assert.equal(r.json().version,before.version+1);
  assert.equal((await f.app.inject(patch)).statusCode,409);
  const audit=await f.app.inject({url:'/api/admin/audit',headers:await f.headers()});
  assert.ok(audit.json().items.some(x=>x.action==='conversation.updated'));
});
test('cross-workspace assignee and extra role fields cannot be written',async()=>{
  const h=await f.headers(); const before=(await f.app.inject({url:`/api/conversations/${IDS.conversation}`,headers:h})).json();
  const r=await f.app.inject({method:'PATCH',url:`/api/conversations/${IDS.conversation}`,headers:h,payload:{version:before.version,assigneeId:IDS.outsider}});
  assert.equal(r.statusCode,400);
  assert.equal((await f.app.inject({method:'PATCH',url:`/api/conversations/${IDS.conversation}`,headers:h,payload:{version:before.version,status:'open',role:'manager'}})).statusCode,400);
});
test('internal notes are idempotent and never create external deliveries',async()=>{
  const h=await f.headers('agent-1'); const key=randomUUID();
  const request={method:'POST',url:`/api/conversations/${IDS.conversation}/notes`,headers:h,payload:{body:'Test-only internal note',idempotencyKey:key}};
  const a=await f.app.inject(request),b=await f.app.inject(request);
  assert.equal(a.statusCode,201); assert.equal(b.statusCode,201); assert.equal(a.json().id,b.json().id);
  assert.equal(a.json().deliveryStatus,'internal'); assert.equal(b.json().duplicate,true);
  const detail=(await f.app.inject({url:`/api/conversations/${IDS.conversation}`,headers:h})).json();
  assert.equal(detail.messages.length,1); assert.equal(detail.messages[0].kind,'note');
  const outbox=await f.asOwner(db=>db.query('SELECT count(*) AS count FROM app.outbox'));
  assert.equal(Number(outbox.rows[0].count),0);
  const conflict=await f.app.inject({...request,payload:{...request.payload,body:'Different body'}});
  assert.equal(conflict.statusCode,409);
});
test('note API rejects delivery status or author chosen by the client',async()=>{
  const h=await f.headers();
  const r=await f.app.inject({method:'POST',url:`/api/conversations/${IDS.conversation}/notes`,headers:h,payload:{body:'test',idempotencyKey:randomUUID(),deliveryStatus:'sent',authorId:IDS.manager}});
  assert.equal(r.statusCode,400);
});
test('mutating requests from another browser origin are rejected',async()=>{
  const h={...await f.headers(),origin:'https://untrusted.example.test'};
  assert.equal((await f.app.inject({method:'POST',url:`/api/conversations/${IDS.conversation}/notes`,headers:h,payload:{body:'test',idempotencyKey:randomUUID()}})).statusCode,403);
});
test('transaction rolls back a conversation update if its audit insert fails',async()=>{
  const h=await f.headers(); const before=(await f.app.inject({url:`/api/conversations/${IDS.conversation}`,headers:h})).json();
  const original=f.repository.audit; f.repository.audit=async()=>{throw new Error('simulated private database failure');};
  try {
    const r=await f.app.inject({method:'PATCH',url:`/api/conversations/${IDS.conversation}`,headers:h,payload:{version:before.version,status:'resolved'}});
    assert.equal(r.statusCode,503); assert.equal(r.json().error,'SERVICE_UNAVAILABLE');
    assert.ok(!r.body.includes('simulated'));
  } finally { f.repository.audit=original; }
  const after=(await f.app.inject({url:`/api/conversations/${IDS.conversation}`,headers:h})).json();
  assert.equal(after.version,before.version); assert.equal(after.status,before.status);
});
test('disabled staff loses API access even with a valid unexpired token',async()=>{
  const h=await f.headers('agent-2');
  await f.asOwner(db=>db.query('UPDATE app.staff SET active=false WHERE id=$1',[IDS.agent2]));
  try { assert.equal((await f.app.inject({url:'/api/me',headers:h})).statusCode,403); }
  finally { await f.asOwner(db=>db.query('UPDATE app.staff SET active=true WHERE id=$1',[IDS.agent2])); }
});
test('only manager can read channels; all channels remain disabled',async()=>{
  const r=await f.app.inject({url:'/api/admin/channels',headers:await f.headers()});
  assert.equal(r.statusCode,200); assert.equal(r.json().items.length,2); assert.ok(r.json().items.every(c=>!c.enabled));
  assert.equal(r.json().liveDelivery,false);
});
test('no live channel, webhook, outbound-send or AI route exists',async()=>{
  for (const path of ['/api/send','/api/webhooks/whatsapp','/api/webhooks/gmail','/api/ai/reply','/api/admin/channels/enable'])
    assert.equal((await f.app.inject({method:'POST',url:path,headers:await f.headers(),payload:{}})).statusCode,404);
});
test('sensitive responses have security headers and no-store caching',async()=>{
  const r=await f.app.inject({url:'/api/me',headers:await f.headers()});
  assert.equal(r.headers['cache-control'],'no-store'); assert.equal(r.headers['x-content-type-options'],'nosniff');
  assert.ok(r.headers['content-security-policy'].includes("default-src 'none'"));
});
test('rate limiting rejects a request burst without any configured data source',async()=>{
  const bare=await buildApp({config:loadConfig({})}); let limited=false;
  for(let i=0;i<125;i++){const r=await bare.inject('/health');if(r.statusCode===429){limited=true;break;}}
  assert.ok(limited); await bare.close();
});

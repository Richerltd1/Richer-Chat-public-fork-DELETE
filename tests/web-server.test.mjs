import {before,after,test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildApp} from '../server/app.mjs';
import {loadConfig} from '../server/config.mjs';
import {fixture,IDS} from './fixture.mjs';
import '../scripts/build-web.mjs';

const authSettings={SUPABASE_URL:'https://project.supabase.co',SUPABASE_PUBLISHABLE_KEY:'sb_publishable_example0123456789',AUTH_ISSUER:'https://project.supabase.co/auth/v1',AUTH_JWKS_URL:'https://project.supabase.co/auth/v1/.well-known/jwks.json',AUTH_AUDIENCE:'authenticated'};
test('browser auth rejects secret/legacy keys, mixed projects and missing settings',()=>{
  for(const settings of [
    {...authSettings,SUPABASE_PUBLISHABLE_KEY:'sb_secret_DO_NOT_EXPOSE'},
    {...authSettings,SUPABASE_PUBLISHABLE_KEY:'eyJlegacy-admin-token'},
    {...authSettings,AUTH_ISSUER:'https://other.supabase.co/auth/v1'},
    {...authSettings,AUTH_AUDIENCE:'another-audience'},
    {...authSettings,SUPABASE_URL:'https://project.supabase.co/extra'},
    {...authSettings,SUPABASE_PUBLISHABLE_KEY:''},
  ])assert.throws(()=>loadConfig(settings));
  assert.equal(loadConfig(authSettings).supabaseUrl,authSettings.SUPABASE_URL);
});
test('unconfigured login serves a real local UI but cannot expose auth configuration',async()=>{
  const app=await buildApp({config:loadConfig({})});
  try{
    const html=await app.inject('/');assert.equal(html.statusCode,200);assert.match(html.body,/lang="he" dir="rtl"/);
    assert.match(html.headers['content-security-policy'],/script-src 'self'/);assert.ok(!html.headers['content-security-policy'].includes('unsafe-inline'));
    assert.equal(html.headers['cache-control'],'no-store');assert.equal(html.headers['referrer-policy'],'no-referrer');
    assert.deepEqual((await app.inject('/client-config')).json(),{enabled:false,liveDelivery:false,auth:null});
    assert.equal((await app.inject('/assets/app.mjs')).statusCode,200);
    for(const path of ['/.env','/server/config.mjs','/web/auth.mjs','/.runtime/staff-plan.json','/assets/../.env'])assert.notEqual((await app.inject(path)).statusCode,200);
  }finally{await app.close();}
});
test('public config only exposes a publishable key when the DB runtime is safe',async()=>{
  const config={...loadConfig(authSettings),configured:true,databaseUrl:'postgresql://runtime:private-example@db.invalid/service'};
  const app=await buildApp({config,repository:{ready:async()=>true},verifyToken:async()=>{}});
  try{
    const response=await app.inject('/client-config');assert.equal(response.json().enabled,true);
    assert.deepEqual(response.json().auth,{url:authSettings.SUPABASE_URL,publishableKey:authSettings.SUPABASE_PUBLISHABLE_KEY});
    assert.ok(!response.body.includes('private-example'));assert.ok(!response.body.includes('databaseUrl'));
  }finally{await app.close();}
  const unsafe=await buildApp({config,repository:{ready:async()=>false},verifyToken:async()=>{}});
  try{assert.equal((await unsafe.inject('/client-config')).json().auth,null);}finally{await unsafe.close();}
});
test('web source never persists credentials or implements public signup',async()=>{
  const auth=await readFile(new URL('../web/auth.mjs',import.meta.url),'utf8');
  const app=await readFile(new URL('../web/app.mjs',import.meta.url),'utf8');
  assert.match(auth,/persistSession:false/);assert.ok(!/localStorage|sessionStorage|indexedDB|\.signUp\(/.test(auth+app));
  assert.ok(!/@gmail\.com\b/i.test(app));assert.ok(!app.includes('staff-plan.json'));
});

let f;before(async()=>{f=await fixture();});after(async()=>{await f?.close();});
test('threads show the latest messages and authenticated paging retrieves older ones',async()=>{
  await f.asOwner(db=>db.query(`INSERT INTO app.messages(id,workspace_id,conversation_id,kind,body,delivery_status,created_at)
    SELECT gen_random_uuid(),$1,$2,'incoming','Synthetic message '||n,'received','2026-01-01T00:00:00Z'::timestamptz+(n||' seconds')::interval FROM generate_series(1,205) n`,[IDS.workspace,IDS.conversation]));
  const headers=await f.headers('agent-1');
  const detail=(await f.app.inject({url:`/api/conversations/${IDS.conversation}`,headers})).json();
  assert.equal(detail.messages.length,200);assert.equal(detail.messages[0].body,'Synthetic message 6');
  assert.equal(detail.messages.at(-1).body,'Synthetic message 205');assert.equal(detail.messagesPage.offset,5);assert.equal(detail.messagesPage.hasOlder,true);
  const older=await f.app.inject({url:`/api/conversations/${IDS.conversation}/messages?offset=0&limit=5`,headers});
  assert.equal(older.statusCode,200);assert.equal(older.json().items[0].body,'Synthetic message 1');assert.equal(older.json().items.at(-1).body,'Synthetic message 5');
  assert.equal(older.json().total,205);assert.equal(older.json().hasMore,true);
});
test('message paging cannot bypass identity, workspace isolation or pagination limits',async()=>{
  assert.equal((await f.app.inject(`/api/conversations/${IDS.conversation}/messages`)).statusCode,401);
  const headers=await f.headers('agent-1');
  assert.equal((await f.app.inject({url:`/api/conversations/${IDS.otherConversation}/messages`,headers})).statusCode,404);
  assert.equal((await f.app.inject({url:`/api/conversations/${IDS.conversation}/messages?limit=500`,headers})).statusCode,400);
  assert.equal((await f.app.inject({url:`/api/conversations/${IDS.conversation}/messages?status=open`,headers})).statusCode,400);
});

import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { Repository } from '../server/repository.mjs';
import { createTokenVerifier } from '../server/auth.mjs';
import { buildApp } from '../server/app.mjs';

export const IDS = {
  workspace:'11111111-1111-4111-8111-111111111111', otherWorkspace:'22222222-2222-4222-8222-222222222222',
  manager:'10000000-0000-4000-8000-000000000001', agent1:'10000000-0000-4000-8000-000000000002', agent2:'10000000-0000-4000-8000-000000000003', outsider:'10000000-0000-4000-8000-000000000004',
  contact:'20000000-0000-4000-8000-000000000001', otherContact:'20000000-0000-4000-8000-000000000002',
  gmail:'30000000-0000-4000-8000-000000000001', whatsapp:'30000000-0000-4000-8000-000000000002', otherChannel:'30000000-0000-4000-8000-000000000003',
  conversation:'40000000-0000-4000-8000-000000000001', otherConversation:'40000000-0000-4000-8000-000000000002',
};
export const ISSUER='https://identity.example.test';
export async function fixture() {
  const db=new PGlite();
  await db.exec(await readFile(new URL('../database/001_foundation.sql',import.meta.url),'utf8'));
  await db.query('INSERT INTO app.workspaces(id,name) VALUES($1,$2),($3,$4)',[IDS.workspace,'Richer test only',IDS.otherWorkspace,'Isolation test only']);
  for (const [id,workspace,subject,name,role] of [
    [IDS.manager,IDS.workspace,'manager','מנהל לדוגמה','manager'],
    [IDS.agent1,IDS.workspace,'agent-1','נציג לדוגמה 1','agent'],
    [IDS.agent2,IDS.workspace,'agent-2','נציג לדוגמה 2','agent'],
    [IDS.outsider,IDS.otherWorkspace,'outsider','משתמש בדיקת בידוד','agent'],
  ]) await db.query('INSERT INTO app.staff(id,workspace_id,auth_issuer,auth_subject,display_name,role) VALUES($1,$2,$3,$4,$5,$6)',[id,workspace,ISSUER,subject,name,role]);
  for (const [id,workspace,kind] of [[IDS.gmail,IDS.workspace,'gmail'],[IDS.whatsapp,IDS.workspace,'whatsapp'],[IDS.otherChannel,IDS.otherWorkspace,'gmail']]) {
    await db.query('INSERT INTO app.channels(id,workspace_id,kind,display_name) VALUES($1,$2,$3,$4)',[id,workspace,kind,'Test channel only']);
  }
  // NANP 202-555-0100/0101 are fictional examples, not real customer numbers.
  for (const [id,workspace,phone] of [[IDS.contact,IDS.workspace,'+12025550100'],[IDS.otherContact,IDS.otherWorkspace,'+12025550101']]) {
    await db.query('INSERT INTO app.contacts(id,workspace_id,display_name,email,phone_e164) VALUES($1,$2,$3,$4,$5)',[id,workspace,'לקוח בדיקה דמיוני','fiction@example.test',phone]);
  }
  for (const [id,workspace,contact,channel] of [[IDS.conversation,IDS.workspace,IDS.contact,IDS.gmail],[IDS.otherConversation,IDS.otherWorkspace,IDS.otherContact,IDS.otherChannel]]) {
    await db.query('INSERT INTO app.conversations(id,workspace_id,contact_id,channel_id,subject) VALUES($1,$2,$3,$4,$5)',[id,workspace,contact,channel,'Test conversation only']);
  }
  await db.exec('SET ROLE richer_runtime');
  const pool={connect:async()=>({query:(...args)=>db.query(...args),release(){}}),end:async()=>{}};
  const repository=new Repository(pool);
  const {privateKey,publicKey}=await generateKeyPair('ES256');
  const jwk=await exportJWK(publicKey); jwk.kid='test-signing-key';
  const config={mode:'test',configured:true,publicOrigin:'http://127.0.0.1:3001'};
  const verifyToken=createTokenVerifier({issuer:ISSUER,audience:'richer-service-desk',keyResolver:createLocalJWKSet({keys:[jwk]})});
  const token=async(subject,extra={},overrides={})=>new SignJWT(extra).setProtectedHeader({alg:'ES256',kid:jwk.kid}).setSubject(subject)
    .setIssuer(overrides.issuer||ISSUER).setAudience(overrides.audience||'richer-service-desk').setIssuedAt().setExpirationTime(overrides.expiration||'1h').sign(privateKey);
  const app=await buildApp({config,repository,verifyToken});
  const headers=async(subject='manager',extra={})=>({authorization:`Bearer ${await token(subject,extra)}`});
  const principal=subject=>repository.resolvePrincipal({issuer:ISSUER,subject});
  async function asOwner(fn) { await db.exec('RESET ROLE'); try{return await fn(db);}finally{await db.exec('SET ROLE richer_runtime');} }
  return {db,pool,app,repository,token,headers,principal,asOwner,close:async()=>{await app.close();await db.close();}};
}

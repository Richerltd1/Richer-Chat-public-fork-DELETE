import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createStaffAuth} from '../web/auth.mjs';
import {createAPI,APIError,safeText} from '../web/api.mjs';

function fakeAuth({loginError=null,logoutError=null,logoutThrows=false}={}) {
  const calls={},session={access_token:'test-only-signed-token'};
  let callback;
  const client={auth:{
    signInWithPassword:async credentials=>{calls.credentials=credentials;return {data:{session},error:loginError};},
    getSession:async()=>({data:{session},error:null}),
    signOut:async options=>{calls.logout=options;if(logoutThrows)throw new Error('private provider detail');return {error:logoutError};},
    onAuthStateChange:fn=>{callback=fn;return {data:{subscription:{unsubscribe(){calls.unsubscribed=true;}}}};},
  }};
  const factory=(url,key,options)=>{calls.config={url,key,options};return client;};
  const auth=createStaffAuth({url:'https://project.supabase.co',publishableKey:'sb_publishable_example_only'},factory);
  return {auth,calls,event:event=>callback?.(event)};
}

test('staff authentication disables persisted sessions and URL-token detection',()=>{
  const f=fakeAuth();
  assert.deepEqual(f.calls.config.options.auth,{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false});
});
test('password sign-in normalizes email without modifying the password',async()=>{
  const f=fakeAuth();await f.auth.signIn(' Agent@Example.test ',' example password ');
  assert.deepEqual(f.calls.credentials,{email:'agent@example.test',password:' example password '});
});
test('provider login details are never exposed in a login error',async()=>{
  const f=fakeAuth({loginError:{message:'account-private-information'}});
  await assert.rejects(f.auth.signIn('agent@example.test','example'),{message:'LOGIN_FAILED'});
});
test('local logout blocks token use even if the provider is unavailable',async()=>{
  for(const options of [{logoutError:{message:'offline'}},{logoutThrows:true}]){
    const f=fakeAuth(options);assert.ok(await f.auth.accessToken());
    assert.equal(await f.auth.signOut(),false);assert.equal(await f.auth.accessToken(),null);
    assert.deepEqual(f.calls.logout,{scope:'local'});
  }
});
test('signed-out events clear app state asynchronously, not within the auth lock',async()=>{
  const f=fakeAuth();let notified=false;const unsubscribe=f.auth.onSignedOut(()=>{notified=true;});
  f.event('SIGNED_OUT');assert.equal(notified,false);await new Promise(resolve=>queueMicrotask(resolve));
  assert.equal(notified,true);assert.equal(await f.auth.accessToken(),null);unsubscribe();assert.equal(f.calls.unsubscribed,true);
});
test('API tokens travel in headers only and never use browser cookies',async()=>{
  let observed;
  const api=createAPI({getToken:async()=>'test-token',fetcher:async(path,options)=>{observed={path,options};return Response.json({ok:true});}});
  await api('/api/conversations/example/notes',{method:'POST',body:{body:'private note'}});
  assert.equal(observed.path,'/api/conversations/example/notes');assert.equal(observed.options.headers.Authorization,'Bearer test-token');
  assert.equal(observed.options.credentials,'omit');assert.equal(observed.options.redirect,'error');assert.equal(observed.options.cache,'no-store');
  assert.ok(!observed.options.body.includes('test-token'));
});
test('API refuses external URLs and missing identities before making a request',async()=>{
  let calls=0;const api=createAPI({getToken:async()=>null,fetcher:async()=>{calls++;}});
  for(const path of ['https://untrusted.example/api/me','//untrusted.example/api/me','/api/../health','/api/me#token','/api/\\external'])await assert.rejects(api(path));
  await assert.rejects(api('/api/me'),e=>e instanceof APIError&&e.status===401);assert.equal(calls,0);
});
test('API errors preserve status without exposing response text or stack traces',async()=>{
  const api=createAPI({getToken:async()=>'test',fetcher:async()=>new Response('private SQL error',{status:503})});
  await assert.rejects(api('/api/me'),e=>e.status===503&&e.message==='INVALID_RESPONSE');
});
test('network failures become a safe retryable API error',async()=>{
  const api=createAPI({getToken:async()=>'test',fetcher:async()=>{throw new Error('private network detail');}});
  await assert.rejects(api('/api/me'),e=>e.status===0&&e.message==='NETWORK_ERROR');
});
test('customer and note text are escaped before any HTML template rendering',()=>{
  assert.equal(safeText('<img src=x onerror="alert(1)"> & \' '),'&lt;img src=x onerror=&quot;alert(1)&quot;&gt; &amp; &#39; ');
});

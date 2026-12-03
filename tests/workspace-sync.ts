import assert from 'node:assert/strict';
import {activateWorkspace,closeWorkspace,workspaceStorage,flushWorkspace,renameWorkspaceStudent,syncStatus} from '../src/account/storage';
const original=globalThis.fetch;let fail=0,revision=2;const owners:string[]=[];
let entries:Record<string,string>={'careeros.v1':'A', 'careeros.radar.types.v2:maya%20rao':'[]'};
globalThis.fetch=async (_url,init)=>{const owner=new Headers(init?.headers).get('x-workspace-owner');assert.equal(owner,'owner-A');owners.push(owner);if(fail)return new Response(null,{status:fail});const parsed=JSON.parse(String(init?.body));assert.equal(parsed.revision,revision);entries=parsed.entries;return Response.json({revision:++revision});};
try {
  activateWorkspace('owner-A',entries,revision);renameWorkspaceStudent('Maya Rao','Maya Chen');workspaceStorage.setItem('careeros.extras.v2','{"savedIdeas":["hello"]}');await flushWorkspace();assert.equal(syncStatus(),'saved');assert.equal(entries['careeros.radar.types.v2:maya%20chen'],'[]');assert.equal(entries['careeros.radar.types.v2:maya%20rao'],undefined);
  workspaceStorage.setItem('careeros.v1','B');fail=503;await assert.rejects(flushWorkspace());assert.equal(syncStatus(),'offline');fail=0;await flushWorkspace();assert.equal(entries['careeros.v1'],'B');
  workspaceStorage.setItem('careeros.v1','C');fail=409;await assert.rejects(flushWorkspace());assert.equal(syncStatus(),'conflict');assert.equal(entries['careeros.v1'],'B');const requests=owners.length;await assert.rejects(flushWorkspace());assert.equal(owners.length,requests);
  closeWorkspace('owner-A');activateWorkspace('owner-B',{},0);assert.equal(workspaceStorage.getItem('careeros.v1'),null);assert.equal(workspaceStorage.getItem('careeros.extras.v2'),null);closeWorkspace('owner-A');workspaceStorage.setItem('careeros.setup.v1','draft');assert.equal(workspaceStorage.getItem('careeros.setup.v1'),'draft');
  console.log('PASS: authenticated workspace revisions, rename preservation, network retry, conflict refusal and account isolation.');
} finally {closeWorkspace();globalThis.fetch=original;}

// Exercise the browser request contract as well as the server tests: real same-origin
// JSON logout and explicit ownership make embedded Preview/stale tabs predictable.
const {accountApi}=await import('../src/account/account-api');
const user={id:'client-A',email:'test@example.invalid',username:'client_test',avatar:'tide'};
const seen:string[]=[];
try {
  let authenticated=false;
  globalThis.fetch=async(url,init)=>{const route=String(url).split('/').pop();const h=new Headers(init?.headers);seen.push(String(route));assert.equal(init?.credentials,'same-origin');if(route==='profile'||route==='logout'){assert.equal(h.get('x-workspace-owner'),user.id);assert.equal(h.get('content-type'),'application/json');}if(route==='logout'){assert.deepEqual(JSON.parse(String(init?.body)),{});return Response.json({user:null});}if(route==='login'||route==='register')authenticated=true;return Response.json({user:route==='session'&&!authenticated?null:user});};
  assert.equal((await accountApi.session()).user,null);await accountApi.login({email:user.email,password:'test-only-password'});await accountApi.register({email:user.email,username:user.username,password:'test-only-password'});await accountApi.updateProfile({username:user.username,avatar:user.avatar},user.id);await accountApi.logout(user.id);assert.deepEqual(seen,['session','login','session','register','session','profile','logout']);
  console.log('PASS: account client registration/login, owner-bound profile updates and JSON sign out.');
} finally {globalThis.fetch=original;}

// Registration feedback must distinguish a gateway rejection, a duplicate and an
// account-service outage without exposing untrusted backend body contents.
try {
  for (const [status, expected] of [[403, /official site/i],[409, /already in use/i],[503, /temporarily unavailable/i]] as const) {
    globalThis.fetch=async()=>new Response('private server diagnostic',{status});
    await assert.rejects(accountApi.register({username:'client_test',email:'auth@example.invalid',password:'test-only-password'}),(e:Error)=>expected.test(e.message)&&!e.message.includes('private server diagnostic'));
  }
  globalThis.fetch = async () => Response.json({code:'CAREEROS_ORIGIN_REJECTED', error:'private server diagnostic'}, {status:403});
  await assert.rejects(accountApi.login({email:'client@example.invalid',password:'test-only-password'}), (e:Error) => /page address was not accepted/i.test(e.message) && !e.message.includes('private server diagnostic'));
  console.log('PASS: actionable account error messages for origin, duplicates, and service outages.');
} finally {globalThis.fetch=original;}

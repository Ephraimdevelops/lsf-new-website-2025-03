import test from 'node:test';
import assert from 'node:assert/strict';
import {loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const {WebsiteChatClient,WEBSITE_CONSENT,WEBSITE_SESSION_KEY,WEBSITE_CONSENT_KEY}=loadHandlerModule('src/lib/websiteAi/client.ts');
const later=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return{promise,resolve,reject};};
function setup(options={}){
 const data=new Map(),calls=[],storage={getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value),removeItem:key=>data.delete(key)};let ids=0;
 const session={capability:'a'.repeat(64),expiresAt:Date.now()+3600000,consentVersion:WEBSITE_CONSENT};
 const actions={start:async args=>{calls.push({method:'start',args});return options.start?options.start(args):session;},ask:async args=>{calls.push({method:'ask',args:structuredClone(args)});return options.ask?options.ask(args):{status:'complete',reply:'TEST ONLY reply',cited:[]};},clear:async args=>{calls.push({method:'clear',args});return options.clear?options.clear(args):{cleared:true};}};
 return{data,calls,storage,session,actions,client:new WebsiteChatClient(actions,storage,()=>`test-request-${++ids}`)};
}
test('no guest session or question is created without explicit consent',async()=>{const s=setup();assert.equal((await s.client.send('TEST ONLY question','sw',false)).status,'consent_required');assert.equal(s.calls.length,0);});
test('older processing consent and capability are not silently reused after the approved notice changes',async()=>{
 const s=setup(),{hasWebsiteConsent,saveWebsiteConsent}=loadHandlerModule('src/lib/websiteAi/client.ts');
 s.data.set(WEBSITE_CONSENT_KEY,'haki-website-ai-v1');s.data.set(WEBSITE_SESSION_KEY,JSON.stringify({...s.session,capability:'b'.repeat(64),consentVersion:'haki-website-ai-v1'}));
 const client=new WebsiteChatClient(s.actions,s.storage,()=> 'new-consent-request');assert.equal(hasWebsiteConsent(s.storage),false);assert.equal(client.hasSession,false);
 assert.equal((await client.send('TEST ONLY question','en',hasWebsiteConsent(s.storage))).status,'consent_required');assert.equal(s.calls.length,0);
 saveWebsiteConsent(s.storage);assert.equal(hasWebsiteConsent(s.storage),true);assert.equal((await client.send('TEST ONLY question','en',true)).status,'complete');assert.equal(s.calls.filter(row=>row.method==='start').length,1);assert.equal(s.calls.find(row=>row.method==='ask').args.capability,s.session.capability);
});
test('a guest starts once, keeps only capability metadata in tab storage and sends no vendor thread or visitor identity',async()=>{
 const s=setup();await s.client.send('TEST ONLY PRIVATE QUESTION','sw',true);await s.client.send('TEST ONLY next question','sw',true);assert.equal(s.calls.filter(row=>row.method==='start').length,1);const stored=s.data.get(WEBSITE_SESSION_KEY);assert.ok(!stored.includes('PRIVATE QUESTION'));assert.ok(stored.includes(s.session.capability));assert.ok(s.calls.filter(row=>row.method==='ask').every(row=>!('threadId' in row.args)&&!('userId' in row.args)&&!('visitorId' in row.args)));
});
test('uncertain transport retries retain the identity and question; a different question cannot bypass the pending turn',async()=>{
 let failed=true;const s=setup({ask:()=>{if(failed){failed=false;throw Error('PRIVATE SDK DIAGNOSTIC');}return{status:'complete',reply:'TEST ONLY reply',cited:[]};}});assert.equal((await s.client.send('TEST ONLY question','en',true)).status,'transport_error');const recovered=await s.client.send('TEST ONLY different','en',true);assert.equal(recovered.status,'complete');assert.equal(recovered.recoveredQuestion,'TEST ONLY question');assert.equal(recovered.unsentMessage,'TEST ONLY different');const asks=s.calls.filter(row=>row.method==='ask');assert.deepEqual(asks[0].args,asks[1].args);await s.client.send('TEST ONLY different','en',true);assert.notEqual(s.calls.filter(row=>row.method==='ask')[2].args.requestId,asks[1].args.requestId);
});
test('pending replies retain the same receipt; authoritative failed replies require a fresh explicit attempt',async()=>{
 let count=0;const s=setup({ask:()=>({status:++count===1?'pending':'failed'})});assert.equal((await s.client.send('TEST ONLY question','en',true)).status,'pending');assert.equal((await s.client.send('TEST ONLY question','en',true)).status,'failed');await s.client.send('TEST ONLY question','en',true);const asks=s.calls.filter(row=>row.method==='ask');assert.equal(asks[0].args.requestId,asks[1].args.requestId);assert.notEqual(asks[1].args.requestId,asks[2].args.requestId);
});
test('synchronous duplicates make one request and disposal suppresses late delivery',async()=>{
 const wait=later(),s=setup({ask:()=>wait.promise});const first=s.client.send('TEST ONLY question','en',true);while(!s.calls.some(row=>row.method==='ask'))await Promise.resolve();assert.equal((await s.client.send('TEST ONLY question','en',true)).status,'busy');s.client.dispose();wait.resolve({status:'complete',reply:'TEST ONLY late answer',cited:[]});assert.equal((await first).status,'cancelled');assert.equal(s.calls.filter(row=>row.method==='ask').length,1);
});
test('clearing an in-flight chat removes the stored capability and prevents the late answer from reappearing',async()=>{
 const wait=later(),s=setup({ask:()=>wait.promise});s.data.set(WEBSITE_CONSENT_KEY,WEBSITE_CONSENT);const first=s.client.send('TEST ONLY question','en',true);while(!s.calls.some(row=>row.method==='ask'))await Promise.resolve();assert.equal((await s.client.clear()).status,'cleared');wait.resolve({status:'complete',reply:'TEST ONLY late answer',cited:[]});assert.equal((await first).status,'cancelled');assert.equal(s.data.has(WEBSITE_SESSION_KEY),false);assert.equal(s.data.has(WEBSITE_CONSENT_KEY),false);
});
test('clear during session creation waits for the new capability and clears it without sending the question',async()=>{
 const wait=later(),s=setup({start:()=>wait.promise});const first=s.client.send('TEST ONLY question','en',true),clearing=s.client.clear();wait.resolve(s.session);assert.equal((await clearing).status,'cleared');assert.equal((await first).status,'cancelled');assert.equal(s.calls.filter(row=>row.method==='ask').length,0);assert.equal(s.calls.filter(row=>row.method==='clear').length,1);
});
test('an uncertain clear keeps its capability for a safe retry, including a clear started during session creation',async()=>{
 let failed=true;const wait=later(),s=setup({start:()=>wait.promise,clear:()=>{if(failed){failed=false;throw Error('TEST ONLY interrupted clear');}return{cleared:true};}});const first=s.client.send('TEST ONLY question','en',true),clearing=s.client.clear();wait.resolve(s.session);assert.equal((await clearing).status,'transport_error');await first;assert.equal(s.client.hasSession,true);assert.ok(s.data.has(WEBSITE_SESSION_KEY));assert.equal((await s.client.clear()).status,'cleared');assert.equal(s.calls.filter(row=>row.method==='clear').length,2);
});
test('expired or ended sessions drop local credentials and do not silently submit a question into a fresh chat',async()=>{
 const s=setup({ask:()=>{throw{data:{code:'WEBSITE_SESSION_ENDED'}};}});assert.equal((await s.client.send('TEST ONLY question','en',true)).status,'expired');assert.equal(s.client.hasSession,false);assert.equal(s.data.has(WEBSITE_SESSION_KEY),false);assert.equal(s.calls.filter(row=>row.method==='start').length,1);
 const ended=setup({ask:()=>({status:'complete',reply:'TEST ONLY stopped',cited:[],ended:true})});await ended.client.send('stop AI','en',true);assert.equal(ended.client.hasSession,false);
});
test('an existing valid tab capability resumes without reissuing a session; malformed storage cannot become a capability',async()=>{
 const s=setup();s.data.set(WEBSITE_SESSION_KEY,JSON.stringify(s.session));const resumed=new WebsiteChatClient(s.actions,s.storage,()=> 'resume-test-id');await resumed.send('TEST ONLY question','en',true);assert.equal(s.calls[0].method,'ask');
 s.data.set(WEBSITE_SESSION_KEY,JSON.stringify({capability:'legacy-thread-id',expiresAt:123,consentVersion:WEBSITE_CONSENT}));const invalid=new WebsiteChatClient(s.actions,s.storage,()=> 'fresh-test-id');await invalid.send('TEST ONLY next','en',true);assert.equal(s.calls[1].method,'start');
});
test('blocked browser storage still allows an in-memory conversation and cleanup',async()=>{
 const s=setup(),blocked={getItem:()=>{throw Error('TEST ONLY storage disabled');},setItem:()=>{throw Error('TEST ONLY storage disabled');},removeItem:()=>{throw Error('TEST ONLY storage disabled');}};const client=new WebsiteChatClient(s.actions,blocked,()=> 'blocked-storage-id');assert.equal((await client.send('TEST ONLY question','en',true)).status,'complete');assert.equal((await client.clear()).status,'cleared');
});
test('an expired capability remains available only for explicit server cleanup, never another model question',async()=>{
 const s=setup({ask:()=>{throw{data:{code:'WEBSITE_SESSION_ENDED'}};}});assert.equal((await s.client.send('TEST ONLY question','en',true)).status,'expired');assert.equal(s.client.hasSession,false);assert.equal(s.client.needsCleanup,true);assert.equal((await s.client.send('TEST ONLY other question','en',true)).status,'expired');assert.equal(s.calls.filter(row=>row.method==='ask').length,1);await s.client.clear();assert.equal(s.calls.find(row=>row.method==='clear').args.capability,s.session.capability);assert.equal(s.client.needsCleanup,false);
});

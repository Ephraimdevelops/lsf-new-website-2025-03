import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {getFunctionName} from 'convex/server';
import {harness,loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const sessions=loadHandlerModule('convex/websiteSessions.ts'),actions=loadHandlerModule('convex/websiteAi.ts'),usage=loadHandlerModule('convex/aiUsage.ts'),corrections=loadHandlerModule('convex/aiCorrections.ts');
const digest=text=>createHash('sha256').update(text).digest('hex');
async function configured(fn){const values={WEBSITE_AI_ENABLED:'true',WEBSITE_AI_RETENTION_MINUTES:'60',WEBSITE_AI_MONTHLY_BUDGET_USD:'1',SAADA_MONTHLY_BUDGET_USD:'5',OPENAI_API_KEY:'test-not-a-real-key',SAADA_CHAT_MODEL:'gpt-4o'},old={};for(const [key,value]of Object.entries(values)){old[key]=process.env[key];process.env[key]=value;}try{return await fn();}finally{for(const key of Object.keys(values))if(old[key]===undefined)delete process.env[key];else process.env[key]=old[key];}}
async function setup(){const h=harness(),calls=[];const dispatch=async(ref,args)=>{const name=getFunctionName(ref);calls.push(name);const [module,method]=name.split(':');return h.invoke(loadHandlerModule('convex/'+module+'.ts')[method],args);};const ctx={runMutation:dispatch,runQuery:dispatch};const started=await actions.start._handler(ctx,{consentVersion:'haki-website-ai-v2',locale:'sw'});return{h,ctx,calls,...started};}
const question=(s,patch={})=>({capability:s.capability,requestId:'question-test-01',message:'Rasimu ni nini?',locale:'sw',consentVersion:'haki-website-ai-v2',...patch});
const claim=(s,patch={})=>({capabilityHash:digest(s.capability),requestId:'claim-test-01',payloadHash:'b'.repeat(64),question:'TEST ONLY question',locale:'sw',...patch});
test('approved notice cannot be paired with a longer lifetime or a guest allowance above one dollar',()=>configured(async()=>{
 const {websiteSessionConfig}=loadHandlerModule('convex/lib/websiteSession.ts');
 for(const minutes of ['30','61','1440']){process.env.WEBSITE_AI_RETENTION_MINUTES=minutes;assert.throws(()=>websiteSessionConfig(),/approved 60-minute/);}
 process.env.WEBSITE_AI_RETENTION_MINUTES='60';process.env.WEBSITE_AI_MONTHLY_BUDGET_USD='1.01';assert.throws(()=>websiteSessionConfig(),/guest allowance/);
 process.env.WEBSITE_AI_MONTHLY_BUDGET_USD='1';assert.equal(websiteSessionConfig().retentionMs,3600000);
}));
test('previous-consent sessions cannot replay old answers under the new notice and remain clearable',()=>configured(async()=>{
 const s=await setup();await actions.ask._handler(s.ctx,question(s));const session=(await s.h.db.query('website_ai_sessions').collect())[0];await s.h.db.patch(session._id,{consentVersion:'haki-website-ai-v1'});
 await assert.rejects(actions.ask._handler(s.ctx,question(s)),/unavailable/);
 delete process.env.WEBSITE_AI_ENABLED;await actions.clear._handler(s.ctx,{capability:s.capability});assert.equal((await s.h.db.query('website_ai_turns').collect()).length,0);
}));
test('guest setup fails closed without explicit enablement, retention and budgets; no beneficiary account is created',()=>configured(async()=>{
 const h=harness();delete process.env.WEBSITE_AI_ENABLED;await assert.rejects(actions.start._handler({runMutation:()=>{throw Error('must not write');}},{consentVersion:'haki-website-ai-v2',locale:'sw'}),/not enabled/);process.env.WEBSITE_AI_ENABLED='true';delete process.env.WEBSITE_AI_RETENTION_MINUTES;await assert.rejects(actions.start._handler({},{}),/lifetime/);process.env.WEBSITE_AI_RETENTION_MINUTES='60';delete process.env.WEBSITE_AI_MONTHLY_BUDGET_USD;await assert.rejects(actions.start._handler({},{}),/guest allowance/);
 assert.equal(h.records.size,0);
}));
test('a real guest action uses the shared vocabulary path without a model call, stores only a capability digest, and replays once',()=>configured(async()=>{
 const s=await setup();assert.match(s.capability,/^[a-f0-9]{64}$/);assert.equal((await s.h.db.query('users').collect()).length,0);assert.ok(!JSON.stringify([...s.h.records.values()]).includes(s.capability));
 const first=await actions.ask._handler(s.ctx,question(s));assert.equal(first.status,'complete');assert.match(first.reply,/rasimu/i);const before=structuredClone(s.h.records);assert.deepEqual(await actions.ask._handler(s.ctx,question(s)),first);assert.deepEqual(s.h.records,before);assert.equal((await s.h.db.query('website_ai_turns').collect()).length,1);assert.equal((await s.h.db.query('ai_usage_calls').collect()).length,0);
 await assert.rejects(actions.ask._handler(s.ctx,question(s,{message:'TEST ONLY different question'})),/retry must match/);
 assert.ok(!s.calls.some(name=>/caseManagement|legalHelp|socialMessaging:history|conversationMemory:/.test(name)));
}));
test('capabilities isolate conversation history and request identities; unknown capabilities cannot open or clear another guest session',()=>configured(async()=>{
 const a=await setup(),b=await actions.start._handler(a.ctx,{consentVersion:'haki-website-ai-v2',locale:'en'});await actions.ask._handler(a.ctx,question(a));
 await assert.rejects(actions.ask._handler(a.ctx,question(a,{capability:'0'.repeat(64)})),/unavailable/);
 await actions.clear._handler(a.ctx,{capability:'0'.repeat(64)});assert.equal((await a.h.db.query('website_ai_turns').collect()).length,1);
 const owned=await a.h.invoke(sessions.claim,{...claim(a),capabilityHash:digest(b.capability)});assert.equal(owned.status,'claimed');const context=await a.h.invoke(sessions.context,{turnId:owned.turnId});assert.deepEqual(context.history,[]);
}));
test('pending and stalled jobs do not launch a duplicate model attempt; a late result cannot replace the current turn',()=>configured(async()=>{
 const s=await setup(),first=await s.h.invoke(sessions.claim,claim(s));assert.equal(first.status,'claimed');assert.equal((await s.h.invoke(sessions.claim,claim(s))).status,'pending');assert.equal((await s.h.invoke(sessions.claim,claim(s,{requestId:'claim-test-02'}))).status,'busy');
 await s.h.db.patch(first.turnId,{createdAt:Date.now()-91000});const next=await s.h.invoke(sessions.claim,claim(s,{requestId:'claim-test-02'}));assert.equal(next.status,'claimed');await assert.rejects(s.h.invoke(sessions.finish,{turnId:first.turnId,reply:'TEST ONLY late result',locale:'sw',legal:false,references:[],cited:[]}),/unavailable/);assert.equal((await s.h.db.get(first.turnId)).status,'failed');
}));
test('clear works during shutdown, removes transcript/facts/reports, and prevents in-flight delivery',()=>configured(async()=>{
 const s=await setup(),turn=await s.h.invoke(sessions.claim,claim(s,{question:'TEST ONLY my name is Asha'}));await s.h.invoke(sessions.remember,{turnId:turn.turnId,field:'name',value:'Asha'});const session=(await s.h.db.query('website_ai_sessions').collect())[0],scope='website:'+session._id;
 await s.h.db.insert('ai_information_reports',{scope,statement:'TEST ONLY private report',referenceId:'test',status:'pending'});await s.h.db.insert('ai_reference_exposures',{scope,referenceId:'test'});delete process.env.WEBSITE_AI_ENABLED;
 await actions.clear._handler(s.ctx,{capability:s.capability});assert.equal((await s.h.db.query('website_ai_turns').collect()).length,0);assert.equal((await s.h.db.query('ai_information_reports').collect()).length,0);assert.deepEqual((await s.h.db.get(session._id)).facts,{});
 process.env.WEBSITE_AI_ENABLED='true';await assert.rejects(s.h.invoke(sessions.finish,{turnId:turn.turnId,reply:'TEST ONLY late result',locale:'sw',legal:false,references:[],cited:[]}),/unavailable/);await assert.rejects(s.h.invoke(sessions.claim,claim(s)),/unavailable/);
}));
test('expiry stops access before physical cleanup; purge touches only expired website scopes',()=>configured(async()=>{
 const s=await setup();await actions.ask._handler(s.ctx,question(s));const session=(await s.h.db.query('website_ai_sessions').collect())[0];const unrelated=await s.h.db.insert('ai_information_reports',{scope:'social:unrelated',statement:'TEST ONLY preserved report'});await s.h.db.patch(session._id,{expiresAt:Date.now()-1});await assert.rejects(actions.ask._handler(s.ctx,question(s)),/unavailable/);await s.h.invoke(sessions.purge);assert.equal(await s.h.db.get(session._id),null);assert.ok(await s.h.db.get(unrelated));assert.equal((await s.h.db.query('website_ai_turns').collect()).length,0);
}));
test('guest reservations share the main ledger and cannot exceed their own allowance or settle another turn’s call',()=>configured(async()=>{
 const s=await setup(),turn=await s.h.invoke(sessions.claim,claim(s));const request={turnId:turn.turnId,feature:'website_test',model:'gpt-4o',estimateMicroUsd:600000,priced:true};const id=await s.h.invoke(usage.reserveWebsite,request);const before=structuredClone(s.h.records);await assert.rejects(s.h.invoke(usage.reserveWebsite,request),/Website AI allowance/);assert.deepEqual(s.h.records,before);
 await assert.rejects(s.h.invoke(usage.settleWebsite,{turnId:'website_ai_turns:wrong',id,actualMicroUsd:100000}),/own|another|not found|Forbidden|access denied/i);
 await s.h.invoke(usage.settleWebsite,{turnId:turn.turnId,id,actualMicroUsd:100000,inputTokens:10,outputTokens:10});await s.h.invoke(usage.settleWebsite,{turnId:turn.turnId,id,actualMicroUsd:100000});
 const global=(await s.h.db.query('ai_usage_months').collect())[0],guest=(await s.h.db.query('website_ai_spend').collect())[0];assert.equal(global.committedMicroUsd,100000);assert.equal(guest.committedMicroUsd,100000);assert.equal(guest.reservedMicroUsd,0);
}));
test('legal evidence cannot be invented and unsupported citations fail closed',()=>configured(async()=>{
 const s=await setup(),turn=await s.h.invoke(sessions.claim,claim(s));const blocked=await s.h.invoke(sessions.finish,{turnId:turn.turnId,reply:'TEST ONLY invented legal answer',locale:'sw',legal:true,references:[],cited:[]});assert.notEqual(blocked.reply,'TEST ONLY invented legal answer');
 const next=await s.h.invoke(sessions.claim,claim(s,{requestId:'claim-test-02',payloadHash:'c'.repeat(64)}));await assert.rejects(s.h.invoke(sessions.finish,{turnId:next.turnId,reply:'TEST ONLY answer',locale:'sw',legal:false,references:[],cited:[{id:'service:invented',title:'TEST ONLY',kind:'directory'}]}),/matching retrieved evidence/);
}));
test('website correction reports require a reference actually shown in the same session',()=>configured(async()=>{
 const s=await setup(),turn=await s.h.invoke(sessions.claim,claim(s,{question:'TEST ONLY the number is wrong'}));await assert.rejects(s.h.invoke(corrections.reportProblem,{websiteTurnId:turn.turnId,referenceId:'service:somewhere-else',category:'wrong_contact'}),/shown|reference|references/i);
}));
test('cached directory answers are rechecked after a verified public service is withdrawn',()=>configured(async()=>{
 const s=await setup(),turn=await s.h.invoke(sessions.claim,claim(s));const id=await s.h.db.insert('justice_services',{name:'TEST ONLY office',active:true,visibility:'public',verificationStatus:'verified',servicePointType:'legal_aid_provider',nextReviewAt:Date.now()+3600000});const ref={id:'service:'+id,kind:'directory'};
 const first=await s.h.invoke(sessions.finish,{turnId:turn.turnId,reply:'TEST ONLY current office recommendation.',locale:'en',legal:false,references:[ref],cited:[{...ref,title:'TEST ONLY office'}]});assert.equal(first.reply,'TEST ONLY current office recommendation.');
 await s.h.db.patch(id,{active:false});const replay=await s.h.invoke(sessions.claim,claim(s));assert.notEqual(replay.reply,first.reply);assert.deepEqual(replay.cited,[]);
}));
test('ordinary guest generation uses only public context and settles the shared and guest spending ledgers',()=>configured(async()=>{
 const previousFetch=globalThis.fetch;let calls=0;const sent=[];
 globalThis.fetch=async(input,options)=>{
  const url=typeof input==='string'?input:input instanceof URL?input.href:input.url;assert.match(url,/^https:\/\/api\.openai\.com\//);calls++;const body=JSON.parse(options?.body??await input.text());sent.push(body);
  return new Response(JSON.stringify({id:'test-chat',object:'chat.completion',created:1,model:'gpt-4o',choices:[{index:0,message:{role:'assistant',content:JSON.stringify({reply:'Habari! Unaweza kuniambia unahitaji msaada gani?',kind:'greeting',escalate:false,sourceIds:[]})},finish_reason:'stop'}],usage:{prompt_tokens:10,completion_tokens:10,total_tokens:20}}),{headers:{'content-type':'application/json'}});
 };
 try{
  const s=await setup();await s.h.db.insert('cases',{summary:'TEST ONLY PRIVATE CASE MUST NOT ENTER GUEST CHAT'});const reply=await actions.ask._handler(s.ctx,question(s,{message:'Habari'}));assert.equal(reply.status,'complete');assert.equal(calls,1);assert.equal(sent[0].store,false);assert.ok(!JSON.stringify(sent).includes(s.capability));assert.ok(!JSON.stringify(sent).includes('PRIVATE CASE MUST NOT ENTER'));
  const tools=sent[0].tools??[];assert.ok(!tools.some(tool=>['my_cases','request_referral','submit_help_request'].includes(tool.function.name)));
  const receipt=(await s.h.db.query('ai_usage_calls').collect())[0];assert.equal(receipt.status,'settled');assert.match(receipt.ownerClerkId,/^website-turn:/);assert.equal((await s.h.db.query('ai_usage_months').collect())[0].committedMicroUsd,(await s.h.db.query('website_ai_spend').collect())[0].committedMicroUsd);
 }finally{globalThis.fetch=previousFetch;}
}));
test('forget removes prior narrative and saved facts while keeping replay tombstones so old requests cannot restore it',()=>configured(async()=>{
 const s=await setup();await actions.ask._handler(s.ctx,question(s));const before=(await s.h.db.query('website_ai_turns').collect()).length;
 const cleared=await actions.ask._handler(s.ctx,question(s,{requestId:'forget-test-01',message:'Forget everything',locale:'en'}));assert.equal(cleared.status,'complete');
 const rows=await s.h.db.query('website_ai_turns').collect();assert.equal(rows.length,before+1);assert.equal(rows.find(row=>row.requestId==='question-test-01').question,'[Conversation memory cleared]');assert.equal(rows.find(row=>row.requestId==='question-test-01').answer,undefined);
 const replay=await actions.ask._handler(s.ctx,question(s));assert.equal(replay.status,'failed');assert.equal((await s.h.db.query('website_ai_turns').collect()).length,rows.length);
}));
test('unpriced guest reservations fail without creating either spending ledger',()=>configured(async()=>{
 const s=await setup(),turn=await s.h.invoke(sessions.claim,claim(s));await assert.rejects(s.h.invoke(usage.reserveWebsite,{turnId:turn.turnId,feature:'website_test',model:'unknown-model',estimateMicroUsd:0,priced:false}),/cannot be bounded/);assert.equal((await s.h.db.query('ai_usage_months').collect()).length,0);assert.equal((await s.h.db.query('website_ai_spend').collect()).length,0);
}));
test('private case requests and explicit human requests do not call a model or pretend a handover was sent',()=>configured(async()=>{
 const s=await setup();for(const [requestId,message]of [['private-test-01','Check my case status'],['human-test-01','HUMAN']]){const reply=await actions.ask._handler(s.ctx,question(s,{requestId,message,locale:'en'}));assert.equal(reply.status,'complete');assert.match(reply.reply,/sign in|haven’t sent/);}
 assert.equal((await s.h.db.query('ai_usage_calls').collect()).length,0);
 const stopped=await actions.ask._handler(s.ctx,question(s,{requestId:'stop-test-01',message:'stop AI',locale:'en'}));assert.equal(stopped.ended,true);assert.equal((await s.h.db.query('website_ai_turns').collect()).length,0);await assert.rejects(actions.ask._handler(s.ctx,question(s)),/unavailable/);
}));
test('guest allowance cannot consume the entire configured shared AI budget',()=>configured(async()=>{
 process.env.WEBSITE_AI_MONTHLY_BUDGET_USD='5';await assert.rejects(setup(),/below the shared budget/);
}));
test('unsupported legal output is withheld rather than delivered or converted into automatic human handover',()=>configured(async()=>{
 const previousFetch=globalThis.fetch;
 globalThis.fetch=async()=>new Response(JSON.stringify({id:'test-chat',object:'chat.completion',created:1,model:'gpt-4o',choices:[{index:0,message:{role:'assistant',content:JSON.stringify({reply:'TEST ONLY UNSUPPORTED LAW: You must file within 30 days.',kind:'legal',escalate:false,sourceIds:[]})},finish_reason:'stop'}],usage:{prompt_tokens:10,completion_tokens:10,total_tokens:20}}),{headers:{'content-type':'application/json'}});
 try{const s=await setup();const reply=await actions.ask._handler(s.ctx,question(s,{requestId:'unsupported-test-01',message:'What is the legal deadline for wrongful dismissal?',locale:'en'}));assert.equal(reply.status,'complete');assert.doesNotMatch(reply.reply,/UNSUPPORTED LAW|30 days/);assert.deepEqual(reply.cited,[]);assert.match(reply.reply,/organise the facts|prepare questions/);assert.ok(!s.calls.some(name=>name.includes('helpExceptions')||name.includes('socialMessaging')));}finally{globalThis.fetch=previousFetch;}
}));
test('a wrong-contact report excludes a shown reference only in its guest conversation pending independent review',()=>configured(async()=>{
 const s=await setup(),first=await s.h.invoke(sessions.claim,claim(s));const id=await s.h.db.insert('justice_services',{name:'TEST ONLY office',active:true,visibility:'public',verificationStatus:'verified',servicePointType:'legal_aid_provider',nextReviewAt:Date.now()+3600000,phone:'+255717000001'});const ref={id:'service:'+id,kind:'directory',phone:'+255717000001'};
 await s.h.invoke(sessions.finish,{turnId:first.turnId,reply:'TEST ONLY office contact.',locale:'en',legal:false,references:[ref],cited:[{...ref,title:'TEST ONLY office'}]});
 const next=await s.h.invoke(sessions.claim,claim(s,{requestId:'report-test-01',payloadHash:'d'.repeat(64),question:'The number is wrong'}));const report=await s.h.invoke(corrections.captureFeedback,{websiteTurnId:next.turnId});assert.equal(report.recorded,true);const state=await s.h.invoke(corrections.getState,{websiteTurnId:next.turnId});assert.ok(state.excludedIds.includes(ref.id));assert.equal((await s.h.db.get(id)).active,true);assert.equal((await s.h.db.query('ai_information_reports').collect())[0].status,'pending');
 const other=await actions.start._handler(s.ctx,{consentVersion:'haki-website-ai-v2',locale:'en'}),otherTurn=await s.h.invoke(sessions.claim,{...claim(s),capabilityHash:digest(other.capability)});assert.ok(!(await s.h.invoke(corrections.getState,{websiteTurnId:otherTurn.turnId})).excludedIds.includes(ref.id));
}));
test('clearing one real capability preserves the other guest’s transcript and active session',()=>configured(async()=>{
 const s=await setup();await actions.ask._handler(s.ctx,question(s));const other=await actions.start._handler(s.ctx,{consentVersion:'haki-website-ai-v2',locale:'en'});await actions.ask._handler(s.ctx,question(s,{capability:other.capability}));await actions.clear._handler(s.ctx,{capability:other.capability});const replay=await actions.ask._handler(s.ctx,question(s));assert.equal(replay.status,'complete');assert.equal((await s.h.db.query('website_ai_turns').collect()).length,1);
}));

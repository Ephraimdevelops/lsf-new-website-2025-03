import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import {getFunctionName} from 'convex/server';
import {loadHandlerModule,harness} from './test-support/convex-handler-harness.mjs';
const {legalEvidenceDelivery}=loadHandlerModule('convex/lib/legalEvidenceDelivery.ts');
const chat=loadHandlerModule('convex/sara_chat.ts'),social=loadHandlerModule('convex/socialMessaging.ts');
const future=()=>Date.now()+3600000;
const reference=id=>({id,title:'TEST ONLY reviewed source',kind:'legal',url:'https://example.invalid/law'});
async function law(h,fields={}){return h.db.insert('documents',{title:'TEST ONLY',approvalStatus:'approved',sourceType:'legal_reference',reviewDueAt:future(),...fields});}
async function guide(h,fields={}){return h.db.insert('legal_guides',{titleEn:'TEST ONLY',titleSw:'TEST ONLY',status:'approved',reviewDueAt:future(),version:1,...fields});}
async function check(h,ids,options={}){return legalEvidenceDelivery(h,{references:ids.map(reference),scope:'app:test',...options});}
test('current approved legal sources and guides pass the final snapshot, while expired/withdrawn/retired/missing/institutional material fails',async()=>{
 const h=harness(),a=await law(h),b=await guide(h);
 assert.equal((await check(h,['law:'+a,'guide:'+b])).blocked,false);
 await h.db.patch(a,{approvalStatus:'withdrawn'});assert.deepEqual((await check(h,['law:'+a])).rejectedIds,['law:'+a]);
 await h.db.patch(b,{status:'retired'});assert.equal((await check(h,['guide:'+b])).blocked,true);
 for(const fields of [{approvalStatus:'pending'},{reviewDueAt:0},{sourceType:'lsf_knowledge'}]){const id=await law(h,fields);assert.equal((await check(h,['law:'+id])).blocked,true);}
 assert.equal((await check(h,['law:missing','guide:missing','unknown:source'])).blocked,true);
});
test('future review-date cutoffs are evaluated against the final check time, including equality',async()=>{
 const h=harness(),a=await law(h,{reviewDueAt:1234});assert.equal((await check(h,['law:'+a],{now:1233})).blocked,false);assert.equal((await check(h,['law:'+a],{now:1234})).blocked,true);
});
test('global suspension uses an exact reference lookup, including suspensions beyond the old global window',async()=>{
 const h=harness(),id=await law(h);for(let i=0;i<1001;i++)await h.db.insert('ai_reference_reviews',{referenceId:'other:'+i,suspended:true});await h.db.insert('ai_reference_reviews',{referenceId:'law:'+id,suspended:true});assert.equal((await check(h,['law:'+id])).blocked,true);
});
test('a report made during generation blocks that source in its own conversation, including a disputed answer’s related sources',async()=>{
 const h=harness(),id=await law(h);await h.db.insert('ai_information_reports',{scope:'app:test',referenceId:'answer:earlier',relatedIds:['law:'+id]});assert.equal((await check(h,['law:'+id])).blocked,true);assert.equal((await check(h,['law:'+id],{scope:'app:someone-else'})).blocked,false);
});
test('large correction histories and oversized source lists fail closed rather than forgetting older reports',async()=>{
 const h=harness(),id=await law(h);for(let i=0;i<101;i++)await h.db.insert('ai_information_reports',{scope:'app:test',referenceId:'other:'+i,relatedIds:[]});assert.equal((await check(h,['law:'+id])).blocked,true);assert.equal((await check(h,Array.from({length:101},(_,i)=>'law:'+i))).blocked,true);assert.equal((await check(h,['law:'+id],{scope:''})).blocked,true);
});
test('ordinary replies do not perform legal reads and a declared legal reply cannot omit all evidence',async()=>{
 const ctx={db:{query(){throw Error('Unexpected legal read');}}};assert.equal((await legalEvidenceDelivery(ctx,{references:[{id:'office:example',kind:'published'}],scope:'app:test'})).blocked,false);assert.equal((await legalEvidenceDelivery(ctx,{references:[],scope:'app:test',requireLegal:true})).blocked,true);
});
test('the actual app publication transaction withholds stale prose/citations, preserves independent action notices and records no stale shown reference',async()=>{
 const h=harness(),id=await law(h),message=await h.db.insert('sara_chats',{userId:'alice',role:'assistant',content:'',timestamp:1});await h.db.patch(id,{approvalStatus:'withdrawn'});
 const saved=await h.invoke(chat.updateMessage,{messageId:message,isDone:true,locale:'en',content:'OLD LEGAL CLAIM https://example.invalid/law',retrievedSources:[{documentId:id,title:'TEST ONLY'}],references:[reference('law:'+id)],evidenceIndependentContent:'Your unsent draft is ready for your review.\n\n::ACTION_CARD:{"id":"test-draft"}::'});
 assert.equal(saved.evidenceRejected,true);assert.doesNotMatch(saved.content,/OLD LEGAL CLAIM|https:/);assert.match(saved.content,/recheck a current source/);assert.match(saved.content,/unsent draft/);assert.ok(saved.content.includes('::ACTION_CARD:{"id":"test-draft"}::'));
 const row=await h.db.get(message);assert.equal(row.content,saved.content);assert.deepEqual(row.metadata.retrievedSources,[]);assert.equal(row.metadata.evidenceStatus,'withheld');assert.equal((await h.db.query('ai_reference_exposures').collect()).some(x=>x.referenceId==='law:'+id),false);
});
test('the actual app writer retains valid references and checks the correct account/conversation correction scope',async()=>{
 const h=harness(),id=await guide(h),conversation=await h.db.insert('sara_conversations',{userId:'alice'}),message=await h.db.insert('sara_chats',{userId:'alice',conversationId:conversation,role:'assistant',content:'',timestamp:1});
 const args={messageId:message,isDone:true,locale:'sw',content:'TEST ONLY approved answer',references:[reference('guide:'+id)]};
 assert.equal((await h.invoke(chat.updateMessage,args)).evidenceRejected,false);
 await h.db.insert('ai_information_reports',{scope:'app:'+JSON.stringify(['alice',conversation]),referenceId:'guide:'+id,relatedIds:[]});
 const result=await h.invoke(chat.updateMessage,args);assert.equal(result.evidenceRejected,true);assert.match(result.content,/Nahitaji kukagua/);
});
async function socialFixture(channel){
 const h=harness(),id=await law(h),c=await h.db.insert('social_conversations',{channel,account:'test-office',sender:'test-person',humanMode:false,consent:true,replyLocale:'sw',updatedAt:Date.now()}),message=await h.db.insert('social_messages',{channel,account:'test-office',sender:'test-person',eventId:'event',text:'Naomba msaada',sentAt:Date.now(),status:'drafting',replyLocale:'sw'});
 const finish=(extra={})=>h.invoke(social.finishDraft,{id:message,text:'TEST ONLY legal answer',kind:'legal',references:[reference('law:'+id)],legalEvidenceIds:['law:'+id],...extra});
 return{h,id,c,message,finish};
}
for(const channel of ['whatsapp','messenger','instagram'])test(`${channel}: a withdrawal after drafting replaces the send payload, clears sources and does not create human takeover`,async()=>{
 const f=await socialFixture(channel);await f.finish();assert.equal((await f.h.db.get(f.message)).approvedText,'TEST ONLY legal answer');await f.h.db.patch(f.id,{approvalStatus:'withdrawn'});
 const payload=await f.h.invoke(social.claimSend,{id:f.message});assert.match(payload.approvedText,/Nahitaji kukagua/);assert.doesNotMatch(payload.approvedText,/TEST ONLY legal answer|https:/);assert.deepEqual(payload.aiReferences,[]);assert.deepEqual(payload.aiLegalEvidenceIds,[]);assert.deepEqual(payload.aiSourceUrls,[]);assert.equal(payload.status,'sending');assert.equal(payload.escalationReason,undefined);assert.equal((await f.h.db.get(f.c)).humanMode,false);assert.equal(await f.h.invoke(social.claimSend,{id:f.message}),null);
 await f.h.invoke(social.finishSend,{id:f.message,outboundId:'test-send-only'});assert.equal((await f.h.db.get(f.message)).status,'sent');assert.equal((await f.h.db.query('ai_reference_exposures').collect()).some(x=>x.referenceId==='law:'+f.id),false);
});
test('an already retired guide is withheld before draft approval; unsupported replies stay with AI',async()=>{
 const f=await socialFixture('whatsapp'),g=await guide(f.h,{status:'retired'});await f.finish({references:[reference('guide:'+g)],legalEvidenceIds:['guide:'+g]});const row=await f.h.db.get(f.message);assert.equal(row.aiKind,'information');assert.equal(row.error,'AI answer withheld: source_evidence_changed');assert.match(row.approvedText,/Nahitaji kukagua/);assert.equal((await f.h.db.get(f.c)).humanMode,false);
});
test('a newly reported source and uncited legal context are both checked before a social send',async()=>{
 const f=await socialFixture('messenger');await f.finish({kind:'information',references:[]});await f.h.db.insert('ai_information_reports',{scope:'social:'+f.c,referenceId:'law:'+f.id,relatedIds:[]});const payload=await f.h.invoke(social.claimSend,{id:f.message});assert.match(payload.approvedText,/Nahitaji kukagua/);assert.deepEqual(payload.aiLegalEvidenceIds,[]);
});
test('valid social legal replies still send and explicit staff replies retain their existing administrator gate',async()=>{
 const f=await socialFixture('messenger');await f.finish();assert.equal((await f.h.invoke(social.claimSend,{id:f.message})).approvedText,'TEST ONLY legal answer');
 const actor=await f.h.user('admin'),m=await f.h.db.insert('social_messages',{channel:'messenger',account:'test-office',sender:'other',eventId:'staff',text:'Request',sentAt:Date.now(),status:'approved',automatic:false,approvedBy:actor,approvedText:'TEST ONLY staff-reviewed reply',aiReferences:[reference('law:'+f.id)]});await f.h.db.patch(f.id,{approvalStatus:'withdrawn'});assert.equal((await f.h.invoke(social.claimSend,{id:m})).approvedText,'TEST ONLY staff-reviewed reply');
});
test('Node action entrypoints retain their runtime directive before all imports',()=>{
 for(const path of ['convex/sara_actions.ts','convex/socialMessagingActions.ts','convex/intakeClarificationActions.ts']){const source=ts.createSourceFile(path,fs.readFileSync(path,'utf8'),ts.ScriptTarget.Latest,true),first=source.statements[0];assert.ok(ts.isExpressionStatement(first)&&ts.isStringLiteral(first.expression)&&first.expression.text==='use node',path);}
});

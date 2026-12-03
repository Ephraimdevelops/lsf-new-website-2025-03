import test from 'node:test';
import assert from 'node:assert/strict';
import {harness,loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const exceptions=loadHandlerModule('convex/helpExceptions.ts'),lifecycle=loadHandlerModule('convex/lib/helpExceptions.ts');
const page={numItems:20,cursor:null};
async function fixture(scope='support'){
 const h=harness(),owner=await h.user(),operator=await h.user(scope==='support'?'staff':'safeguarding_officer'),other=await h.user('staff'),admin=await h.user('admin'),request=await h.db.insert('legal_help_requests',{ownerId:owner,publicId:'TEST-REQUEST',status:'submitted',description:'PRIVATE STORY',safeContactValue:'PRIVATE CONTACT'}),id=await h.db.insert('help_exceptions',{requestId:request,ownerId:owner,scope,reason:scope==='support'?'human_requested':'specialist_support',status:'in_progress',assignedTo:operator,createdAt:1,updatedAt:2});
 return{h,owner,operator,other,admin,request,id};
}
const set=(f,delayHours,actor=f.operator,version)=>f.h.invoke(exceptions.setFollowUp,{id:f.id,expectedUpdatedAt:version??f.h.records.get(f.id).updatedAt,delayHours},actor);
test('only the current assigned operator may set an internal follow-up; no beneficiary message or notification is created',async()=>{
 const f=await fixture(),start=Date.now();await set(f,4);const row=await f.h.db.get(f.id);assert.ok(row.followUpAt>=start+4*3600000);assert.ok(row.updatedAt>2);assert.equal(row.status,'in_progress');assert.equal(row.reply,undefined);assert.equal((await f.h.db.query('notifications').collect()).length,0);assert.equal((await f.h.db.query('audit_logs').collect()).length,1);
 for(const actor of [f.owner,f.other,f.admin])await assert.rejects(set(f,1,actor),/Forbidden|assigned to you/);
 await assert.rejects(set(f,1,f.operator,2),/latest work/);
});
test('clearing a follow-up preserves the task and audit history; unsupported intervals cannot create arbitrary markers',async()=>{
 const f=await fixture();await set(f,24);await set(f,null);assert.equal((await f.h.db.get(f.id)).followUpAt,undefined);assert.equal((await f.h.db.get(f.id)).status,'in_progress');await assert.rejects(set(f,0),/supported follow-up/);await assert.rejects(set(f,1.5),/supported follow-up/);
});
test('withdrawn, answered and cancelled tasks reject new follow-up markers',async()=>{
 const f=await fixture();await f.h.db.patch(f.request,{status:'withdrawn'});await assert.rejects(set(f,1),/no longer available/);await f.h.db.patch(f.request,{status:'submitted'});for(const status of ['resolved','cancelled','open']){await f.h.db.patch(f.id,{status});await assert.rejects(set(f,1),/assigned to you/);}
});
test('the indexed due queue excludes future and unscheduled work and projects no narrative/contact values',async()=>{
 const f=await fixture();await f.h.db.patch(f.id,{followUpAt:Date.now()-1});await f.h.db.insert('help_exceptions',{scope:'support',status:'in_progress',requestId:f.request,createdAt:2,updatedAt:2,followUpAt:Date.now()+3600000});await f.h.db.insert('help_exceptions',{scope:'support',status:'in_progress',requestId:f.request,createdAt:3,updatedAt:3});
 const result=await f.h.invoke(exceptions.queue,{scope:'support',status:'in_progress',dueOnly:true,paginationOpts:page},f.other);assert.equal(result.page.length,1);assert.equal(result.page[0].id,f.id);assert.equal(result.page[0].followUpDue,true);assert.ok(result.checkedAt>0);assert.doesNotMatch(JSON.stringify(result),/PRIVATE STORY|PRIVATE CONTACT|description|safeContactValue/);await assert.rejects(f.h.invoke(exceptions.queue,{scope:'support',status:'resolved',dueOnly:true,paginationOpts:page},f.operator),/active queue/);
});
test('ordinary staff cannot discover or change safeguarding follow-ups, and reassignment requires the new operator’s authority',async()=>{
 const f=await fixture('safeguarding');await set(f,1);await assert.rejects(set(f,1,f.other),/Forbidden/);await assert.rejects(f.h.invoke(exceptions.queue,{scope:'safeguarding',status:'in_progress',dueOnly:true,paginationOpts:page},f.other),/Forbidden/);
 const next=await f.h.user('safeguarding_officer'),row=await f.h.db.get(f.id);await f.h.invoke(exceptions.reassign,{id:f.id,expectedUpdatedAt:row.updatedAt,assigneeId:next,reason:'coverage'},f.admin);assert.equal((await f.h.db.get(f.id)).followUpAt,row.followUpAt);await assert.rejects(set(f,4),/assigned to you/);await set(f,4,next);
});
test('release preserves a due marker for the next operator, and an answer clears it without closing the underlying matter',async()=>{
 const f=await fixture();await set(f,1);const row=await f.h.db.get(f.id);await f.h.invoke(exceptions.release,{id:f.id,expectedUpdatedAt:row.updatedAt},f.operator);assert.equal((await f.h.db.get(f.id)).followUpAt,row.followUpAt);await f.h.invoke(exceptions.claim,{id:f.id},f.other);const claimed=await f.h.db.get(f.id);await f.h.invoke(exceptions.respond,{id:f.id,expectedUpdatedAt:claimed.updatedAt,reply:'TEST ONLY useful support reply'},f.other);assert.equal((await f.h.db.get(f.id)).followUpAt,undefined);assert.equal((await f.h.db.get(f.id)).status,'resolved');assert.equal((await f.h.db.get(f.request)).status,'submitted');
});
test('ordinary withdrawal cancellation clears its marker with a monotonic version and preserves specialist retention policy',async()=>{
 const f=await fixture();await set(f,1);const before=await f.h.db.get(f.id);await lifecycle.cancelOrdinaryHelpExceptions(f.h,f.request,f.owner);const after=await f.h.db.get(f.id);assert.equal(after.status,'cancelled');assert.equal(after.followUpAt,undefined);assert.ok(after.updatedAt>before.updatedAt);
 const specialist=await fixture('safeguarding');await set(specialist,1);await lifecycle.cancelOrdinaryHelpExceptions(specialist.h,specialist.request,specialist.owner);assert.equal((await specialist.h.db.get(specialist.id)).status,'in_progress');
});

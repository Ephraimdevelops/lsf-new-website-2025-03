import test from 'node:test';
import assert from 'node:assert/strict';
import {harness,loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const support=loadHandlerModule('convex/paralegals.ts'),cases=loadHandlerModule('convex/caseManagement.ts');
async function setup(){const h=harness(),person=await h.user(),worker=await h.user('paralegal'),other=await h.user('paralegal'),staff=await h.user('user',['staff']),supervisor=await h.user('user',['supervisor']);const caseId=await h.db.insert('cases',{beneficiaryId:person,status:'assistance_underway',version:2});for(const userId of [worker,other])await h.db.insert('case_participants',{caseId,userId,role:'paralegal',status:'active',scopeReviewDecision:'independent'});return{h,person,worker,other,staff,supervisor,caseId,args:{caseId,type:'supervisor',note:'TEST ONLY — guidance on a fictional next step.',clientActionId:'guidance-test'}};}
test('linked guidance reaches existing LSF support without changing the case or granting participants',async()=>{
 const s=await setup(),before=structuredClone(await s.h.db.get(s.caseId)),participants=structuredClone(await s.h.db.query('case_participants').collect());const id=await s.h.invoke(support.requestSupport,s.args,s.worker);
 assert.equal((await s.h.db.get(id)).caseId,s.caseId);assert.deepEqual(await s.h.db.get(s.caseId),before);assert.deepEqual(await s.h.db.query('case_participants').collect(),participants);
 assert.equal((await s.h.invoke(cases.getCase,{caseId:s.caseId},s.worker)).workerSupportRequests[0]._id,id);
 assert.deepEqual((await s.h.invoke(cases.getCase,{caseId:s.caseId},s.person)).workerSupportRequests,[]);assert.deepEqual((await s.h.invoke(cases.getCase,{caseId:s.caseId},s.other)).workerSupportRequests,[]);
 assert.equal((await s.h.invoke(support.staffSupportQueue,{},s.staff))[0].request._id,id);
 await assert.rejects(s.h.invoke(cases.getCase,{caseId:s.caseId},s.staff),/access denied/);
 const notices=await s.h.db.query('notifications').collect();assert.ok(notices.some(row=>row.userId===s.supervisor));assert.ok(!JSON.stringify(notices).includes(s.args.note));assert.ok(!JSON.stringify(await s.h.db.query('audit_logs').collect()).includes(s.args.note));
});
test('uncertain guidance retry produces one request and notification set, including after a reply',async()=>{
 const s=await setup(),id=await s.h.invoke(support.requestSupport,s.args,s.worker);await s.h.invoke(support.respondToSupportRequest,{id,status:'responded',responseNote:'TEST ONLY — check the next step with the person.'},s.supervisor);const before=structuredClone(s.h.records);
 assert.equal(await s.h.invoke(support.requestSupport,s.args,s.worker),id);assert.deepEqual(s.h.records,before);
 await assert.rejects(s.h.invoke(support.requestSupport,{...s.args,note:'TEST ONLY changed payload.'},s.worker),/retry must match/);
 const view=await s.h.invoke(cases.getCase,{caseId:s.caseId},s.worker);assert.match(view.workerSupportRequests[0].responseNote,/next step/);
});
test('another open guidance request is not silently substituted, and case linking is restricted to guidance types',async()=>{
 const s=await setup();await s.h.invoke(support.requestSupport,s.args,s.worker);await assert.rejects(s.h.invoke(support.requestSupport,{...s.args,clientActionId:'another-request'},s.worker),/already open/);
 await assert.rejects(s.h.invoke(support.requestSupport,{...s.args,type:'payment',clientActionId:'payment-request'},s.worker),/Only case guidance/);
 assert.equal((await s.h.db.query('paralegal_support_requests').collect()).length,1);
});
test('unrelated professionals and beneficiaries cannot link another person’s case',async()=>{
 const s=await setup(),outsider=await s.h.user('paralegal');for(const actor of [s.person,outsider])await assert.rejects(s.h.invoke(support.requestSupport,s.args,actor),/Forbidden|access|worker/i);
 assert.equal((await s.h.db.query('paralegal_support_requests').collect()).length,0);
});
test('lost case permission removes linked guidance from generic professional history without hiding unrelated support',async()=>{
 const s=await setup();await s.h.invoke(support.requestSupport,s.args,s.worker);const generic=await s.h.invoke(support.requestSupport,{type:'wellbeing',note:'TEST ONLY — general professional support.'},s.worker);
 const participant=(await s.h.db.query('case_participants').collect()).find(row=>row.userId===s.worker);await s.h.db.patch(participant._id,{status:'inactive'});
 const rows=await s.h.invoke(support.mySupportRequests,{},s.worker);assert.deepEqual(rows.map(row=>row._id),[generic]);await assert.rejects(s.h.invoke(support.requestSupport,s.args,s.worker),/access denied/);
});

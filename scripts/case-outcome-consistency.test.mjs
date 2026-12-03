import test from 'node:test';
import assert from 'node:assert/strict';
import {harness,loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const cases=loadHandlerModule('convex/caseManagement.ts');
async function setup(){const h=harness(),person=await h.user(),worker=await h.user('paralegal'),other=await h.user('paralegal');const caseId=await h.db.insert('cases',{beneficiaryId:person,status:'assistance_underway',version:4,updatedAt:10});for(const userId of [worker,other])await h.db.insert('case_participants',{caseId,userId,role:'paralegal',status:'active',scopeReviewDecision:'independent'});return{h,person,worker,other,caseId,args:{caseId,expectedVersion:4,outcomeCode:'advice_given',summary:'TEST ONLY — advice provided and the next step explained.',resolution:'resolved'}};}
test('a reviewed outcome uses the expected version and true retries remain idempotent after closure',async()=>{
 const s=await setup(),id=await s.h.invoke(cases.recordOutcome,s.args,s.worker);await s.h.db.patch(s.caseId,{status:'closed',version:6});const before=structuredClone(s.h.records);
 assert.equal(await s.h.invoke(cases.recordOutcome,s.args,s.worker),id);assert.deepEqual(s.h.records,before);assert.equal((await s.h.db.get(id)).beneficiaryAgrees,undefined);
});
test('a different summary, result, help category or author is not silently acknowledged as the saved outcome',async()=>{
 const s=await setup();await s.h.invoke(cases.recordOutcome,s.args,s.worker);const before=structuredClone(s.h.records);
 for(const patch of [{summary:'TEST ONLY — a different outcome was intended.'},{resolution:'closed_unresolved'},{outcomeCode:'document_prepared'}])await assert.rejects(s.h.invoke(cases.recordOutcome,{...s.args,...patch},s.worker),/outcome is already recorded/);
 await assert.rejects(s.h.invoke(cases.recordOutcome,s.args,s.other),/outcome is already recorded/);assert.deepEqual(s.h.records,before);
});
test('a case changed after review cannot receive a stale outcome or feedback notification',async()=>{
 const s=await setup();await s.h.db.patch(s.caseId,{version:5});const before=structuredClone(s.h.records);
 await assert.rejects(s.h.invoke(cases.recordOutcome,s.args,s.worker),/case changed after you reviewed/);assert.deepEqual(s.h.records,before);
 await s.h.invoke(cases.recordOutcome,{...s.args,expectedVersion:5},s.worker);assert.equal((await s.h.db.query('case_outcomes').collect()).length,1);
});
test('legacy callers can still save, while later conflicting calls are rejected',async()=>{
 const s=await setup(),{expectedVersion,...legacy}=s.args;const id=await s.h.invoke(cases.recordOutcome,legacy,s.worker);
 assert.equal(await s.h.invoke(cases.recordOutcome,legacy,s.worker),id);await assert.rejects(s.h.invoke(cases.recordOutcome,{...legacy,summary:'TEST ONLY — changed legacy input cannot overwrite.'},s.worker),/already recorded/);
});
test('legacy outcomes with no disposition can only acknowledge a retry when current status proves that disposition',async()=>{
 const s=await setup();const id=await s.h.invoke(cases.recordOutcome,s.args,s.worker);await s.h.db.patch(id,{resolution:undefined});assert.equal(await s.h.invoke(cases.recordOutcome,s.args,s.worker),id);
 await s.h.db.patch(s.caseId,{status:'closed'});await assert.rejects(s.h.invoke(cases.recordOutcome,s.args,s.worker),/already recorded/);
});

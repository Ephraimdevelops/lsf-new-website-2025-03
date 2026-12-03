import test from 'node:test';
import assert from 'node:assert/strict';
import {harness,loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const cases=loadHandlerModule('convex/caseManagement.ts');
async function setup(status){
 const h=harness(),person=await h.user(),outsider=await h.user(),helper=await h.user('paralegal'),supervisor=await h.user('user',['supervisor']);
 const caseId=await h.db.insert('cases',{beneficiaryId:person,status,version:7,updatedAt:10});
 await h.db.insert('case_participants',{caseId,userId:helper,role:'paralegal',scopeReviewDecision:'independent',status:'active'});
 const outcomeId=await h.db.insert('case_outcomes',{caseId,resolution:status==='resolved'?'resolved':'closed_unresolved',summary:'TEST ONLY — original recorded outcome.',recordedAt:10,recordedBy:helper});
 return {h,person,outsider,helper,supervisor,caseId,outcomeId};
}
for(const status of ['resolved','closed_unresolved','closed'])test(`${status}: beneficiary can question the outcome without reopening work or sharing with a helper`,async()=>{
 const s=await setup(status),before=structuredClone(await s.h.db.get(s.caseId)),outcome=structuredClone(await s.h.db.get(s.outcomeId));
 const args={caseId:s.caseId,reason:'service_concern',note:'TEST ONLY — I still need help with the recorded outcome.',clientActionId:'outcome-review'};
 const reviewId=await s.h.invoke(cases.requestCaseReview,args,s.person);
 assert.deepEqual(await s.h.db.get(s.caseId),before);assert.deepEqual(await s.h.db.get(s.outcomeId),outcome);
 assert.equal((await s.h.db.get(reviewId)).status,'submitted');
 assert.equal((await s.h.invoke(cases.getCase,{caseId:s.caseId},s.person)).reviewRequests[0]._id,reviewId);
 assert.deepEqual((await s.h.invoke(cases.getCase,{caseId:s.caseId},s.helper)).reviewRequests,[]);
 assert.equal((await s.h.db.query('case_assignments').collect()).length,0);
 const notices=await s.h.db.query('notifications').collect();assert.ok(notices.some(row=>row.userId===s.supervisor));assert.ok(!notices.some(row=>row.userId===s.helper));
 assert.equal(await s.h.invoke(cases.requestCaseReview,args,s.person),reviewId);
 assert.equal((await s.h.db.query('notifications').collect()).length,notices.length);
 await assert.rejects(s.h.invoke(cases.requestCaseReview,{...args,clientActionId:'another'},s.person),/already open/);
});
test('only the beneficiary can request reconsideration; case workers and outsiders cannot impersonate them',async()=>{
 const s=await setup('closed');for(const actor of [s.outsider,s.helper,s.supervisor])await assert.rejects(s.h.invoke(cases.requestCaseReview,{caseId:s.caseId,reason:'service_concern'},actor),/beneficiary|access denied/);
 assert.equal((await s.h.db.query('case_review_requests').collect()).length,0);
});
test('review decision reaches the person without changing the original outcome or granting new case access',async()=>{
 const s=await setup('closed_unresolved'),before=structuredClone(await s.h.db.get(s.caseId)),outcome=structuredClone(await s.h.db.get(s.outcomeId));
 const id=await s.h.invoke(cases.requestCaseReview,{caseId:s.caseId,reason:'service_concern',note:'TEST ONLY — please review my outcome.'},s.person);
 const review=await s.h.db.get(id),resolutionNote='TEST ONLY — We reviewed your concern. Please tell us which support you still need.';
 await assert.rejects(s.h.invoke(cases.resolveCaseReviewRequest,{reviewRequestId:id,status:'resolved',resolutionNote,expectedUpdatedAt:review.updatedAt},s.helper),/Forbidden/);
 await s.h.invoke(cases.resolveCaseReviewRequest,{reviewRequestId:id,status:'resolved',resolutionNote,expectedUpdatedAt:review.updatedAt},s.supervisor);
 const details=await s.h.invoke(cases.getCase,{caseId:s.caseId},s.person);
 assert.equal(details.reviewRequests[0].resolutionNote,resolutionNote);assert.equal(details.reviewRequests[0].status,'resolved');
 assert.deepEqual(await s.h.db.get(s.caseId),before);assert.deepEqual(await s.h.db.get(s.outcomeId),outcome);
 await assert.rejects(s.h.invoke(cases.getCase,{caseId:s.caseId},s.outsider),/access denied/);
 const event=details.events.find(row=>row.type==='case_review_closed');assert.ok(event);assert.ok(!JSON.stringify(event).includes(resolutionNote));
 assert.ok(!(await s.h.db.query('audit_logs').collect()).some(row=>JSON.stringify(row).includes(resolutionNote)));
});

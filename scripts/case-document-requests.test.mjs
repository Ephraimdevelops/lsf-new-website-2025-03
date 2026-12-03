import test from 'node:test';
import assert from 'node:assert/strict';
import {harness,loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const requests=loadHandlerModule('convex/caseDocumentRequests.ts'),cases=loadHandlerModule('convex/caseManagement.ts');
async function setup(){
 const h=harness(),person=await h.user(),worker=await h.user('paralegal'),other=await h.user('paralegal'),outsider=await h.user();
 const caseId=await h.db.insert('cases',{beneficiaryId:person,status:'assistance_underway',version:1,updatedAt:1});
 await h.db.insert('case_participants',{caseId,userId:worker,role:'paralegal',status:'active',scopeReviewDecision:'independent'});
 const args={caseId,expectedCaseVersion:1,clientActionId:'test-document-create',title:'TEST ONLY — wage record',reason:'TEST ONLY — helps understand the reported payment.'};
 return {h,person,worker,other,outsider,caseId,args};
}
async function create(s){return s.h.invoke(requests.create,s.args,s.worker);}
test('only an authorised worker requests a document and the person sees what is needed and why',async()=>{
 const s=await setup();for(const actor of [s.person,s.other,s.outsider])await assert.rejects(s.h.invoke(requests.create,s.args,actor),/worker|access/);
 const id=await create(s),view=await s.h.invoke(cases.getCase,{caseId:s.caseId},s.person);
 assert.equal(view.documentRequests[0]._id,id);assert.equal(view.documentRequests[0].current,true);assert.equal(view.documentRequests[0].reason,s.args.reason);
 const audit=await s.h.db.query('audit_logs').collect();assert.ok(!JSON.stringify(audit).includes(s.args.title));assert.ok(!JSON.stringify(audit).includes(s.args.reason));
 const notification=(await s.h.db.query('notifications').collect())[0];assert.equal(notification.userId,s.person);assert.ok(!JSON.stringify(notification).includes(s.args.title));
 assert.equal(view.outcome,null);assert.equal(view.case.status,'assistance_underway');
});
test('create replay survives case version changes and cannot change the document requested',async()=>{
 const s=await setup(),id=await create(s),before=structuredClone(s.h.records);assert.equal(await create(s),id);assert.deepEqual(s.h.records,before);
 await assert.rejects(s.h.invoke(requests.create,{...s.args,title:'TEST ONLY — different record'},s.worker),/different document request/);
 await assert.rejects(s.h.invoke(requests.create,{...s.args,clientActionId:'stale-new-request'},s.worker),/case changed/);
});
test('beneficiary links only an available document from the same case, without approving it or creating a new file',async()=>{
 const s=await setup(),id=await create(s),foreignCase=await s.h.db.insert('cases',{beneficiaryId:s.outsider,status:'assigned',version:1});
 const wrong=await s.h.db.insert('case_documents',{caseId:foreignCase,status:'accepted',name:'TEST ONLY other case'}),rejected=await s.h.db.insert('case_documents',{caseId:s.caseId,status:'rejected',name:'TEST ONLY rejected'}),valid=await s.h.db.insert('case_documents',{caseId:s.caseId,status:'pending_review',name:'TEST ONLY wage note',uploaderId:s.person});
 const args={requestId:id,expectedVersion:1,clientActionId:'test-provide',response:'provided',documentId:valid};
 for(const documentId of [wrong,rejected])await assert.rejects(s.h.invoke(requests.respond,{...args,documentId},s.person),/available document/);
 for(const actor of [s.worker,s.other,s.outsider])await assert.rejects(s.h.invoke(requests.respond,args,actor),/beneficiary|access/);
 await s.h.invoke(requests.respond,args,s.person);assert.equal((await s.h.db.get(id)).documentId,valid);assert.equal((await s.h.db.get(valid)).status,'pending_review');assert.equal((await s.h.db.query('case_documents').collect()).length,3);
 const before=structuredClone(s.h.records);assert.equal(await s.h.invoke(requests.respond,args,s.person),id);assert.deepEqual(s.h.records,before);
 await assert.rejects(s.h.invoke(requests.respond,{...args,response:'unavailable',documentId:undefined},s.person),/different document request action/);
});
test('the person can say a document is unavailable without supplying a replacement or explanation',async()=>{
 const s=await setup(),id=await create(s);await s.h.invoke(requests.respond,{requestId:id,expectedVersion:1,clientActionId:'test-unavailable',response:'unavailable'},s.person);
 assert.equal((await s.h.db.get(id)).status,'unavailable');assert.equal((await s.h.db.query('case_documents').collect()).length,0);
 await assert.rejects(s.h.invoke(requests.respond,{requestId:id,expectedVersion:1,clientActionId:'late-response',response:'unavailable'},s.person),/request changed/);
});
test('outstanding requests block an outcome until the worker cancels them; cancellation preserves history',async()=>{
 const s=await setup(),id=await create(s);await assert.rejects(s.h.invoke(cases.recordOutcome,{caseId:s.caseId,outcomeCode:'advice',summary:'TEST ONLY — guidance and next steps provided.'},s.worker),/outstanding document/);
 await assert.rejects(s.h.invoke(cases.updateStatus,{caseId:s.caseId,status:'resolved',expectedVersion:2},s.worker),/outstanding document/);
 await assert.rejects(s.h.invoke(requests.cancel,{requestId:id,expectedVersion:1,clientActionId:'test-cancel'},s.person),/worker/);
 await s.h.invoke(requests.cancel,{requestId:id,expectedVersion:1,clientActionId:'test-cancel'},s.worker);
 await s.h.invoke(cases.recordOutcome,{caseId:s.caseId,outcomeCode:'advice',summary:'TEST ONLY — guidance and next steps provided.'},s.worker);
 assert.equal((await s.h.db.get(id)).status,'cancelled');assert.equal((await s.h.db.query('case_events').collect()).filter(row=>row.type==='document_request_updated').length,2);
});
test('losing helper authority makes an open request historical and prevents beneficiary response; outsiders cannot read it',async()=>{
 const s=await setup(),id=await create(s),participant=(await s.h.db.query('case_participants').collect())[0];await s.h.db.patch(participant._id,{status:'inactive'});
 const view=await s.h.invoke(cases.getCase,{caseId:s.caseId},s.person);assert.equal(view.documentRequests[0].current,false);
 await assert.rejects(s.h.invoke(requests.respond,{requestId:id,expectedVersion:1,clientActionId:'test-stale',response:'unavailable'},s.person),/previous helper/);
 await assert.rejects(s.h.invoke(cases.getCase,{caseId:s.caseId},s.outsider),/access denied/);
 await assert.rejects(s.h.invoke(requests.cancel,{requestId:id,expectedVersion:1,clientActionId:'test-old-worker'},s.worker),/access denied/);
});
test('terminal work does not accept new requests or responses but an existing cancellation can be retried',async()=>{
 const s=await setup(),id=await create(s);const args={requestId:id,expectedVersion:1,clientActionId:'cancel-before-close'};await s.h.invoke(requests.cancel,args,s.worker);await s.h.db.patch(s.caseId,{status:'closed'});
 assert.equal(await s.h.invoke(requests.cancel,args,s.worker),id);
 await assert.rejects(s.h.invoke(requests.create,{...s.args,expectedCaseVersion:2,clientActionId:'new-after-close'},s.worker),/active assistance/);
 await assert.rejects(s.h.invoke(requests.respond,{requestId:id,expectedVersion:2,clientActionId:'new-response-after-close',response:'unavailable'},s.person),/active assistance/);
});
test('request cap and stale cancellation reject without partial case or history changes',async()=>{
 const s=await setup();for(let i=0;i<20;i++)await s.h.db.insert('case_document_requests',{caseId:s.caseId,requestedBy:s.worker,status:'open',version:1,clientActionId:`seed-${i}`,title:'TEST ONLY seeded request',reason:'TEST ONLY fixture purpose'});
 const before=structuredClone(s.h.records);await assert.rejects(create(s),/existing document requests/);assert.deepEqual(s.h.records,before);
 const id=(await s.h.db.query('case_document_requests').collect())[0]._id;await assert.rejects(s.h.invoke(requests.cancel,{requestId:id,expectedVersion:0,clientActionId:'stale-cancel'},s.worker),/request changed/);assert.deepEqual(s.h.records,before);
});

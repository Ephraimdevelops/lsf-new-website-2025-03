import assert from "node:assert/strict";
import test from "node:test";
import {harness,loadHandlerModule} from "./test-support/convex-handler-harness.mjs";

const api=loadHandlerModule("convex/paralegalChats.ts");

test("direct messages require an opted-in verified profile and stay between the two participants",async()=>{
  const h=harness();
  const provider=await h.user("paralegal");
  const beneficiary=await h.user();
  const stranger=await h.user();
  const account=await h.db.get(provider);
  const profileId=await h.db.insert("paralegal_applications",{
    email:account.email, fullName:"TEST PROVIDER", status:"approved", isVerified:true,
    reviewedBy:stranger, idDocumentStorageId:"id", certificateStorageId:"certificate",
    onboardingCompleted:true, ethicsAcceptedAt:1, codeOfConductAcceptedAt:1,
    safeguardingTrainingCompletedAt:1,
  });
  await assert.rejects(h.invoke(api.open,{profileId},beneficiary),/unavailable/);
  await h.db.patch(profileId,{acceptsDirectMessages:true});
  const id=await h.invoke(api.open,{profileId},beneficiary);
  assert.equal(await h.invoke(api.open,{profileId},beneficiary),id);
  assert.equal((await h.invoke(api.inbox,{asProvider:true},provider)).length,0);
  assert.equal(await h.invoke(api.get,{id},stranger),null);
  const caseId = await h.db.insert("cases", {beneficiaryId:beneficiary,status:"assigned",publicId:"TEST CASE"});
  assert.equal((await h.invoke(api.get,{id},beneficiary)).sharedCases.length,0);
  const membership = await h.db.insert("case_participants", {
    caseId,userId:provider,role:"paralegal",status:"active",scopeReviewDecision:"independent",
  });
  assert.equal((await h.invoke(api.get,{id},provider)).sharedCases[0].caseId,caseId);
  assert.equal((await h.invoke(api.get,{id},beneficiary)).sharedCases[0].caseId,caseId);
  await h.db.patch(membership,{status:"removed"});
  assert.equal((await h.invoke(api.get,{id},beneficiary)).sharedCases.length,0);

  const message={id,body:"Synthetic message",clientId:"test-message"};
  await assert.rejects(h.invoke(api.send,message,stranger),/unavailable/);
  const sent=await h.invoke(api.send,message,beneficiary);
  assert.equal(await h.invoke(api.send,message,beneficiary),sent);
  assert.equal((await h.invoke(api.inbox,{asProvider:true},provider)).length,1);
  const paginationOpts={numItems:10,cursor:null};
  assert.equal((await h.invoke(api.messages,{id,paginationOpts},stranger)).page.length,0);
  assert.equal((await h.invoke(api.messages,{id,paginationOpts},provider)).page[0].mine,false);
  await assert.rejects(h.invoke(api.recordOutcome,{id,outcome:"help_given"},beneficiary),/Only the active/);
  await h.invoke(api.recordOutcome,{id,outcome:"signposted"},provider);
  assert.equal((await h.invoke(api.get,{id},beneficiary)).outcome,"signposted");
  await h.db.patch(profileId,{acceptsDirectMessages:false});
  await assert.rejects(h.invoke(api.send,{...message,clientId:"after-pause"},provider),/closed/);
  assert.equal((await h.invoke(api.get,{id},beneficiary)).canSend,false);
  await h.db.patch(profileId,{isVerified:false});
  assert.equal(await h.invoke(api.get,{id},provider),null);
});

import test from 'node:test';import assert from 'node:assert/strict';
import {harness,loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const reporting=loadHandlerModule('convex/reporting.ts');
async function setup(){const h=harness(),donor=await h.user('user',['donor']),stakeholder=await h.user('user',['stakeholder']),staff=await h.user('user',['staff']),admin=await h.user('admin'),person=await h.user();return {h,donor,stakeholder,staff,admin,person};}
const snapshot=(author,status='approved')=>({periodStart:Date.now()-86400000*30,periodEnd:Date.now(),generatedAt:Date.now(),generatedBy:author,approvedBy:author,approvedAt:Date.now(),approvalStatus:status,definitionVersion:'2026-09-09.v1',values:{periodDays:30,requestsSubmitted:0,casesCreated:null,openCases:12,beneficiaryName:'PRIVATE PERSON',phone:'PRIVATE PHONE'},qualityFlags:['no_feedback_in_period','PRIVATE FLAG'],publicSummary:'PRIVATE NARRATIVE',reviewNote:'PRIVATE REVIEW'});
test('donor and stakeholder receive approved reports even when requesting drafts; arbitrary values and review text never leave the server',async()=>{const s=await setup();await s.h.db.insert('metric_snapshots',snapshot(s.staff));await s.h.db.insert('metric_snapshots',snapshot(s.staff,'draft'));await s.h.db.insert('metric_snapshots',snapshot(s.staff,'rejected'));for(const actor of [s.donor,s.stakeholder]){const list=await s.h.invoke(reporting.listSnapshots,{status:'draft'},actor);assert.equal(list.length,1);assert.equal(list[0].approvalStatus,'approved');assert.equal(list[0].values.requestsSubmitted,0);assert.equal(list[0].values.casesCreated,null);assert.equal(list[0].generatedBy,undefined);assert.equal(list[0].reviewNote,undefined);assert.equal(list[0].approvedBy,undefined);assert.deepEqual(list[0].qualityFlags,['no_feedback_in_period']);assert.ok(!JSON.stringify(list).includes('PRIVATE'));}});
test('external accounts cannot generate, approve, reject, share staff reports or read staff sharing activity',async()=>{const s=await setup(),id=await s.h.db.insert('metric_snapshots',snapshot(s.staff,'draft'));for(const actor of [s.donor,s.stakeholder,s.person]){for(const [fn,args] of [[reporting.generateDonorSafeSnapshot,{days:30}],[reporting.approveSnapshot,{snapshotId:id,note:'TEST ONLY — reviewed safely.'}],[reporting.rejectSnapshot,{snapshotId:id,reason:'TEST ONLY — checked.'}],[reporting.recordShareInitiated,{snapshotId:id}],[reporting.listShareEvents,{snapshotId:id}]])await assert.rejects(s.h.invoke(fn,args,actor),/Forbidden/);}});
test('independent review controls report visibility, preserves internal review and cannot be repeated',async()=>{const s=await setup();const generated=await s.h.invoke(reporting.generateDonorSafeSnapshot,{days:30},s.staff);assert.equal((await s.h.invoke(reporting.listSnapshots,{},s.donor)).length,0);await assert.rejects(s.h.invoke(reporting.approveSnapshot,{snapshotId:generated.snapshotId,note:'short'},s.admin),/reason/);await s.h.invoke(reporting.approveSnapshot,{snapshotId:generated.snapshotId,note:'TEST ONLY — suppression and disclosure checked.'},s.admin);assert.equal((await s.h.invoke(reporting.listSnapshots,{},s.donor)).length,1);await assert.rejects(s.h.invoke(reporting.rejectSnapshot,{snapshotId:generated.snapshotId,reason:'TEST ONLY — repeated.'},s.admin),/draft/);assert.ok((await s.h.invoke(reporting.listSnapshots,{},s.staff))[0].reviewNote);});
test('small groups and complementary rates stay suppressed, zero stays zero, and external role revocation removes access',async()=>{const s=await setup();for(let i=0;i<4;i++){await s.h.db.insert('legal_help_requests',{status:'submitted',createdAt:Date.now()});await s.h.db.insert('case_assignments',{offeredAt:Date.now(),status:i===0?'accepted':'offered'});}const generated=await s.h.invoke(reporting.generateDonorSafeSnapshot,{days:30},s.staff);assert.equal(generated.values.requestsSubmitted,null);assert.equal(generated.values.assignmentAcceptanceRate,null);assert.equal(generated.values.casesCreated,0);const assignment=(await s.h.db.query('role_assignments').collect()).find(row=>row.userId===s.donor);await s.h.db.patch(assignment._id,{status:'revoked'});await assert.rejects(s.h.invoke(reporting.listSnapshots,{},s.donor),/Forbidden/);});

test("operations report counts human help messages and settled AI calls without sharing contents", async () => {
  const { h, staff, donor, admin } = await setup();
  const now = Date.now();
  for (const [table, fields] of [
    ["request_messages", { body: "PRIVATE MESSAGE" }],
    ["paralegal_chat_messages", { body: "PRIVATE DIRECT CHAT" }],
    ["case_messages", { type: "voice" }],
    ["case_messages", { type: "system" }],
    ["ai_usage_calls", { status: "settled" }],
    ["ai_usage_calls", { status: "uncertain" }],
  ]) {
    const id = await h.db.insert(table, fields);
    await h.db.patch(id, { _creationTime: now - 1000 });
  }
  for (const type of ["referral_destination_notified", "referral_service_delivered", "referral_service_delivered", "referral_closed"]) {
    await h.db.insert("referral_events", { type, referralId: "referrals:1", occurredAt: now - 1000 });
  }
  await assert.rejects(h.invoke(reporting.operationsActivity, {}, donor), /Forbidden/);
  const live = await h.invoke(reporting.operationsActivity, {}, staff);
  assert.equal(live.helpMessages, 3);
  assert.equal(live.aiCalls, 1);
  assert.equal(live.referralsSent, 1);
  assert.equal(live.referralServicesDelivered, 1);
  assert.doesNotMatch(JSON.stringify(live), /PRIVATE/);
  const report = await h.invoke(reporting.generateDonorSafeSnapshot, { days: 30 }, staff);
  await h.invoke(reporting.approveSnapshot, { snapshotId: report.snapshotId, note: "Reviewed privacy and suppression." }, admin);
  const [external] = await h.invoke(reporting.listSnapshots, {}, donor);
  assert.equal(external.values.helpMessages, null);
  assert.equal(external.values.aiCalls, null);
});

test("named case reporting is restricted and records only reported demographics with a revision", async () => {
  const { h, staff, donor, stakeholder, admin, person } = await setup();
  const cases = loadHandlerModule("convex/caseReporting.ts");
  const request = await h.db.insert("legal_help_requests", { region: "Dar es Salaam", district: "Kinondoni" });
  const caseId = await h.db.insert("cases", { sourceRequestId: request, beneficiaryId: person, status: "assigned" });
  for (const actor of [staff, donor, stakeholder, person]) {
    await assert.rejects(h.invoke(cases.snapshot, { caseId }, actor), /Forbidden/);
    await assert.rejects(h.invoke(cases.updateDemographics, { caseId, ageBand: "25_34", expectedRevision: 0 }, actor), /Forbidden/);
  }
  assert.equal((await h.invoke(cases.snapshot, { caseId }, admin)).gender, undefined);
  await h.invoke(cases.updateDemographics, { caseId, gender: "woman", ageBand: "25_34", expectedRevision: 0 }, admin);
  const record = await h.invoke(cases.snapshot, { caseId }, admin);
  assert.equal(record.ageBand, "25_34");
  assert.equal(record.gender, "woman");
  assert.equal(record.district, "Kinondoni");
  await assert.rejects(h.invoke(cases.updateDemographics, { caseId, expectedRevision: 0 }, admin), /changed/);
  await h.invoke(cases.updateDemographics, { caseId, expectedRevision: 1 }, admin);
  assert.equal((await h.invoke(cases.snapshot, { caseId }, admin)).gender, undefined);
  assert.doesNotMatch(JSON.stringify(await h.db.query("audit_logs").collect()), /25_34|woman/);
});

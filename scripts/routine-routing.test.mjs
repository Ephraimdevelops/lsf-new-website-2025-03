import test from 'node:test';
import assert from 'node:assert/strict';
import {harness,loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const routing=loadHandlerModule('convex/helpRouting.ts'),profiles=loadHandlerModule('convex/providerRouting.ts'),cases=loadHandlerModule('convex/caseManagement.ts'),help=loadHandlerModule('convex/legalHelp.ts');
const facts=loadHandlerModule('shared/confirmedHelpContext.ts'),rules=loadHandlerModule('shared/providerRouting.ts');
const exceptions=loadHandlerModule('convex/helpExceptions.ts'),webDraft=loadHandlerModule('src/lib/webIntakeDraft.ts');
process.env.HAKI_ROUTINE_ROUTING_ENABLED='true';
const scope={jurisdiction:'tanzania_mainland',areas:[{region:'Dar es Salaam',districts:['Kinondoni'],allDistricts:false}],issues:['employment'],acceptsUnclassified:true,languages:['sw','en']};
async function provider(h,reviewer,{max=2,organizationId}={}){
 const worker=await h.user('paralegal'),user=await h.db.get(worker);
 await h.db.insert('paralegal_applications',{email:user.email,status:'approved',isVerified:true,reviewedBy:reviewer,idDocumentStorageId:'synthetic-id',certificateStorageId:'synthetic-certificate',onboardingCompleted:true,ethicsAcceptedAt:1,codeOfConductAcceptedAt:1,safeguardingTrainingCompletedAt:1});
 if(organizationId)await h.db.insert('role_assignments',{userId:worker,role:'paralegal',organizationId,status:'active'});
 const proposed=await h.invoke(profiles.propose,{publicName:'TEST ONLY — provider',scope,availability:'accepting',maxActiveRequests:max,organizationId},worker);
 await h.invoke(profiles.review,{profileId:proposed.profileId,expectedScopeVersion:proposed.scopeVersion,decision:'approve',note:'TEST ONLY — verified synthetic scope and qualifications.',reviewExpiresAt:Date.now()+86400000},reviewer);
 return {worker,...proposed};
}
async function draft(h,person,patch={}){
 const root={description:'TEST ONLY — fictional unpaid salary inquiry.',region:'Dar es Salaam',district:'Kinondoni',safeContactMethod:'in_app',preferredLanguage:'sw',urgency:'standard',...patch};
 const context=facts.reviewHelpContext(facts.updateHelpFacts(facts.emptyHelpContext(),{description:root.description,incidentRegion:root.region,incidentDistrict:root.district,safeContactMethod:root.safeContactMethod,preferredLanguage:root.preferredLanguage,urgency:root.urgency,...(root.issueCategory?{issueCategory:root.issueCategory}:{}),...(root.desiredHelp?{desiredHelp:root.desiredHelp}:{})}),root.safeContactValue);
 const saved=await h.invoke(help.saveDraft,{...root,intakeVersion:2,intakeContext:context,locale:'sw',clientRequestId:`synthetic-${person}-${Math.random().toString(36).slice(2)}`},person);
 return {...saved,contextRevision:context.revision};
}
async function setup(options){const h=harness(),person=await h.user(),reviewer=await h.user('admin'),outsider=await h.user();return {h,person,reviewer,outsider,...await provider(h,reviewer,options)};}
const offer=(s,d,extra={})=>s.h.invoke(routing.confirmAndOffer,{requestId:d.requestId,expectedVersion:d.version,contextRevision:d.contextRevision,profileId:s.profileId,scopeVersion:s.scopeVersion,clientActionId:`offer-${d.requestId.replaceAll(':','-')}`,disclosureVersion:'provider-sharing-v1',...extra},s.person);

test('routing regions and service scopes reject jurisdiction guesses, missing coverage and unsupported language',()=>{
 assert.equal(new Set(rules.MAINLAND_REGIONS).size,26);assert.equal(new Set(rules.ZANZIBAR_REGIONS).size,5);
 const need={region:'Dar es Salaam',district:'Kinondoni',preferredLanguage:'sw',urgency:'standard'};
 assert.equal(rules.routingFit(scope,need).eligible,true);
 for(const patch of [{region:'Unknown'},{district:'Ilala'},{preferredLanguage:'other'},{urgency:'immediate_safety'},{issueCategory:'land'},{jurisdiction:'zanzibar'}])assert.equal(rules.routingFit(scope,{...need,...patch}).eligible,false);
 assert.equal(rules.routingFit({...scope,acceptsUnclassified:false},need).eligible,false);
 assert.throws(()=>rules.normaliseRoutingScope({...scope,areas:[{region:'Mjini Magharibi',districts:[],allDistricts:true}]}));
});
test('routing is disabled by default and private candidates are owner-scoped',async()=>{
 const s=await setup(),d=await draft(s.h,s.person);
 delete process.env.HAKI_ROUTINE_ROUTING_ENABLED;
 try{assert.equal((await s.h.invoke(routing.candidates,{requestId:d.requestId},s.person)).enabled,false);await assert.rejects(offer(s,d),/not enabled/);}
 finally{process.env.HAKI_ROUTINE_ROUTING_ENABLED='true';}
 await assert.rejects(s.h.invoke(routing.candidates,{requestId:d.requestId},s.outsider),/access/);
 assert.equal([...s.h.records.values()].filter(r=>r._id.startsWith('cases:')).length,0);
});
test('provider scopes require independent review, and material edits withdraw approval',async()=>{
 const s=await setup();
 await assert.rejects(s.h.invoke(profiles.review,{profileId:s.profileId,expectedScopeVersion:1,decision:'approve',note:'TEST ONLY — self review attempt.',reviewExpiresAt:Date.now()+86400000},s.worker),/Forbidden/);
 await s.h.invoke(profiles.setAvailability,{profileId:s.profileId,availability:'paused',maxActiveRequests:1},s.worker);
 const d=await draft(s.h,s.person);assert.equal((await s.h.invoke(routing.candidates,{requestId:d.requestId},s.person)).candidates.length,0);
 await s.h.invoke(profiles.propose,{profileId:s.profileId,expectedScopeVersion:1,publicName:'TEST ONLY — amended provider',scope,availability:'accepting',maxActiveRequests:1},s.worker);
 assert.equal((await s.h.db.get(s.profileId)).status,'proposed');
 await assert.rejects(s.h.invoke(profiles.review,{profileId:s.profileId,expectedScopeVersion:1,decision:'approve',note:'TEST ONLY — stale review.',reviewExpiresAt:Date.now()+86400000},s.reviewer),/changed/);
});
test('confirmed sharing creates one auditable offer without an LSF case-officer prereview',async()=>{
 const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d),retry=await offer(s,d);
 assert.equal(first.assignmentId,retry.assignmentId);assert.equal(first.status,'offered');
 assert.equal([...s.h.records.values()].filter(r=>r._id.startsWith('cases:')).length,1);
 assert.equal([...s.h.records.values()].filter(r=>r._id.startsWith('help_routing_consents:')).length,1);
 const participants=await s.h.db.query('case_participants').withIndex('by_case',q=>q.eq('caseId',first.caseId)).collect();
 assert.deepEqual(participants.map(p=>p.role),['beneficiary']);assert.equal((await s.h.db.get(first.caseId)).createdBy,s.person);
 await assert.rejects(s.h.invoke(cases.getCase,{caseId:first.caseId},s.worker),/access/i);
 await assert.rejects(s.h.invoke(routing.acceptedRequest,{consentId:first.consentId},s.worker),/access/i);
 await assert.rejects(s.h.invoke(cases.offerAssignment,{caseId:first.caseId,assigneeId:s.worker},s.reviewer),/sharing permission/i);
 await assert.rejects(s.h.invoke(cases.reassignCase,{caseId:first.caseId,newAssigneeId:s.worker,reason:'TEST ONLY — bypass attempt.'},s.reviewer),/permission/i);
 await assert.rejects(offer(s,d,{contextRevision:999}),/different reviewed/);
 const evidence=await s.h.db.get(first.consentId);assert.equal(evidence.providerName,'TEST ONLY — provider');assert.equal(evidence.locale,'sw');
 await s.h.db.patch(s.profileId,{publicName:'TEST ONLY — renamed later'});
 assert.equal((await s.h.invoke(routing.status,{requestId:d.requestId},s.person)).attempts[0].providerName,'TEST ONLY — provider');
});
test('capacity is reserved at offer time; acceptance excludes only its own reservation',async()=>{
 const s=await setup({max:1}),d=await draft(s.h,s.person),first=await offer(s,d);
 const secondPerson=await s.h.user(),second=await draft(s.h,secondPerson),secondState={...s,person:secondPerson};
 assert.equal((await s.h.invoke(routing.candidates,{requestId:second.requestId},secondPerson)).candidates.length,0);
 await assert.rejects(offer(secondState,second),/eligible alternative/);
 assert.equal((await s.h.db.get(second.requestId)).status,'draft','failed dispatch must not submit or partially share another request');
 await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker);
 assert.equal((await s.h.db.get(first.caseId)).status,'assigned');
 assert.equal((await s.h.invoke(cases.getCase,{caseId:first.caseId},s.worker)).case.beneficiaryId,s.person);
 assert.match((await s.h.invoke(routing.acceptedRequest,{consentId:first.consentId},s.worker)).description,/TEST ONLY/);
 await assert.rejects(s.h.invoke(routing.acceptedRequest,{consentId:first.consentId},s.outsider),/access/);
});
test('decline finds an alternative and sharing with that destination needs a fresh confirmation',async()=>{
 const s=await setup(),alternative=await provider(s.h,s.reviewer),d=await draft(s.h,s.person),first=await offer(s,d);
 await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'declined',reason:'TEST ONLY — conflict of interest.'},s.worker);
 const matches=await s.h.invoke(routing.candidates,{requestId:d.requestId},s.person);
 assert.equal(matches.candidates.some(c=>c.providerId===s.worker),false);assert.equal(matches.candidates[0].providerId,alternative.worker);
 assert.equal([...s.h.records.values()].filter(r=>r._id.startsWith('case_assignments:')).length,1,'alternative search must not disclose to another provider');
 const current=await s.h.db.get(d.requestId),next=await offer({...s,...alternative},{...d,version:current.version},{clientActionId:'new-destination-consent'});
 assert.equal(next.caseId,first.caseId);assert.equal(next.status,'offered');
 await s.h.invoke(cases.respondToAssignment,{assignmentId:next.assignmentId,response:'accepted'},alternative.worker);
 await assert.rejects(s.h.invoke(cases.getCase,{caseId:first.caseId},s.worker),/access/i);
});
test('late acceptance persists expiry without granting access; expiry replay is harmless',async()=>{
 const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d);
 await s.h.db.patch(first.consentId,{expiresAt:Date.now()-1});await s.h.db.patch(first.assignmentId,{expiresAt:Date.now()-1});
 const result=await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker);
 assert.equal(result.status,'expired');assert.equal((await s.h.db.get(first.assignmentId)).status,'expired');
 assert.equal((await s.h.invoke(routing.expireOffer,{consentId:first.consentId})).expired,false);
 await assert.rejects(s.h.invoke(cases.getCase,{caseId:first.caseId},s.worker),/access/i);
});
test('revocation stops provider access and withdrawal cannot recreate or resend the request',async()=>{
 const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d);
 await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker);
 await assert.rejects(s.h.invoke(routing.revokeSharing,{consentId:first.consentId},s.outsider),/access/);
 await s.h.invoke(routing.revokeSharing,{consentId:first.consentId},s.person);
 assert.equal((await s.h.db.get(first.caseId)).status,'assignment_pending');
 await assert.rejects(s.h.invoke(cases.getCase,{caseId:first.caseId},s.worker),/access/i);
 await assert.rejects(s.h.invoke(routing.acceptedRequest,{consentId:first.consentId},s.worker),/access/i);
 await s.h.invoke(routing.withdraw,{requestId:d.requestId},s.person);
 assert.equal((await s.h.db.get(d.requestId)).status,'withdrawn');assert.equal((await s.h.db.get(first.caseId)).status,'closed_unresolved');
 const replay=await offer(s,d);assert.equal(replay.status,'revoked');assert.equal(replay.assignmentId,first.assignmentId);
});
test('specialist safety, expired review and changed scope do not silently enter routine dispatch',async()=>{
 const s=await setup(),d=await draft(s.h,s.person,{urgency:'immediate_safety'});
 assert.equal((await s.h.invoke(routing.candidates,{requestId:d.requestId},s.person)).outcome,'specialist_support');
 await assert.rejects(offer(s,d),/eligible alternative/);assert.equal((await s.h.db.get(d.requestId)).status,'draft');
 const normal=await draft(s.h,s.person),first=await offer(s,normal);
 await s.h.db.patch(s.profileId,{scopeVersion:2});
 await assert.rejects(s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker),/scope changed/);
 assert.equal((await s.h.db.get(first.assignmentId)).status,'offered');
 await s.h.db.patch(s.profileId,{scopeVersion:1,reviewExpiresAt:Date.now()-1});
 await assert.rejects(s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker),/no longer eligible/);
});
test('personal danger and an explicit human request are held even when the urgency control was left at its default',async()=>{
 const s=await setup();
 for(const [description,outcome] of [['Mume wangu ananipiga. Nahitaji msaada.','specialist_support'],['I want to talk to a human agent about my problem.','human_requested']]){
  const d=await draft(s.h,s.person,{description});assert.equal((await s.h.invoke(routing.candidates,{requestId:d.requestId},s.person)).outcome,outcome);
  await assert.rejects(offer(s,d),/eligible alternative/);assert.equal((await s.h.db.get(d.requestId)).status,'draft');
 }
 const info=await draft(s.h,s.person,{description:'Ni nini ukatili wa nyumbani? Nataka maelezo.'});
 assert.equal((await s.h.invoke(routing.candidates,{requestId:info.requestId},s.person)).outcome,'matches');
});
test('organisational acceptance rechecks the agreement and only the named authorised worker gains access',async()=>{
 const h=harness(),person=await h.user(),reviewer=await h.user('admin'),worker=await h.user(),outsider=await h.user();
 const organizationId=await h.db.insert('justice_service_organizations',{name:'TEST ONLY — legal aid organisation',verificationStatus:'verified',referralAgreementStatus:'active',safeguardingReady:true,dataSharingAgreementVersion:'synthetic-agreement-v1'});
 const membership=await h.db.insert('role_assignments',{userId:worker,role:'provider_staff',organizationId,status:'active'});
 const p=await h.invoke(profiles.propose,{organizationId,publicName:'TEST ONLY — organisation worker',scope,availability:'accepting',maxActiveRequests:2},worker);
 await h.invoke(profiles.review,{profileId:p.profileId,expectedScopeVersion:1,decision:'approve',note:'TEST ONLY — reviewed scope and organisation agreement.',reviewExpiresAt:Date.now()+86400000},reviewer);
 const s={h,person,reviewer,worker,...p},d=await draft(h,person),first=await offer(s,d);
 await h.db.patch(organizationId,{referralAgreementStatus:'suspended'});
 await assert.rejects(h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},worker),/no longer eligible/);
 await h.db.patch(organizationId,{referralAgreementStatus:'active'});
 await h.db.patch(organizationId,{dataSharingAgreementVersion:'synthetic-agreement-v2'});
 await assert.rejects(h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},worker),/no longer eligible/);
 await h.db.patch(organizationId,{dataSharingAgreementVersion:'synthetic-agreement-v1'});
 await h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},worker);
 await h.db.insert('role_assignments',{userId:outsider,role:'provider_staff',organizationId,status:'active'});
 await assert.rejects(h.invoke(cases.getCase,{caseId:first.caseId},outsider),/access/i);
 await h.db.patch(membership,{status:'revoked'});
 await assert.rejects(h.invoke(cases.getCase,{caseId:first.caseId},worker),/access/i);
});
test('rematching is bounded and does not close an unresolved need or disclose to the next provider',async()=>{
 const s=await setup(),providers=[s,await provider(s.h,s.reviewer),await provider(s.h,s.reviewer)];
 await provider(s.h,s.reviewer);const d=await draft(s.h,s.person);
 for(let i=0;i<3;i++){
  const current=await s.h.db.get(d.requestId),first=await offer({...s,...providers[i]},{...d,version:current.version},{clientActionId:`bounded-attempt-${i}`});
  await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'declined'},providers[i].worker);
 }
 const next=await s.h.invoke(routing.candidates,{requestId:d.requestId},s.person);
 assert.equal(next.outcome,'review_needed');assert.equal(next.candidates.length,0);
 assert.equal([...s.h.records.values()].filter(r=>r._id.startsWith('case_assignments:')).length,3);
 const record=await s.h.db.query('cases').withIndex('by_source_request',q=>q.eq('sourceRequestId',d.requestId)).unique();assert.equal(record.status,'assignment_pending');
});
test('proximity uses approximate opted-in location, then a reviewed public office after expiry',async()=>{
 const s=await setup(),d=await draft(s.h,s.person),now=Date.now(),origin={latitude:-6.8,longitude:39.2};
 const sharedLocation=await s.h.db.insert('paralegal_locations',{userId:s.worker,latitude:origin.latitude+0.01,longitude:origin.longitude,capturedAt:now,expiresAt:now+300000});
 let candidate=(await s.h.invoke(routing.candidates,{requestId:d.requestId,origin},s.person)).candidates[0];
 assert.equal(candidate.distanceKm,1);assert.equal(candidate.distanceKind,'approximate_live_area');
 assert.equal('latitude' in candidate,false);assert.equal('longitude' in candidate,false);
 await s.h.db.patch(sharedLocation,{expiresAt:now-1});
 candidate=(await s.h.invoke(routing.candidates,{requestId:d.requestId,origin},s.person)).candidates[0];
 assert.equal(candidate.distanceKm,null);assert.equal(candidate.distanceKind,'area_only');assert.equal('latitude' in candidate,false);
 const office=await s.h.db.insert('justice_services',{name:'TEST ONLY — public meeting office',...origin,active:true,visibility:'public',verificationStatus:'verified',servicePointType:'legal_aid_provider',classification:'public',nextReviewAt:now+86400000});
 await s.h.db.patch(s.profileId,{publicMeetingServiceId:office});
 candidate=(await s.h.invoke(routing.candidates,{requestId:d.requestId,origin},s.person)).candidates[0];
 assert.equal(candidate.distanceKm,0);assert.equal(candidate.distanceKind,'straight_line_to_public_office');assert.equal(candidate.meetingServiceId,office);assert.equal('latitude' in candidate,false);
 await s.h.db.patch(office,{latitude:undefined,longitude:undefined});
 candidate=(await s.h.invoke(routing.candidates,{requestId:d.requestId,origin},s.person)).candidates[0];assert.equal(candidate.distanceKm,null);assert.equal(candidate.meetingServiceId,office,'a public office without coordinates should still be usable');
 await s.h.db.patch(office,{...origin,classification:'restricted'});
 candidate=(await s.h.invoke(routing.candidates,{requestId:d.requestId,origin},s.person)).candidates[0];assert.equal(candidate.distanceKm,null);assert.equal(candidate.meetingServiceId,undefined);
 await s.h.db.patch(office,{classification:'public',servicePointType:'safe_house'});
 candidate=(await s.h.invoke(routing.candidates,{requestId:d.requestId,origin},s.person)).candidates[0];assert.equal(candidate.distanceKm,null);assert.equal(candidate.meetingServiceId,undefined);
 assert.equal('origin' in await s.h.db.get(d.requestId),false);
});
const askSupport=(s,d,extra={})=>s.h.invoke(routing.submitForSupport,{requestId:d.requestId,expectedVersion:d.version,contextRevision:d.contextRevision,clientActionId:`support-${d.requestId.replaceAll(':','-')}`,askForHuman:true,...extra},s.person);
test('an unsure web request stays unclassified and can match a reviewed general-intake provider',async()=>{
 const s=await setup();
 const value=webDraft.reviewWebDraft(webDraft.updateWebDraft(webDraft.newWebDraft(new URLSearchParams()),{story:'TEST ONLY — issue type is not known.',region:'Dar es Salaam',district:'Kinondoni'}));
 assert.equal(value.issue,undefined);assert.equal(value.context.facts.find(f=>f.field==='issueCategory').value,'unknown');
 const saved=await s.h.invoke(help.saveDraft,{clientRequestId:value.id,locale:value.locale,intakeVersion:2,intakeContext:value.context,description:value.story,issueCategory:value.issue,region:value.region,district:value.district,safeContactMethod:value.contact,preferredLanguage:value.locale,urgency:value.urgency},s.person);
 const match=await s.h.invoke(routing.candidates,{requestId:saved.requestId},s.person);assert.equal(match.outcome,'matches');assert.ok(match.candidates[0].reasons.includes('general_intake'));
});
test('an open or accepted offer is shown as progress rather than a fresh recipient choice',async()=>{
 const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d);
 assert.equal((await s.h.invoke(routing.candidates,{requestId:d.requestId},s.person)).outcome,'offer_pending');
 await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker);
 assert.equal((await s.h.invoke(routing.candidates,{requestId:d.requestId},s.person)).outcome,'assistance_active');
});
test('ordinary requests are not automatically sent to staff; explicit support actions have replay-safe receipts',async()=>{
 const s=await setup(),d=await draft(s.h,s.person);
 await assert.rejects(askSupport(s,d,{askForHuman:false}),/Choose a provider/);
 const first=await askSupport(s,d),replay=await askSupport(s,d);assert.equal(first.exceptionId,replay.exceptionId);
 await assert.rejects(askSupport(s,d,{askForHuman:false}),/different reviewed/);
 const current=await s.h.db.get(d.requestId);
 const again=await askSupport(s,{...d,version:current.version},{clientActionId:'second-support-action'});assert.equal(again.exceptionId,first.exceptionId);
 await s.h.invoke(exceptions.claim,{id:first.exceptionId},s.reviewer);
 const row=await s.h.db.get(first.exceptionId);
 await s.h.invoke(exceptions.respond,{id:first.exceptionId,expectedUpdatedAt:row.updatedAt,reply:'TEST ONLY — please review the next step in this request.'},s.reviewer);
 const after=await askSupport(s,{...d,version:current.version},{clientActionId:'second-support-action'});assert.equal(after.status,'resolved');assert.equal(after.exceptionId,first.exceptionId);
 assert.equal([...s.h.records.values()].filter(r=>r._id.startsWith('help_exceptions:')).length,1);
 assert.equal([...s.h.records.values()].filter(r=>r._id.startsWith('cases:')).length,0);
 assert.match((await s.h.invoke(routing.status,{requestId:d.requestId},s.person)).exceptions[0].reply,/TEST ONLY/);
});
test('no-match exceptions stay separate from provider offers and queue lists exclude the narrative',async()=>{
 const s=await setup(),d=await draft(s.h,s.person,{safeContactMethod:'phone',safeContactValue:'+255 700 000 000'});await s.h.invoke(profiles.setAvailability,{profileId:s.profileId,availability:'paused',maxActiveRequests:2},s.worker);
 const first=await askSupport(s,d,{askForHuman:true});const row=await s.h.db.get(first.exceptionId);assert.equal(row.reason,'no_match');assert.equal(row.scope,'support');
 const queue=await s.h.invoke(exceptions.queue,{scope:'support',status:'open',paginationOpts:{numItems:12,cursor:null}},s.reviewer);
 assert.equal(queue.page.length,1);assert.equal('description' in queue.page[0],false);assert.equal('request' in queue.page[0],false);assert.equal('safeContactValue' in queue.page[0],false);
 await assert.rejects(s.h.invoke(exceptions.detail,{id:row._id},s.reviewer),/responsibility/);
 await s.h.invoke(exceptions.claim,{id:row._id},s.reviewer);const opened=await s.h.invoke(exceptions.detail,{id:row._id},s.reviewer);assert.match(opened.request.description,/TEST ONLY/);assert.equal(opened.request.safeContactValue,'+255 700 000 000');
 const other=await s.h.user('staff');await assert.rejects(s.h.invoke(exceptions.claim,{id:row._id},other),/Another/);await assert.rejects(s.h.invoke(exceptions.detail,{id:row._id},other),/responsibility/);
});
test('safeguarding exceptions require a separate role and do not leak into the ordinary queue',async()=>{
 const s=await setup(),d=await draft(s.h,s.person,{description:'Mume wangu ananipiga. Nahitaji msaada.'}),staff=await s.h.user('staff'),specialist=await s.h.user('safeguarding_officer');
 const first=await askSupport(s,d);assert.equal((await s.h.db.get(first.exceptionId)).scope,'safeguarding');
 await assert.rejects(s.h.invoke(exceptions.queue,{scope:'safeguarding',status:'open',paginationOpts:{numItems:12,cursor:null}},staff),/Forbidden/);
 const ordinary=await s.h.invoke(exceptions.queue,{scope:'support',status:'open',paginationOpts:{numItems:12,cursor:null}},staff);assert.equal(ordinary.page.length,0);
 await assert.rejects(s.h.invoke(exceptions.claim,{id:first.exceptionId},staff),/Forbidden/);
 await s.h.invoke(exceptions.claim,{id:first.exceptionId},specialist);assert.ok((await s.h.invoke(exceptions.detail,{id:first.exceptionId},specialist)).request);
});
test('withdrawing an ordinary request cancels the exception and blocks further private opening or replies',async()=>{
 const s=await setup(),d=await draft(s.h,s.person),first=await askSupport(s,d);await s.h.invoke(exceptions.claim,{id:first.exceptionId},s.reviewer);
 const before=await s.h.db.get(first.exceptionId);await s.h.invoke(help.withdrawMyRequest,{requestId:d.requestId},s.person);
 assert.equal((await s.h.db.get(first.exceptionId)).status,'cancelled');assert.equal((await s.h.invoke(exceptions.detail,{id:first.exceptionId},s.reviewer)).request,null);
 await assert.rejects(s.h.invoke(exceptions.respond,{id:first.exceptionId,expectedUpdatedAt:before.updatedAt,reply:'TEST ONLY — this must not be sent.'},s.reviewer),/latest|withdrawn/);
 assert.equal((await askSupport(s,d)).status,'cancelled');
});
test('professional and admin accounts can track their own beneficiary request without reading another person’s request',async()=>{
 const s=await setup();s.person=s.reviewer;const d=await draft(s.h,s.person),first=await offer(s,d);
 const own=await s.h.invoke(help.getMyRequest,{requestId:d.requestId},s.person);assert.equal(own.caseId,first.caseId);
 const otherAdmin=await s.h.user('admin');assert.equal(await s.h.invoke(help.getMyRequest,{requestId:d.requestId},otherAdmin),null);
});


test('cross-jurisdiction scope still requires declared coverage and consistent request jurisdiction',()=>{
 const combined=rules.normaliseRoutingScope({...scope,jurisdiction:'both',areas:[...scope.areas,{region:'Mjini Magharibi',districts:[],allDistricts:true}]});
 const need={region:'Mjini Magharibi',district:'Mjini',preferredLanguage:'sw',urgency:'standard'};
 assert.equal(rules.routingFit(combined,need).eligible,true);
 assert.equal(rules.routingFit(combined,{...need,jurisdiction:'tanzania_mainland'}).eligible,false);
 assert.equal(rules.routingFit(combined,{...need,region:'Arusha'}).eligible,false);
 assert.throws(()=>rules.normaliseRoutingScope({...combined,areas:[{region:'Unknown',allDistricts:true,districts:[]}]}));
});
test('an administrator cannot declare provider capacity, and legacy availability needs owner confirmation',async()=>{
 const s=await setup(),d=await draft(s.h,s.person);
 await assert.rejects(s.h.invoke(profiles.propose,{profileId:s.profileId,userId:s.worker,expectedScopeVersion:1,publicName:'TEST ONLY — provider',scope,availability:'accepting',maxActiveRequests:20},s.reviewer),/declare their own/);
 await assert.rejects(s.h.invoke(profiles.setAvailability,{profileId:s.profileId,availability:'accepting',maxActiveRequests:20},s.reviewer),/access denied/);
 await s.h.db.patch(s.profileId,{availabilityDeclaredBy:undefined,availabilityDeclaredAt:undefined});
 assert.equal((await s.h.invoke(routing.candidates,{requestId:d.requestId},s.person)).candidates.length,0);
 await s.h.invoke(profiles.setAvailability,{profileId:s.profileId,availability:'accepting',maxActiveRequests:2},s.worker);
 assert.equal((await s.h.invoke(routing.candidates,{requestId:d.requestId},s.person)).candidates.length,1);
});
test('an explicit human request in desired help is not silently routed to a provider',async()=>{
 const s=await setup(),d=await draft(s.h,s.person,{desiredHelp:'I want to talk to a human agent.'});
 assert.equal((await s.h.invoke(routing.candidates,{requestId:d.requestId},s.person)).outcome,'human_requested');
 await assert.rejects(offer(s,d),/eligible alternative/);
});
test('draft attachment removal is owner/version scoped, replay safe and excluded from the provider case',async()=>{
 const s=await setup(),d=await draft(s.h,s.person);
 const removed=await s.h.db.insert('request_attachments',{requestId:d.requestId,ownerId:s.person,storageId:'synthetic-voice',filename:'voice.m4a',mimeType:'audio/mp4',size:200});
 const kept=await s.h.db.insert('request_attachments',{requestId:d.requestId,ownerId:s.person,storageId:'synthetic-document',filename:'evidence.pdf',mimeType:'application/pdf',size:200});
 const args={requestId:d.requestId,attachmentId:removed,expectedVersion:d.version};
 await assert.rejects(s.h.invoke(help.removeDraftAttachment,args,s.outsider),/access denied/);
 await assert.rejects(s.h.invoke(help.removeDraftAttachment,{...args,expectedVersion:999},s.person),/draft changed/);
 const result=await s.h.invoke(help.removeDraftAttachment,args,s.person);
 assert.equal(result.version,d.version+1);assert.equal((await s.h.db.get(d.requestId)).hasDocuments,true);
 assert.equal((await s.h.invoke(help.removeDraftAttachment,args,s.person)).version,result.version);
 const sent=await offer(s,{...d,version:result.version});
 const files=await s.h.db.query('case_documents').withIndex('by_case',q=>q.eq('caseId',sent.caseId)).collect();
 assert.equal(files.length,1);assert.equal(files[0].storageId,'synthetic-document');
 await assert.rejects(s.h.invoke(help.removeDraftAttachment,{...args,attachmentId:kept,expectedVersion:result.version},s.person),/Only draft/);
 assert.ok(await s.h.db.get(removed),'removal from sharing does not falsely claim storage erasure');
});

test('provider setup choices are self scoped and include only current authorised affiliations',async()=>{
 const s=await setup(),own=await s.h.invoke(profiles.setupOptions,{},s.worker);
 assert.deepEqual(own.contexts.map(item=>item.key),['independent']);assert.equal(own.profiles[0]._id,s.profileId);
 assert.equal((await s.h.invoke(profiles.setupOptions,{},s.person)).contexts.length,0);
 await assert.rejects(s.h.invoke(profiles.setupOptions,{}),/Unauthenticated|authenticated|Unauthorized|sign in/i);
 const organizationId=await s.h.db.insert('justice_service_organizations',{name:'TEST ONLY — organisation',verificationStatus:'verified',referralAgreementStatus:'active',safeguardingReady:true,dataSharingAgreementVersion:'synthetic-v1'});
 const membership=await s.h.db.insert('role_assignments',{userId:s.worker,role:'paralegal',organizationId,status:'active'});
 const affiliated=await s.h.invoke(profiles.setupOptions,{},s.worker);assert.deepEqual(affiliated.contexts.map(item=>item.key),[organizationId]);
 await s.h.db.patch(organizationId,{referralAgreementStatus:'suspended'});assert.equal((await s.h.invoke(profiles.setupOptions,{},s.worker)).contexts.length,0);
 await s.h.db.patch(membership,{status:'revoked'});assert.deepEqual((await s.h.invoke(profiles.setupOptions,{},s.worker)).contexts.map(item=>item.key),['independent']);
 assert.equal((await s.h.invoke(profiles.setupOptions,{},s.outsider)).profiles.length,0);
});

test('the scope review queue is staff-only and reports current eligibility without beneficiary details',async()=>{
 const s=await setup(),args={status:'approved',paginationOpts:{numItems:12,cursor:null}};
 await assert.rejects(s.h.invoke(profiles.reviewQueue,args,s.person),/Forbidden/);
 let page=await s.h.invoke(profiles.reviewQueue,args,s.reviewer);
 assert.equal(page.page[0]._id,s.profileId);assert.equal(page.page[0].professionalCurrent,true);assert.equal('description' in page.page[0],false);assert.equal('safeContactValue' in page.page[0],false);
 await s.h.db.patch(s.worker,{isDeleted:true});
 page=await s.h.invoke(profiles.reviewQueue,args,s.reviewer);assert.equal(page.page[0].professionalCurrent,false);
});

test('exception release removes private access and a later claim advances the concurrency token',async()=>{
 const s=await setup(),staff=await s.h.user('staff'),other=await s.h.user('staff'),d=await draft(s.h,s.person),result=await askSupport(s,d);
 await s.h.invoke(exceptions.claim,{id:result.exceptionId},staff);const row=await s.h.db.get(result.exceptionId);
 await assert.rejects(s.h.invoke(exceptions.release,{id:row._id,expectedUpdatedAt:row.updatedAt},other),/assigned to you/);
 await s.h.invoke(exceptions.release,{id:row._id,expectedUpdatedAt:row.updatedAt},staff);
 const released=await s.h.db.get(row._id);assert.equal(released.status,'open');assert.equal(released.assignedTo,undefined);assert.ok(released.updatedAt>row.updatedAt);
 await assert.rejects(s.h.invoke(exceptions.detail,{id:row._id},staff),/responsibility/);
 await s.h.invoke(exceptions.claim,{id:row._id},other);assert.ok((await s.h.db.get(row._id)).updatedAt>released.updatedAt);
 await assert.rejects(s.h.invoke(exceptions.respond,{id:row._id,expectedUpdatedAt:row.updatedAt,reply:'TEST ONLY — old response.'},staff),/latest exception/);
});
test('only a manager can move exception ownership, and the previous operator immediately loses private access',async()=>{
 const s=await setup(),staff=await s.h.user('staff'),other=await s.h.user('staff'),d=await draft(s.h,s.person),result=await askSupport(s,d);
 await s.h.invoke(exceptions.claim,{id:result.exceptionId},staff);const row=await s.h.db.get(result.exceptionId),args={id:row._id,expectedUpdatedAt:row.updatedAt,assigneeId:other,reason:'absence'};
 await assert.rejects(s.h.invoke(exceptions.reassign,args,staff),/Forbidden/);
 await s.h.invoke(exceptions.reassign,args,s.reviewer);
 await assert.rejects(s.h.invoke(exceptions.detail,{id:row._id},staff),/responsibility/);
 assert.match((await s.h.invoke(exceptions.detail,{id:row._id},other)).request.description,/TEST ONLY/);
 await assert.rejects(s.h.invoke(exceptions.reassign,{...args,assigneeId:staff},s.reviewer),/latest active/);
 assert.equal((await s.h.invoke(routing.status,{requestId:d.requestId},s.person)).exceptions[0].status,'in_progress');
});
test('safeguarding assignment never grants an ordinary staff member specialist access',async()=>{
 const s=await setup(),staff=await s.h.user('staff'),specialist=await s.h.user('safeguarding_officer'),d=await draft(s.h,s.person,{urgency:'immediate_safety'}),result=await askSupport(s,d),row=await s.h.db.get(result.exceptionId);
 const options=await s.h.invoke(exceptions.assignees,{scope:'safeguarding'},s.reviewer);
 assert.equal(options.candidates.some(item=>item.id===staff),false);assert.equal(options.candidates.some(item=>item.id===specialist),true);
 assert.deepEqual(Object.keys(options.candidates[0]).sort(),['id','name']);
 await assert.rejects(s.h.invoke(exceptions.assignees,{scope:'support'},staff),/Forbidden/);
 await assert.rejects(s.h.invoke(exceptions.reassign,{id:row._id,expectedUpdatedAt:row.updatedAt,assigneeId:staff,reason:'specialist'},s.reviewer),/exception scope/);
 await s.h.invoke(exceptions.reassign,{id:row._id,expectedUpdatedAt:row.updatedAt,assigneeId:specialist,reason:'specialist'},s.reviewer);
 await assert.rejects(s.h.invoke(exceptions.detail,{id:row._id},staff),/Forbidden/);
 assert.ok((await s.h.invoke(exceptions.detail,{id:row._id},specialist)).request);
});

async function teamSetup(){
 const h=harness(),person=await h.user(),reviewer=await h.user('admin'),outsider=await h.user();
 const organizationId=await h.db.insert('justice_service_organizations',{name:'TEST ONLY — team organisation',verificationStatus:'verified',referralAgreementStatus:'active',safeguardingReady:true,dataSharingAgreementVersion:'team-agreement-v1'});
 const source=await provider(h,reviewer,{organizationId}),target=await provider(h,reviewer,{organizationId});
 const s={h,person,reviewer,outsider,organizationId,...source,target},d=await draft(h,person),first=await offer(s,d);
 await h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},source.worker);
 await h.invoke(profiles.coordinatorAuthority,{organizationId,userId:source.worker,decision:'grant',validUntil:Date.now()+86400000},reviewer);
 return {...s,d,first};
}
const proposeTeam=s=>s.h.invoke(routing.proposeTeamHandover,{consentId:s.first.consentId,profileId:s.target.profileId,scopeVersion:s.target.scopeVersion,reason:'specialist',clientActionId:'team-proposal-synthetic'},s.worker);
async function confirmTeam(s,proposal,patch={}){
 const row=await s.h.db.get(proposal.proposalId);
 return s.h.invoke(routing.confirmTeamHandover,{proposalId:row._id,expectedVersion:row.requestVersion,contextRevision:row.contextRevision,scopeVersion:row.targetScopeVersion,clientActionId:'team-confirm-synthetic',disclosureVersion:'provider-sharing-v1',...patch},s.person);
}
test('coordinator authority is independent, expiring and scoped; it grants no blanket case access',async()=>{
 const s=await teamSetup();
 assert.equal((await s.h.invoke(profiles.coordinatorContexts,{},s.worker))[0].organizationId,s.organizationId);
 assert.equal((await s.h.invoke(profiles.coordinatorContexts,{},s.target.worker)).length,0);
 await assert.rejects(s.h.invoke(profiles.teamScopes,{organizationId:s.organizationId,paginationOpts:{numItems:12,cursor:null}},s.target.worker),/coordinator authority/);
 const team=await s.h.invoke(profiles.teamScopes,{organizationId:s.organizationId,paginationOpts:{numItems:12,cursor:null}},s.worker);
 assert.equal(team.page.length,2);assert.equal('description' in team.page[0],false);assert.equal('caseId' in team.page[0],false);
 await assert.rejects(s.h.invoke(cases.getCase,{caseId:s.first.caseId},s.target.worker),/access/i);
 await assert.rejects(s.h.invoke(profiles.coordinatorAuthority,{organizationId:s.organizationId,userId:s.worker,decision:'grant',validUntil:Date.now()+86400000},s.worker),/Forbidden/);
 await s.h.invoke(profiles.coordinatorAuthority,{organizationId:s.organizationId,userId:s.worker,decision:'revoke'},s.reviewer);
 assert.equal((await s.h.invoke(profiles.coordinatorContexts,{},s.worker)).length,0);
 await assert.rejects(proposeTeam(s),/coordinator authority/);
});
test('team proposal discloses nothing to the colleague until owner confirmation and their acceptance',async()=>{
 const s=await teamSetup(),proposal=await proposeTeam(s),retry=await proposeTeam(s);
 assert.equal(proposal.proposalId,retry.proposalId);
 assert.equal((await s.h.db.get(s.first.consentId)).status,'accepted');
 await assert.rejects(s.h.invoke(cases.getCase,{caseId:s.first.caseId},s.target.worker),/access/i);
 await assert.rejects(s.h.invoke(routing.teamProposals,{requestId:s.d.requestId},s.outsider),/access/i);
 const visible=await s.h.invoke(routing.teamProposals,{requestId:s.d.requestId},s.person);assert.equal(visible[0].available,true);assert.equal(visible[0].name,'TEST ONLY — provider');assert.equal('description' in visible[0],false);
 const next=await confirmTeam(s,proposal),again=await confirmTeam(s,proposal);assert.equal(next.consentId,again.consentId);assert.equal(next.status,'offered');
 assert.equal((await s.h.db.get(s.first.consentId)).status,'revoked');
 await assert.rejects(s.h.invoke(cases.getCase,{caseId:s.first.caseId},s.worker),/access/i);
 await assert.rejects(s.h.invoke(cases.getCase,{caseId:s.first.caseId},s.target.worker),/access/i);
 await s.h.invoke(cases.respondToAssignment,{assignmentId:next.assignmentId,response:'accepted'},s.target.worker);
 assert.equal((await s.h.invoke(cases.getCase,{caseId:s.first.caseId},s.target.worker)).case.beneficiaryId,s.person);
 assert.equal([...s.h.records.values()].filter(row=>row._id.startsWith('cases:')).length,1);
});
test('refusing or expiring a team proposal preserves the current helper and exposes no new recipient',async()=>{
 const declined=await teamSetup(),proposal=await proposeTeam(declined);
 await declined.h.invoke(routing.dismissTeamProposal,{proposalId:proposal.proposalId},declined.person);
 await assert.rejects(confirmTeam(declined,proposal),/no longer available/);
 assert.equal((await declined.h.db.get(declined.first.consentId)).status,'accepted');
 const expired=await teamSetup(),old=await proposeTeam(expired);await expired.h.db.patch(old.proposalId,{expiresAt:Date.now()-1});
 assert.equal((await expired.h.invoke(routing.teamProposals,{requestId:expired.d.requestId},expired.person))[0].status,'expired');
 await assert.rejects(confirmTeam(expired,old),/no longer available/);assert.equal((await expired.h.db.get(expired.first.consentId)).status,'accepted');
});
test('a changed or unavailable team target cannot partially revoke the original permission',async()=>{
 for(const change of ['capacity','scope','agreement','coordinator']){
  const s=await teamSetup(),proposal=await proposeTeam(s);
  if(change==='capacity')await s.h.db.patch(s.target.profileId,{maxActiveRequests:0});
  if(change==='scope')await s.h.db.patch(s.target.profileId,{scopeVersion:2});
  if(change==='agreement')await s.h.db.patch(s.organizationId,{dataSharingAgreementVersion:'team-agreement-v2'});
  if(change==='coordinator')await s.h.invoke(profiles.coordinatorAuthority,{organizationId:s.organizationId,userId:s.worker,decision:'revoke'},s.reviewer);
  await assert.rejects(confirmTeam(s,proposal),/no longer available/);
  assert.equal((await s.h.db.get(s.first.consentId)).status,'accepted');assert.equal((await s.h.db.get(s.first.assignmentId)).status,'accepted');
  if(change==='agreement')await assert.rejects(s.h.invoke(cases.getCase,{caseId:s.first.caseId},s.worker),/access/i);
  else assert.equal((await s.h.invoke(cases.getCase,{caseId:s.first.caseId},s.worker)).case.beneficiaryId,s.person);
 }
});
test('team proposals reject another organisation, concurrent proposals and active appointment conflicts',async()=>{
 const s=await teamSetup(),other=await provider(s.h,s.reviewer);
 await assert.rejects(s.h.invoke(routing.proposeTeamHandover,{consentId:s.first.consentId,profileId:other.profileId,scopeVersion:other.scopeVersion,reason:'coverage',clientActionId:'team-wrong-organisation'},s.worker),/eligible colleague/);
 await proposeTeam(s);
 await assert.rejects(s.h.invoke(routing.proposeTeamHandover,{consentId:s.first.consentId,profileId:s.target.profileId,scopeVersion:s.target.scopeVersion,reason:'workload',clientActionId:'team-concurrent-proposal'},s.worker),/existing proposal/);
 const meeting=await teamSetup();await meeting.h.db.insert('case_appointments',{caseId:meeting.first.caseId,status:'scheduled'});
 await assert.rejects(proposeTeam(meeting),/scheduled appointment/);assert.equal((await meeting.h.db.get(meeting.first.consentId)).status,'accepted');
});

test('failure after source revocation rolls the entire team confirmation back',async()=>{
 const s=await teamSetup(),proposal=await proposeTeam(s),before=[...s.h.records.values()].filter(row=>row._id.startsWith('help_routing_consents:')).length;
 process.env.HAKI_ROUTING_OFFER_HOURS='0';
 try{await assert.rejects(confirmTeam(s,proposal),/timeout configuration/);}finally{delete process.env.HAKI_ROUTING_OFFER_HOURS;}
 assert.equal((await s.h.db.get(s.first.consentId)).status,'accepted');assert.equal((await s.h.db.get(s.first.assignmentId)).status,'accepted');
 assert.equal((await s.h.db.get(s.first.caseId)).status,'assigned');assert.equal((await s.h.db.get(proposal.proposalId)).status,'proposed');
 assert.equal([...s.h.records.values()].filter(row=>row._id.startsWith('help_routing_consents:')).length,before);
 assert.ok((await s.h.invoke(cases.getCase,{caseId:s.first.caseId},s.worker)).case);
 await assert.rejects(s.h.invoke(cases.getCase,{caseId:s.first.caseId},s.target.worker),/access/i);
});

test('a coordinator cannot confirm for the beneficiary and another worker cannot dismiss their proposal',async()=>{
 const s=await teamSetup(),proposal=await proposeTeam(s);
 await assert.rejects(confirmTeam({...s,person:s.worker},proposal),/access denied/);
 await assert.rejects(s.h.invoke(routing.dismissTeamProposal,{proposalId:proposal.proposalId},s.target.worker),/access denied/);
 await assert.rejects(s.h.invoke(routing.teamOptions,{consentId:s.first.consentId},s.target.worker),/access denied/);
 const membership=await s.h.db.insert('role_assignments',{userId:s.reviewer,role:'provider_staff',organizationId:s.organizationId,status:'active'});
 await assert.rejects(s.h.invoke(profiles.coordinatorAuthority,{organizationId:s.organizationId,userId:s.reviewer,decision:'grant',validUntil:Date.now()+86400000},s.reviewer),/different authorised/);
 assert.ok(membership);assert.equal((await s.h.db.get(s.first.consentId)).status,'accepted');
});
test('expired coordinator authority makes a proposal unavailable without transferring any private access',async()=>{
 const s=await teamSetup(),proposal=await proposeTeam(s),grant=await s.h.db.query('organization_coordinator_grants').withIndex('by_organization_user',q=>q.eq('organizationId',s.organizationId).eq('userId',s.worker)).unique();
 await s.h.db.patch(grant._id,{validUntil:Date.now()-1});
 assert.equal((await s.h.invoke(routing.teamProposals,{requestId:s.d.requestId},s.person))[0].available,false);
 await assert.rejects(confirmTeam(s,proposal),/no longer available/);assert.equal((await s.h.db.get(s.first.consentId)).status,'accepted');
});

async function assertPrivateWorkDenied(s,caseId,worker){
 for(const [fn,args] of [[cases.getCase,{caseId}],[cases.listMessages,{caseId}],[cases.listDocuments,{caseId}],[cases.listTasksForCase,{caseId}],[cases.generateVoiceMessageUploadUrl,{caseId}],[cases.generateDocumentUploadUrl,{caseId}],[cases.sendMessage,{caseId,clientMessageId:'private-access-synthetic',body:'TEST ONLY — attempted reply.'}],[cases.createTask,{caseId,title:'TEST ONLY — attempted task.'}]])await assert.rejects(s.h.invoke(fn,args,worker),/Case access denied/);
 for(const fn of [cases.myCases,cases.myConversations,cases.myDocuments,cases.myAppointments,cases.myTasks])assert.equal((await s.h.invoke(fn,{},worker)).length,0);
 assert.ok((await s.h.invoke(cases.getCase,{caseId},s.person)).case,'the beneficiary retains their own case history');
}
test('accepted routine access follows current professional, profile and sharing authority across reads, lists and writes',async()=>{
 for(const change of ['professional','profile','consent','assignment','new_affiliation','withdrawal']){
  const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d);
  await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker);
  assert.ok((await s.h.invoke(cases.getCase,{caseId:first.caseId},s.worker)).case);
  if(change==='professional'){const user=await s.h.db.get(s.worker),app=await s.h.db.query('paralegal_applications').withIndex('by_email',q=>q.eq('email',user.email)).first();await s.h.db.patch(app._id,{isVerified:false});}
  if(change==='profile')await s.h.db.patch(s.profileId,{status:'suspended'});
  if(change==='consent')await s.h.db.patch(first.consentId,{status:'revoked'});
  if(change==='assignment')await s.h.db.patch(first.assignmentId,{status:'ended'});
  if(change==='new_affiliation'){const org=await s.h.db.insert('justice_service_organizations',{verificationStatus:'verified'});await s.h.db.insert('role_assignments',{userId:s.worker,role:'paralegal',organizationId:org,status:'active'});}
  if(change==='withdrawal')await s.h.db.patch(d.requestId,{status:'withdrawn'});
  await assertPrivateWorkDenied(s,first.caseId,s.worker);
  await assert.rejects(s.h.invoke(routing.acceptedRequest,{consentId:first.consentId},s.worker),/access denied/i);
 }
});
test('accepted organisational work cannot bypass changed agreement, membership or safeguarding conditions',async()=>{
 for(const change of ['agreement','version','membership','safeguarding','verification']){
  const s=await teamSetup();
  if(change==='agreement')await s.h.db.patch(s.organizationId,{referralAgreementStatus:'suspended'});
  if(change==='version')await s.h.db.patch(s.organizationId,{dataSharingAgreementVersion:'new-agreement-v2'});
  if(change==='safeguarding')await s.h.db.patch(s.organizationId,{safeguardingReady:false});
  if(change==='verification')await s.h.db.patch(s.organizationId,{verificationStatus:'suspended'});
  if(change==='membership'){const row=await s.h.db.query('role_assignments').withIndex('by_user_status',q=>q.eq('userId',s.worker).eq('status','active')).first();await s.h.db.patch(row._id,{status:'revoked'});}
  await assertPrivateWorkDenied(s,s.first.caseId,s.worker);
 }
});
test('pausing new intake or its review does not silently abandon existing accepted work',async()=>{
 const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d);
 await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker);
 await s.h.db.patch(s.profileId,{availability:'paused',maxActiveRequests:0,reviewExpiresAt:Date.now()-1,status:'proposed',scopeVersion:2});
 assert.ok((await s.h.invoke(cases.getCase,{caseId:first.caseId},s.worker)).case);assert.equal((await s.h.invoke(cases.myCases,{},s.worker)).length,1);
});
test('a pending routine offer brief is minimal and disappears when its current permission or eligibility changes',async()=>{
 for(const change of ['professional','profile','scope','capacity','sharing']){
  const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d),before=await s.h.invoke(cases.assignmentInbox,{},s.worker);
  assert.equal(before.length,1);assert.equal(before[0].case._id,first.caseId);assert.equal('beneficiaryId' in before[0].case,false);assert.equal('sourceRequestId' in before[0].case,false);assert.equal('offeredBy' in before[0].assignment,false);
  if(change==='professional'){const user=await s.h.db.get(s.worker),app=await s.h.db.query('paralegal_applications').withIndex('by_email',q=>q.eq('email',user.email)).first();await s.h.db.patch(app._id,{isVerified:false});}
  if(change==='profile')await s.h.db.patch(s.profileId,{status:'suspended'});
  if(change==='scope')await s.h.db.patch(s.profileId,{scopeVersion:2});
  if(change==='capacity')await s.h.db.patch(s.profileId,{maxActiveRequests:0});
  if(change==='sharing')await s.h.db.patch(first.consentId,{status:'revoked'});
  assert.equal((await s.h.invoke(cases.assignmentInbox,{},s.worker)).length,0);
 }
});

test('coordinator grant management is separately scoped and rejects stale concurrent authority decisions',async()=>{
 const s=await teamSetup();
 const grant=await s.h.invoke(profiles.coordinatorGrant,{profileId:s.profileId},s.reviewer);
 assert.equal(grant.current,true);assert.equal(grant.userId,s.worker);
 await assert.rejects(s.h.invoke(profiles.coordinatorGrant,{profileId:s.profileId},s.worker),/Forbidden/);
 await s.h.invoke(profiles.coordinatorAuthority,{organizationId:s.organizationId,userId:s.worker,decision:'revoke',expectedUpdatedAt:grant.updatedAt},s.reviewer);
 const next=await s.h.invoke(profiles.coordinatorGrant,{profileId:s.profileId},s.reviewer);assert.equal(next.current,false);assert.ok(next.updatedAt>grant.updatedAt);
 await assert.rejects(s.h.invoke(profiles.coordinatorAuthority,{organizationId:s.organizationId,userId:s.worker,decision:'grant',validUntil:Date.now()+86400000,expectedUpdatedAt:grant.updatedAt},s.reviewer),/changed/);
 assert.equal((await s.h.invoke(profiles.coordinatorGrant,{profileId:s.profileId},s.reviewer)).status,'revoked');
});
test('handover UI receives a blocked appointment state without changing the booking, and real reconciliation unlocks suggestions',async()=>{
 const s=await teamSetup(),appointmentId=await s.h.db.insert('case_appointments',{caseId:s.first.caseId,status:'scheduled'});
 const blocked=await s.h.invoke(routing.teamOptions,{consentId:s.first.consentId},s.worker);assert.equal(blocked.blocked,'appointment');assert.equal(blocked.candidates.length,0);assert.equal(blocked.canPropose,false);
 assert.equal((await s.h.db.get(appointmentId)).status,'scheduled');assert.equal((await s.h.db.get(s.first.consentId)).status,'accepted');
 await s.h.invoke(cases.updateAppointmentStatus,{appointmentId,status:'cancelled',statusNote:'TEST ONLY — agreed with beneficiary.'},s.worker);
 const options=await s.h.invoke(routing.teamOptions,{consentId:s.first.consentId},s.worker);assert.equal(options.blocked,null);assert.ok(options.candidates.some(item=>item.profileId===s.target.profileId));
});
test('appointment reconciliation keeps scheduled status while another booking remains and clears it after the last actual outcome',async()=>{
 for(const status of ['completed','cancelled','missed']){
  const s=await teamSetup(),record=await s.h.db.get(s.first.caseId);await s.h.db.patch(record._id,{status:'appointment_scheduled'});
  const first=await s.h.db.insert('case_appointments',{caseId:record._id,status:'scheduled'}),last=await s.h.db.insert('case_appointments',{caseId:record._id,status:'scheduled'});
  await s.h.invoke(cases.updateAppointmentStatus,{appointmentId:first,status,statusNote:'TEST ONLY — actual recorded result.'},s.worker);
  assert.equal((await s.h.db.get(record._id)).status,'appointment_scheduled');
  assert.equal((await s.h.invoke(routing.teamOptions,{consentId:s.first.consentId},s.worker)).blocked,'appointment');
  await s.h.invoke(cases.updateAppointmentStatus,{appointmentId:last,status,statusNote:'TEST ONLY — actual recorded result.'},s.worker);
  assert.equal((await s.h.db.get(record._id)).status,'assistance_underway');
  assert.equal((await s.h.db.get(s.first.consentId)).status,'accepted');
  assert.equal((await s.h.invoke(routing.teamOptions,{consentId:s.first.consentId},s.worker)).blocked,null);
 }
});

test('owner progress rechecks pending offer eligibility without changing consent or exposing professional reasons',async()=>{
 const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d);
 const pending=await s.h.invoke(routing.status,{requestId:d.requestId},s.person);assert.equal(pending.attempts[0].availability,'waiting');
 await s.h.db.patch(s.profileId,{availability:'paused'});const before=structuredClone(s.h.records),state=await s.h.invoke(routing.status,{requestId:d.requestId},s.person);
 assert.equal(state.attempts[0].availability,'unavailable');assert.equal(state.attempts[0].status,'offered');assert.deepEqual(s.h.records,before);assert.equal((await s.h.db.get(first.consentId)).status,'offered');assert.doesNotMatch(JSON.stringify(state),/certificate|idDocument|reviewNote/);
 await assert.rejects(s.h.invoke(routing.status,{requestId:d.requestId},s.outsider),/access/);
});
test('accepted progress reports lost authority truthfully but keeps intake pauses separate from continuing care',async()=>{
 const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d);await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker);
 assert.equal((await s.h.invoke(routing.status,{requestId:d.requestId},s.person)).attempts[0].availability,'active');
 await s.h.db.patch(s.profileId,{availability:'paused',maxActiveRequests:0,reviewExpiresAt:Date.now()-1,status:'proposed',scopeVersion:2});
 assert.equal((await s.h.invoke(routing.status,{requestId:d.requestId},s.person)).attempts[0].availability,'active');
 const user=await s.h.db.get(s.worker),application=await s.h.db.query('paralegal_applications').withIndex('by_email',q=>q.eq('email',user.email)).first();await s.h.db.patch(application._id,{isVerified:false});
 const state=await s.h.invoke(routing.status,{requestId:d.requestId},s.person);assert.equal(state.attempts[0].status,'accepted');assert.equal(state.attempts[0].availability,'unavailable');assert.equal((await s.h.db.get(first.consentId)).status,'accepted');
});
test('a changed organisation agreement is visible as unavailable assistance without exposing internal agreement or membership details',async()=>{
 const s=await teamSetup();await s.h.db.patch(s.organizationId,{dataSharingAgreementVersion:'PRIVATE changed agreement'});const state=await s.h.invoke(routing.status,{requestId:s.d.requestId},s.person);
 assert.equal(state.attempts[0].availability,'unavailable');assert.doesNotMatch(JSON.stringify(state),/PRIVATE changed agreement|scopeVersion|reviewNote/);
});
test('a beneficiary can explicitly replace an unavailable helper with fresh recipient permission while retaining history and stopping the old helper’s access',async()=>{
 const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d);await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker);await s.h.db.patch(s.profileId,{status:'suspended'});
 const alternative=await provider(s.h,s.reviewer);
 assert.equal((await s.h.invoke(routing.candidates,{requestId:d.requestId},s.person)).outcome,'assistance_active');
 await s.h.invoke(routing.revokeSharing,{consentId:first.consentId},s.person);
 const choices=await s.h.invoke(routing.candidates,{requestId:d.requestId},s.person),chosen=choices.candidates.find(item=>item.providerId===alternative.worker);assert.ok(chosen);
 assert.equal((await s.h.invoke(cases.assignmentInbox,{},alternative.worker)).length,0,'choosing/searching must not offer or share the request');
 const request=await s.h.db.get(d.requestId),next=await s.h.invoke(routing.confirmAndOffer,{requestId:d.requestId,expectedVersion:request.version,contextRevision:request.intakeContext.revision,profileId:chosen.profileId,scopeVersion:chosen.scopeVersion,clientActionId:'new-helper-explicit-permission',disclosureVersion:'provider-sharing-v1'},s.person);
 assert.equal(next.caseId,first.caseId);assert.equal((await s.h.db.get(first.consentId)).status,'revoked');
 await assert.rejects(s.h.invoke(cases.getCase,{caseId:first.caseId},s.worker),/access|Forbidden/i);
 await s.h.invoke(cases.respondToAssignment,{assignmentId:next.assignmentId,response:'accepted'},alternative.worker);
 const state=await s.h.invoke(routing.status,{requestId:d.requestId},s.person);assert.equal(state.attempts[0].availability,'active');assert.equal(state.attempts.length,2);assert.ok((await s.h.invoke(cases.getCase,{caseId:first.caseId},s.person)).case);
});
test('expiry and decline show ended progress and require a new owner action before another provider receives an offer',async()=>{
 for(const mode of ['expiry','decline']){
  const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d),alternative=await provider(s.h,s.reviewer);
  if(mode==='expiry')await s.h.db.patch(first.consentId,{expiresAt:Date.now()-1});else await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'declined',reason:'TEST ONLY unavailable'},s.worker);
  const state=await s.h.invoke(routing.status,{requestId:d.requestId},s.person);assert.equal(state.attempts[0].availability,'ended');assert.equal(state.attempts[0].status,mode==='expiry'?'expired':'declined');assert.equal((await s.h.invoke(cases.assignmentInbox,{},alternative.worker)).length,0);assert.equal((await s.h.invoke(routing.candidates,{requestId:d.requestId},s.person)).outcome,'matches');
 }
});
test('accepted beneficiaries and providers exchange safe case messages; an appointment request stays unscheduled until confirmed',async()=>{
 const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d);await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker);
 const note={caseId:first.caseId,clientMessageId:'test-first-helper-message',body:'TEST ONLY — let us clarify what happened.'};
 const message=await s.h.invoke(cases.sendMessage,note,s.worker);assert.equal(await s.h.invoke(cases.sendMessage,note,s.worker),message);
 assert.equal((await s.h.invoke(cases.listMessages,{caseId:first.caseId},s.person)).length,1);
 await s.h.invoke(cases.sendMessage,{caseId:first.caseId,clientMessageId:'test-owner-answer',body:'TEST ONLY — fictional answer.'},s.person);assert.equal((await s.h.invoke(cases.listMessages,{caseId:first.caseId},s.worker)).length,2);
 await s.h.invoke(cases.requestAppointment,{caseId:first.caseId,clientActionId:'test-request-meeting',preferredMode:'phone',preferredTime:'TEST ONLY Monday'},s.person);
 assert.equal((await s.h.invoke(cases.getCase,{caseId:first.caseId},s.person)).appointments.length,0);
 assert.equal((await s.h.db.query('case_events').withIndex('by_case_time',q=>q.eq('caseId',first.caseId)).collect()).filter(event=>event.type==='appointment_requested').length,1);
 await assert.rejects(s.h.invoke(cases.listMessages,{caseId:first.caseId},s.outsider),/access|Forbidden/i);
 await s.h.invoke(routing.revokeSharing,{consentId:first.consentId},s.person);await assert.rejects(s.h.invoke(cases.sendMessage,{...note,clientMessageId:'test-revoked-send'},s.worker),/access|Forbidden/i);assert.equal((await s.h.invoke(cases.listMessages,{caseId:first.caseId},s.person)).length,2);
});

const nextStepArgs=(s,first,patch={})=>({caseId:first.caseId,expectedVersion:s.h.records.get(first.caseId).version,clientActionId:'next-step-test-only',step:{text:'TEST ONLY — bring your existing wage records to our discussion.',responsible:'beneficiary'},...patch});
test('a next step is worker-written after acceptance, visible to the beneficiary and audited separately from case resolution',async()=>{
 const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d);
 await assert.rejects(s.h.invoke(cases.setNextStep,nextStepArgs(s,first),s.worker),/access|Forbidden/i);
 await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker);
 for(const actor of [s.person,s.outsider])await assert.rejects(s.h.invoke(cases.setNextStep,nextStepArgs(s,first),actor),/worker|access|Forbidden/i);
 const result=await s.h.invoke(cases.setNextStep,nextStepArgs(s,first),s.worker),view=await s.h.invoke(cases.getCase,{caseId:first.caseId},s.person);
 assert.equal(view.case.version,result.version);assert.equal(view.case.nextStep.responsible,'beneficiary');assert.equal(view.nextStepCurrent,true);assert.equal(view.case.status,'assigned');assert.equal(view.appointments.length,0);assert.equal(view.events.filter(event=>event.type==='next_step_updated').length,1);assert.equal(view.events.find(event=>event.type==='next_step_updated').metadata.step.text,view.case.nextStep.text);
 const audit=(await s.h.db.query('audit_logs').collect()).find(row=>row.action==='case.next_step_updated');assert.doesNotMatch(JSON.stringify(audit),/bring your existing wage records/);
});
test('next-step retries acknowledge the original receipt after a newer step without overwriting it or sending another update',async()=>{
 const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d);await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker);
 const original=nextStepArgs(s,first),a=await s.h.invoke(cases.setNextStep,original,s.worker);
 const event=(await s.h.db.query('case_events').collect()).find(row=>row.type==='next_step_updated');await s.h.db.patch(event._id,{metadata:{...event.metadata,step:{responsible:original.step.responsible,text:original.step.text}}});
 await s.h.invoke(cases.setNextStep,nextStepArgs(s,first,{clientActionId:'next-step-new-test',step:{text:'TEST ONLY — helper will review the existing records.',responsible:'helper'}}),s.worker);
 const before=structuredClone(s.h.records);assert.deepEqual(await s.h.invoke(cases.setNextStep,original,s.worker),a);assert.deepEqual(s.h.records,before);assert.equal((await s.h.db.get(first.caseId)).nextStep.responsible,'helper');
 await assert.rejects(s.h.invoke(cases.setNextStep,{...original,step:{text:'TEST ONLY changed input',responsible:'together'}},s.worker),/different case update/);
});
test('next-step optimistic concurrency, validation and closed/outcome gates fail without partial changes',async()=>{
 const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d);await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker);
 await assert.rejects(s.h.invoke(cases.setNextStep,nextStepArgs(s,first,{expectedVersion:0}),s.worker),/case changed/i);
 for(const text of ['x','x'.repeat(601)])await assert.rejects(s.h.invoke(cases.setNextStep,nextStepArgs(s,first,{step:{text,responsible:'beneficiary'}}),s.worker));
 for(const status of ['resolved','closed_unresolved','closed','assignment_pending']){await s.h.db.patch(first.caseId,{status});await assert.rejects(s.h.invoke(cases.setNextStep,nextStepArgs(s,first),s.worker));}
 await s.h.db.patch(first.caseId,{status:'assigned'});await s.h.db.insert('case_outcomes',{caseId:first.caseId});await assert.rejects(s.h.invoke(cases.setNextStep,nextStepArgs(s,first),s.worker),/outcome/);assert.equal((await s.h.db.get(first.caseId)).nextStep,undefined);
});
test('removing a next step preserves private history, while sharing revocation clears the current step and stops the old worker',async()=>{
 const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d);await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker);
 await s.h.invoke(cases.setNextStep,nextStepArgs(s,first),s.worker);await s.h.invoke(cases.setNextStep,nextStepArgs(s,first,{clientActionId:'clear-next-step-test',step:null}),s.worker);assert.equal((await s.h.db.get(first.caseId)).nextStep,undefined);
 await s.h.invoke(cases.setNextStep,nextStepArgs(s,first,{clientActionId:'restore-next-step-test'}),s.worker);await s.h.invoke(routing.revokeSharing,{consentId:first.consentId},s.person);
 const view=await s.h.invoke(cases.getCase,{caseId:first.caseId},s.person);assert.equal(view.case.nextStep,undefined);assert.equal(view.nextStepCurrent,false);assert.equal(view.events.filter(event=>event.type==='next_step_updated').length,3);await assert.rejects(s.h.invoke(cases.setNextStep,nextStepArgs(s,first),s.worker),/access|Forbidden/i);
});
test('a next step authored by a worker who lost authority is shown as historical rather than a current instruction',async()=>{
 const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d);await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker);await s.h.invoke(cases.setNextStep,nextStepArgs(s,first),s.worker);
 await s.h.db.patch(s.profileId,{status:'suspended'});const view=await s.h.invoke(cases.getCase,{caseId:first.caseId},s.person);assert.ok(view.case.nextStep);assert.equal(view.nextStepCurrent,false);await assert.rejects(s.h.invoke(cases.getCase,{caseId:first.caseId},s.outsider),/access|Forbidden/i);
});
test('a removed next-step author cannot prevent the beneficiary from reading their own case history',async()=>{
 const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d);await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker);await s.h.invoke(cases.setNextStep,nextStepArgs(s,first),s.worker);
 for(const missing of [false,true]){
  if(missing)await s.h.db.delete(s.worker);else await s.h.db.patch(s.worker,{isDeleted:true});
  const view=await s.h.invoke(cases.getCase,{caseId:first.caseId},s.person);assert.ok(view.case.nextStep);assert.equal(view.nextStepCurrent,false);assert.equal(view.events.filter(row=>row.type==='next_step_updated').length,1);
 }
});
test('routine document requests require accepted sharing and stop being actionable after revocation',async()=>{
 const documentRequests=loadHandlerModule('convex/caseDocumentRequests.ts');
 const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d);
 const args=()=>({caseId:first.caseId,expectedCaseVersion:s.h.records.get(first.caseId).version,clientActionId:'test-routine-document',title:'TEST ONLY wage record',reason:'TEST ONLY understand the wage payment.'});
 await assert.rejects(s.h.invoke(documentRequests.create,args(),s.worker),/access|Forbidden/i);
 await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker);
 const id=await s.h.invoke(documentRequests.create,args(),s.worker);assert.equal((await s.h.invoke(cases.getCase,{caseId:first.caseId},s.person)).documentRequests[0].current,true);
 await s.h.invoke(routing.revokeSharing,{consentId:first.consentId},s.person);
 const view=await s.h.invoke(cases.getCase,{caseId:first.caseId},s.person);assert.equal(view.documentRequests[0].current,false);assert.equal(view.documentRequests[0]._id,id);
 await assert.rejects(s.h.invoke(documentRequests.respond,{requestId:id,expectedVersion:1,clientActionId:'test-revoked-document-answer',response:'unavailable'},s.person),/active assistance/);
 await assert.rejects(s.h.invoke(documentRequests.cancel,{requestId:id,expectedVersion:1,clientActionId:'test-revoked-document-cancel'},s.worker),/access|Forbidden/i);
});
test('case-linked supervision requires routine acceptance and disappears from the former worker history after revocation',async()=>{
 const professionalSupport=loadHandlerModule('convex/paralegals.ts');const s=await setup(),d=await draft(s.h,s.person),first=await offer(s,d),args={caseId:first.caseId,type:'supervisor',note:'TEST ONLY — guidance on a fictional next step.',clientActionId:'routine-support-test'};
 await assert.rejects(s.h.invoke(professionalSupport.requestSupport,args,s.worker),/access|Forbidden/i);
 await s.h.invoke(cases.respondToAssignment,{assignmentId:first.assignmentId,response:'accepted'},s.worker);const id=await s.h.invoke(professionalSupport.requestSupport,args,s.worker);assert.equal((await s.h.invoke(cases.getCase,{caseId:first.caseId},s.worker)).workerSupportRequests[0]._id,id);
 await s.h.invoke(routing.revokeSharing,{consentId:first.consentId},s.person);
 assert.deepEqual(await s.h.invoke(professionalSupport.mySupportRequests,{},s.worker),[]);await assert.rejects(s.h.invoke(professionalSupport.requestSupport,args,s.worker),/access|Forbidden/i);
});

test("case chat waits for case acceptance, retains closed history, and exposes its request link only to its owner", async () => {
 const s = await setup(), d = await draft(s.h, s.person), offerRecord = await offer(s, d);
 const caseId = offerRecord.caseId;
 const message = { caseId, clientMessageId: "case-chat-test", body: "Synthetic message" };
 const [waiting] = await s.h.invoke(cases.myConversations, {}, s.person);
 assert.equal(waiting.chatState, "waiting");
 assert.equal(waiting.sourceRequestId, d.requestId);
 assert.equal((await s.h.invoke(cases.myConversations, {}, s.worker)).length, 0);
 await assert.rejects(s.h.invoke(cases.sendMessage, message, s.person), /unavailable/);
 await assert.rejects(s.h.invoke(cases.generateVoiceMessageUploadUrl, {caseId}, s.person), /unavailable/);
 await s.h.invoke(cases.respondToAssignment, { assignmentId: offerRecord.assignmentId, response: "accepted" }, s.worker);
 const [workChat] = await s.h.invoke(cases.myConversations, {}, s.worker);
 assert.equal(workChat.chatState, "open");
 assert.equal(workChat.sourceRequestId, undefined);
 const sent = await s.h.invoke(cases.sendMessage, message, s.person);
 const [received] = await s.h.invoke(cases.listMessages, { caseId }, s.worker);
 assert.equal(received._id, sent);
 assert.equal(received.senderName, (await s.h.db.get(s.person)).name);
 await s.h.db.patch(caseId, { status: "closed" });
 assert.equal((await s.h.invoke(cases.getCase, {caseId}, s.person)).chatState, "closed");
 assert.equal(await s.h.invoke(cases.sendMessage, message, s.person), sent);
 await assert.rejects(s.h.invoke(cases.sendMessage, {...message, clientMessageId:"new-after-close"}, s.person), /unavailable/);
 assert.equal((await s.h.invoke(cases.listMessages, {caseId}, s.person)).length, 1);
});

test("reply and start helping creates a case only after the beneficiary confirms, without copying the chat", async () => {
 const direct = loadHandlerModule("convex/paralegalChats.ts");
 const s = await setup();
 const worker = await s.h.db.get(s.worker);
 const application = await s.h.db.query("paralegal_applications").withIndex("by_email", q => q.eq("email", worker.email)).first();
 await s.h.db.patch(application._id, { acceptsDirectMessages: true, fullName: "TEST ONLY — direct paralegal" });
 const id = await s.h.invoke(direct.open, {profileId: application._id}, s.person);
 await s.h.invoke(direct.send, {id, clientId:"initial-message", body:"PRIVATE CHAT TEXT"}, s.person);
 const reply = {id, clientId:"case-offer-reply", body:"I can help you review this.", startHelping:true};
 await assert.rejects(s.h.invoke(direct.send, reply, s.person), /paralegal/);
 const messageId = await s.h.invoke(direct.send, reply, s.worker);
 assert.equal(await s.h.invoke(direct.send, reply, s.worker), messageId);
 assert.equal((await s.h.invoke(direct.get, {id}, s.person)).caseOffer.state, "waiting");
 assert.equal((await s.h.db.query("cases").collect()).length, 0);
 const args = {id, messageId, description:"TEST ONLY — fictional wages matter.", region:"Dar es Salaam", district:"Kinondoni", issueCategory:"employment", urgency:"standard", locale:"sw", preferredLanguage:"sw", disclosureVersion:"provider-sharing-v1"};
 await assert.rejects(s.h.invoke(direct.confirmCase, args, s.outsider), /Only the person/);
 await assert.rejects(s.h.invoke(direct.confirmCase, args, s.worker), /Only the person/);
 await assert.rejects(s.h.invoke(direct.confirmCase, {...args, district:"Ilala"}, s.person), /does not match/);
 await assert.rejects(s.h.invoke(direct.confirmCase, {...args, urgency:"immediate_safety"}, s.person), /specialist/);
 assert.equal((await s.h.db.query("cases").collect()).length, 0);
 await s.h.db.patch(s.profileId, {availability:"paused"});
 await assert.rejects(s.h.invoke(direct.confirmCase, args, s.person), /does not match/);
 assert.equal((await s.h.db.query("legal_help_requests").collect()).length, 0);
 await s.h.db.patch(s.profileId, {availability:"accepting"});
 const opened = await s.h.invoke(direct.confirmCase, args, s.person);
 assert.deepEqual(await s.h.invoke(direct.confirmCase, args, s.person), opened);
 const [assignment] = await s.h.db.query("case_assignments").collect();
 assert.equal(assignment.status, "accepted");
 assert.equal(assignment.assigneeId, s.worker);
 assert.equal((await s.h.db.query("case_assignments").collect()).length, 1);
 const caseRecord = await s.h.invoke(cases.getCase, {caseId:opened.caseId}, s.worker);
 assert.equal(caseRecord.chatState, "open");
 assert.equal(caseRecord.originDirectChatId, id);
 assert.equal((await s.h.invoke(cases.getCase, {caseId:opened.caseId}, s.reviewer)).originDirectChatId, undefined);
 assert.equal(caseRecord.case.summary, args.description);
 assert.doesNotMatch(JSON.stringify(caseRecord), /PRIVATE CHAT TEXT/);
 assert.equal((await s.h.invoke(cases.listMessages, {caseId:opened.caseId}, s.worker)).length, 0);
 assert.equal((await s.h.invoke(direct.get, {id}, s.worker)).caseOffer.caseId, opened.caseId);
});

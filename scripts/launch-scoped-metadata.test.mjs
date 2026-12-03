import test from 'node:test';
import assert from 'node:assert/strict';
import {harness,loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const audit=loadHandlerModule('convex/saadaReadinessAudit.ts');
test('source projection distinguishes published institutional information from legal authority without exporting passages or reviewer identities',async()=>{
 const h=harness();const id=await h.db.insert('documents',{title:'TEST ONLY institutional report',sourceType:'lsf_knowledge',publicationStatus:'draft',reportingPeriod:'2025',approvalStatus:'approved',indexingStatus:'ready',reviewDueAt:Date.now()+100000,reviewedBy:'PRIVATE_REVIEWER',text:'PRIVATE_PASSAGE'});
 await h.db.insert('embeddings',{documentId:id,text:'PRIVATE_CHUNK'});
 const first=(await h.invoke(audit.page,{table:'documents'})).rows[0];assert.equal(first.currentPublishedLsfEvidence,false);assert.equal(first.currentLegalEvidence,false);assert.equal(first.hasIndexedPassages,true);assert.equal(first.sourceType,'lsf_knowledge');
 await h.db.patch(id,{publicationStatus:'published'});assert.equal((await h.invoke(audit.page,{table:'documents'})).rows[0].currentPublishedLsfEvidence,true);
 assert.doesNotMatch(JSON.stringify(first),/PRIVATE_REVIEWER|PRIVATE_PASSAGE|PRIVATE_CHUNK/);
});
test('provider counts require reviewed scope, owner-declared capacity and real professional readiness; public contact imports do not create providers',async()=>{
 const h=harness(),worker=await h.user('paralegal'),reviewer=await h.user('admin'),user=await h.db.get(worker);
 await h.db.insert('paralegal_applications',{email:user.email,status:'approved',isVerified:true,reviewedBy:reviewer,idDocumentStorageId:'PRIVATE_ID',certificateStorageId:'PRIVATE_CERT',onboardingCompleted:true,ethicsAcceptedAt:1,codeOfConductAcceptedAt:1,safeguardingTrainingCompletedAt:1,fullName:'PRIVATE_PERSON',phone:'PRIVATE_NUMBER'});
 const id=await h.db.insert('provider_routing_profiles',{userId:worker,publicName:'PRIVATE_NAME',status:'approved',reviewedBy:reviewer,reviewExpiresAt:Date.now()+100000,availability:'accepting',maxActiveRequests:1,availabilityDeclaredBy:worker,availabilityDeclaredAt:Date.now()-100,scope:{jurisdiction:'tanzania_mainland',areas:[{region:'Dar es Salaam',districts:['Kinondoni'],allDistricts:false}],issues:['employment'],acceptsUnclassified:false,languages:['sw']}});
 const ready=(await h.invoke(audit.providerPage)).rows[0];assert.equal(ready.currentlyOfferable,true);assert.doesNotMatch(JSON.stringify(ready),/PRIVATE_NAME|PRIVATE_NUMBER|PRIVATE_PERSON|PRIVATE_ID|PRIVATE_CERT/);
 await h.db.patch(id,{maxActiveRequests:0});assert.equal((await h.invoke(audit.providerPage)).rows[0].currentlyOfferable,false);
 await h.db.patch(id,{maxActiveRequests:1,reviewExpiresAt:Date.now()-1});assert.equal((await h.invoke(audit.providerPage)).rows[0].currentlyOfferable,false);
});
test('organisation projection reports agreement readiness without copying focal contacts or private notes',async()=>{
 const h=harness();await h.db.insert('justice_service_organizations',{name:'PRIVATE_ORG',focalPersonPhone:'PRIVATE_PHONE',notes:'PRIVATE_NOTES',verificationStatus:'verified',referralAgreementStatus:'draft',safeguardingReady:false});
 const result=await h.invoke(audit.organizationPage);assert.equal(result.rows[0].hasFocalContact,true);assert.equal(result.rows[0].referralAgreementStatus,'draft');assert.doesNotMatch(JSON.stringify(result),/PRIVATE_/);
});
test('hosted session diagnostics expose counts and costs without transcript, facts, references or capabilities',async()=>{
 const h=harness(),digest='a'.repeat(64),sessionId=await h.db.insert('website_ai_sessions',{capabilityHash:digest,consentVersion:'haki-website-ai-v2',revoked:false,createdAt:1,expiresAt:2,facts:{name:'PRIVATE_NAME'}});
 await h.db.insert('website_ai_turns',{sessionId,question:'PRIVATE_QUESTION',answer:'PRIVATE_REPLY',locale:'sw',status:'complete'});
 await h.db.insert('ai_information_reports',{scope:'website:'+sessionId,statement:'PRIVATE_REPORT',title:'PRIVATE_CONTACT'});
 const result=await h.invoke(audit.websiteSessionState,{capabilityHash:digest});assert.equal(result.storedTurns,1);assert.equal(result.savedFactCount,1);assert.equal(result.reportCount,1);assert.doesNotMatch(JSON.stringify(result),/PRIVATE_|aaaaaaaaaaaa|sessionId/);
 await assert.rejects(h.invoke(audit.websiteSessionState,{capabilityHash:'invalid'}),/Invalid session digest/);
});
test('professional readiness distinguishes a public invitation, missing evidence and a current registered professional without exposing private records',async()=>{
 const h=harness(),reviewer=await h.user('admin'),worker=await h.user('paralegal'),user=await h.db.get(worker);
 const id=await h.db.insert('paralegal_applications',{fullName:'PRIVATE_PERSON',email:user.email,phone:'PRIVATE_PHONE',region:'Dar es Salaam',status:'under_review',isVerified:false});
 let row=(await h.invoke(audit.professionalPage)).rows[0];assert.equal(row.unambiguousActiveAccount,true);assert.equal(row.professionalReady,false);assert.equal(row.readyAffiliationContexts,0);assert.doesNotMatch(JSON.stringify(row),/PRIVATE_PERSON|PRIVATE_PHONE|@test.invalid|test:/);
 await h.db.patch(id,{status:'approved',isVerified:true,reviewedBy:reviewer,idDocumentStorageId:'PRIVATE_ID',certificateStorageId:'PRIVATE_CERT',onboardingCompleted:true,ethicsAcceptedAt:1,codeOfConductAcceptedAt:1,safeguardingTrainingCompletedAt:1});
 row=(await h.invoke(audit.professionalPage)).rows[0];assert.equal(row.professionalReady,true);assert.equal(row.readyAffiliationContexts,1);assert.equal(row.routingProfileCount,0);assert.doesNotMatch(JSON.stringify(row),/PRIVATE_ID|PRIVATE_CERT/);
 await h.db.patch(id,{syntheticDevelopmentFixture:true});row=(await h.invoke(audit.professionalPage)).rows[0];assert.equal(row.explicitFixture,true);assert.equal(row.readyAffiliationContexts,0);
});
test('retention observation can prove known expired tombstone removal without exporting capabilities or running cleanup itself',async()=>{
 const h=harness(),createdAt=Date.now()-7200000,id=await h.db.insert('website_ai_sessions',{createdAt,expiresAt:Date.now()-1000,revoked:true,capabilityHash:'PRIVATE_CAPABILITY_HASH',facts:{name:'PRIVATE_NAME'}});
 await h.db.insert('website_ai_turns',{sessionId:id,question:'PRIVATE_QUESTION'});
 const before=await h.invoke(audit.websiteRetentionState,{createdAt:[createdAt]});assert.equal(before.knownSessions[0].matches,1);assert.equal(before.expiredSessionsObserved,1);assert.doesNotMatch(JSON.stringify(before),/PRIVATE_|sessionId/);
 await h.invoke(loadHandlerModule('convex/websiteSessions.ts').purge);
 const after=await h.invoke(audit.websiteRetentionState,{createdAt:[createdAt]});assert.equal(after.knownSessions[0].matches,0);assert.equal(after.expiredSessionsObserved,0);assert.equal(after.anyStoredGuestTurns,false);
 await assert.rejects(h.invoke(audit.websiteRetentionState,{createdAt:[-1]}),/known test-session/);
});

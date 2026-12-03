import test from 'node:test';
import assert from 'node:assert/strict';
import {harness,loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const files=loadHandlerModule('convex/privateFiles.ts'),delivery=loadHandlerModule('convex/lib/privateFileDelivery.ts'),forms=loadHandlerModule('convex/formSubmissions.ts');
process.env.HAKI_PRIVATE_FILE_DELIVERY_ENABLED='true';
async function fixture(){
 const h=harness(),applicant=await h.user(),staff=await h.user('staff'),supervisor=await h.user('supervisor'),provider=await h.user('paralegal'),admin=await h.user('admin');
 h.db.system={get:async()=>({size:4,contentType:'image/png'})};
 const applicationId=await h.db.insert('paralegal_applications',{fullName:'TEST ONLY',email:'synthetic@example.invalid',idDocumentStorageId:'blob-id',certificateStorageId:'blob-certificate',resumeStorageId:'blob-resume',resumeUrl:'https://legacy.test.invalid/cv',idDocumentUrl:'https://legacy.test.invalid/id',status:'under_review'});
 const receipts={};for(const [label,storageId] of [['identity','blob-id'],['certificate','blob-certificate'],['resume','blob-resume']]) receipts[label]=await h.db.insert('managed_uploads',{ownerId:applicant,storageId,purpose:'application',status:'clean'});
 return {h,applicant,staff,supervisor,provider,admin,applicationId,receipts};
}
test('application review files require current staff/admin authority, exact linked resource and clean application receipt',async()=>{
 const {h,applicant,staff,supervisor,provider,admin,applicationId,receipts}=await fixture();
 for(const kind of ['application_identity','application_certificate','application_resume']){
  assert.ok(await h.invoke(files.authorize,{kind,id:applicationId},staff));assert.ok(await h.invoke(files.authorize,{kind,id:applicationId},admin));
  for(const actor of [applicant,provider,supervisor])assert.equal(await h.invoke(files.authorize,{kind,id:applicationId},actor),null);
 }
 assert.equal(await h.invoke(files.authorize,{kind:'application_identity',id:'managed_uploads:missing'},staff),null);
 await h.db.patch(receipts.identity,{status:'quarantined'});assert.equal(await h.invoke(files.authorize,{kind:'application_identity',id:applicationId},staff),null);
 await h.db.patch(receipts.certificate,{purpose:'public_media'});assert.equal(await h.invoke(files.authorize,{kind:'application_certificate',id:applicationId},staff),null);
 await h.db.patch(staff,{role:'user'});assert.equal(await h.invoke(files.authorize,{kind:'application_resume',id:applicationId},staff),null);
});
test('protected review projection omits legacy external links and issues per-file references without minting storage URLs',async()=>{
 const {h,staff,applicationId}=await fixture();
 const actor=await h.db.get(staff);
 const result=await forms.paralegalApplicationForReview._handler({db:h.db,auth:{getUserIdentity:async()=>({subject:actor.clerkId})},storage:{getUrl:async()=>{throw Error('No public links');}}},{id:applicationId});
 assert.equal(result.resumeUrl,undefined);assert.equal(result.idDocumentUrl,undefined);
 for(const [url,download,kind]of [['identityDocumentUrl','identityDownload','application_identity'],['certificateDocumentUrl','certificateDownload','application_certificate'],['resumeDocumentUrl','resumeDownload','application_resume']]){
  assert.equal(result[url],null);assert.deepEqual(JSON.parse(JSON.stringify(result[download])),{kind,id:applicationId});
 }
});
test('consent evidence checks reviewer role, recorder, case-bound clean receipt and retention at every download',async()=>{
 const {h,applicant,staff,supervisor,provider,admin}=await fixture(),caseId=await h.db.insert('cases',{beneficiaryId:applicant}),id=await h.db.insert('consents',{type:'referral',userId:applicant,recordedBy:staff,relatedCaseId:caseId,evidenceStorageId:'blob-consent',retentionUntil:Date.now()+60000,retentionStatus:'active',evidenceFileType:'application/pdf'}),receipt=await h.db.insert('managed_uploads',{ownerId:staff,storageId:'blob-consent',purpose:'referral_consent',entityId:caseId,status:'clean'});
 for(const actor of [staff,supervisor,admin])assert.ok(await h.invoke(files.authorize,{kind:'referral_consent',id},actor));
 for(const actor of [applicant,provider])assert.equal(await h.invoke(files.authorize,{kind:'referral_consent',id},actor),null);
 await h.db.patch(id,{retentionUntil:Date.now()-1});assert.equal(await h.invoke(files.authorize,{kind:'referral_consent',id},staff),null);
 assert.equal((await delivery.consentEvidenceDelivery({db:h.db},await h.db.get(id))).download,null);
 await h.db.patch(id,{retentionStatus:'hold'});assert.ok(await h.invoke(files.authorize,{kind:'referral_consent',id},staff));
 await h.db.patch(id,{retentionStatus:'expired'});assert.equal(await h.invoke(files.authorize,{kind:'referral_consent',id},staff),null);
 await h.db.patch(id,{retentionStatus:'hold'});await h.db.patch(receipt,{entityId:'cases:other'});assert.equal(await h.invoke(files.authorize,{kind:'referral_consent',id},staff),null);
 await h.db.patch(receipt,{entityId:caseId,status:'rejected'});assert.equal(await h.invoke(files.authorize,{kind:'referral_consent',id},staff),null);
});
test('legacy mode retains existing application links but cannot mint expired consent evidence links',async()=>{
 const {h,applicationId}=await fixture(),urls=[],ctx={db:h.db,storage:{getUrl:async id=>{urls.push(id);return 'https://legacy.test.invalid/'+id;}}};
 process.env.HAKI_PRIVATE_FILE_DELIVERY_ENABLED='false';
 try{
  const application=await h.db.get(applicationId),view=await delivery.applicationFileProjection(ctx,application);
  assert.equal(view.identityDocumentUrl,'https://legacy.test.invalid/blob-id');assert.equal(view.identityDownload,null);assert.equal(view.resumeUrl,application.resumeUrl);
  urls.length=0;
  const expired={_id:'consents:synthetic',type:'referral',evidenceStorageId:'blob-consent',retentionStatus:'active',retentionUntil:Date.now()-1};
  assert.equal((await delivery.consentEvidenceDelivery(ctx,expired)).url,null);assert.equal(urls.length,0);
  const held=await delivery.consentEvidenceDelivery(ctx,{...expired,retentionStatus:'hold'});assert.equal(held.url,'https://legacy.test.invalid/blob-consent');
 }finally{process.env.HAKI_PRIVATE_FILE_DELIVERY_ENABLED='true';}
});

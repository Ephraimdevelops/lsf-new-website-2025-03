import test from 'node:test';
import assert from 'node:assert/strict';
import {harness,loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const files=loadHandlerModule('convex/privateFiles.ts'),research=loadHandlerModule('convex/saadaResearchPdfs.ts'),sara=loadHandlerModule('convex/sara.ts'),policy=loadHandlerModule('shared/privateFileDelivery.ts');
process.env.HAKI_PRIVATE_FILE_DELIVERY_ENABLED='true';
async function fixture(){
 const h=harness(),staff=await h.user('staff'),admin=await h.user('admin'),provider=await h.user('paralegal'),supervisor=await h.user('supervisor');
 h.db.system={get:async()=>({size:4,contentType:'application/pdf'})};
 const documentId=await h.db.insert('documents',{title:'TEST ONLY source',storageId:'blob-source',approvalStatus:'rejected',text:'PRIVATE TEST ONLY',indexingStatus:'ready'}),archiveId=await h.db.insert('saada_research_pdfs',{title:'TEST ONLY archive',storageId:'blob-original',indexingStorageId:'blob-indexing',archived:true,indexingDerivative:{kind:'machine_ocr',reviewStatus:'pending'}}),receipts={};
 for(const id of ['blob-source','blob-original','blob-indexing']) receipts[id]=await h.db.insert('managed_uploads',{ownerId:staff,purpose:'ai_source',storageId:id,status:'clean'});
 return {h,staff,admin,provider,supervisor,documentId,archiveId,receipts};
}
test('source and archive originals/derivatives are reviewable only by current admin/staff, with exact linked clean receipts',async()=>{
 const {h,staff,admin,provider,supervisor,documentId,archiveId,receipts}=await fixture();
 for(const [kind,id]of [['ai_source',documentId],['research_original',archiveId],['research_indexing',archiveId]]){
  assert.ok(await h.invoke(files.authorize,{kind,id},staff));assert.ok(await h.invoke(files.authorize,{kind,id},admin));
  for(const actor of [provider,supervisor])assert.equal(await h.invoke(files.authorize,{kind,id},actor),null);
 }
 await h.db.patch(receipts['blob-source'],{status:'rejected'});assert.equal(await h.invoke(files.authorize,{kind:'ai_source',id:documentId},staff),null);
 await h.db.patch(receipts['blob-indexing'],{purpose:'public_media'});assert.equal(await h.invoke(files.authorize,{kind:'research_indexing',id:archiveId},staff),null);
 await h.db.patch(staff,{role:'user'});assert.equal(await h.invoke(files.authorize,{kind:'research_original',id:archiveId},staff),null);
});
test('missing scan receipts, invalid derivative links and non-PDF bytes fail closed',async()=>{
 const {h,staff,documentId,archiveId,receipts}=await fixture();
 await h.db.delete(receipts['blob-original']);assert.equal(await h.invoke(files.authorize,{kind:'research_original',id:archiveId},staff),null);
 await h.db.patch(archiveId,{indexingDerivative:undefined});assert.equal(await h.invoke(files.authorize,{kind:'research_indexing',id:archiveId},staff),null);
 h.db.system.get=async()=>({size:4,contentType:'text/html'});assert.equal(await h.invoke(files.authorize,{kind:'ai_source',id:documentId},staff),null);
});
test('protected source history and archive pages keep review metadata but do not issue reusable PDF links or expose extracted text',async()=>{
 const {h,staff,documentId}=await fixture();
 const result=await h.invoke(sara.getDocumentForReview,{id:documentId},staff);assert.equal(result.doc.sourcePdfUrl,null);assert.equal(result.doc.sourcePdfDownload.kind,'ai_source');assert.equal('text' in result.doc,false);
 const page=await h.invoke(research.listPage,{archived:true,paginationOpts:{cursor:null,numItems:10}},staff);assert.equal(page.page[0].url,null);assert.equal(page.page[0].download.kind,'research_original');assert.equal(page.page[0].indexingUrl,null);assert.equal(page.page[0].indexingDownload.kind,'research_indexing');
});
test('archive download bounds preserve 50 MiB originals without raising the 15 MiB indexing or 20 MiB case limits',async()=>{
 const {h,staff,documentId,archiveId}=await fixture();h.db.system.get=async()=>({size:21*1024*1024,contentType:'application/pdf'});
 assert.ok(await h.invoke(files.authorize,{kind:'research_original',id:archiveId},staff));assert.equal(await h.invoke(files.authorize,{kind:'research_indexing',id:archiveId},staff),null);assert.equal(await h.invoke(files.authorize,{kind:'ai_source',id:documentId},staff),null);
 h.db.system.get=async()=>({size:51*1024*1024,contentType:'application/pdf'});assert.equal(await h.invoke(files.authorize,{kind:'research_original',id:archiveId},staff),null);
 assert.equal(policy.privateFileByteLimit('case_document'),20*1024*1024);assert.equal(policy.privateFileByteLimit('ai_source'),15*1024*1024);
});

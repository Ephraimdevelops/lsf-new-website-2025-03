import test from 'node:test';
import assert from 'node:assert/strict';
import {harness,loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const files=loadHandlerModule('convex/privateFiles.ts'),policy=loadHandlerModule('shared/privateFileDelivery.ts'),httpPolicy=loadHandlerModule('convex/lib/privateFileHttp.ts'),cases=loadHandlerModule('convex/caseManagement.ts');
process.env.HAKI_PRIVATE_FILE_DELIVERY_ENABLED='true';process.env.HAKI_PRIVATE_FILE_ORIGINS='https://preview.test.invalid';
const token='synthetic-token-not-a-credential';
function request(body={kind:'case_document',id:'case_documents:1'},origin='https://preview.test.invalid'){
 return new Request('https://backend.test.invalid/private-file',{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json',...(origin?{Origin:origin}:{})},body:JSON.stringify(body)});
}
function httpContext({identity=true,authorize=true,blob=new Blob(['test']),size=4}={}){
 const calls=[];return{calls,auth:{getUserIdentity:async()=>identity?{subject:'synthetic'}:null},runMutation:async(_fn,args)=>{calls.push({kind:'authorize',args});return authorize?{storageId:'blob-test',name:'private\r\nname.pdf',mime:'application/pdf',size}:null;},storage:{get:async id=>{calls.push({kind:'bytes',id});return blob;},getUrl:async()=>{throw Error('Direct URL must not be generated.');}}};
}
test('private HTTP delivery authenticates and authorizes before returning bytes, with no-store and no public URL',async()=>{
 const ctx=httpContext(),response=await files.download._handler(ctx,request());
 assert.equal(response.status,200);assert.equal(await response.text(),'test');assert.equal(response.headers.get('Cache-Control'),'private, no-store, max-age=0');assert.equal(response.headers.get('Access-Control-Allow-Origin'),'https://preview.test.invalid');assert.equal(response.headers.get('Location'),null);assert.equal(response.headers.get('X-Content-Type-Options'),'nosniff');assert.equal(response.headers.get('Content-Disposition').includes('\r'),false);
 assert.deepEqual(JSON.parse(JSON.stringify(ctx.calls[0].args)),{kind:'case_document',id:'case_documents:1'});assert.equal(ctx.calls[1].kind,'bytes');
});
test('unauthenticated, cross-origin, malformed and forbidden downloads never read stored bytes',async()=>{
 const absent=httpContext({identity:false});assert.equal((await files.download._handler(absent,request())).status,401);assert.equal(absent.calls.length,0);
 const cross=httpContext();const denied=await files.download._handler(cross,request(undefined,'https://attacker.test.invalid'));assert.equal(denied.status,403);assert.equal(denied.headers.get('Access-Control-Allow-Origin'),null);assert.equal(cross.calls.length,0);
 const forbidden=httpContext({authorize:false});assert.equal((await files.download._handler(forbidden,request())).status,404);assert.equal(forbidden.calls.length,1);
 const malformed=httpContext();assert.equal((await files.download._handler(malformed,request({kind:'case_document',id:'case_documents:1',userId:'spoofed-owner'}))).status,400);assert.equal(malformed.calls.length,0);
 const large=httpContext();assert.equal((await files.download._handler(large,request({kind:'case_document',id:'x'.repeat(2000)}))).status,400);assert.equal(large.calls.length,0);
});
test('private HTTP delivery checks blob bounds and remains disabled until explicitly configured',async()=>{
 const changed=httpContext({blob:new Blob(['different']),size:4});assert.equal((await files.download._handler(changed,request())).status,404);
 delete process.env.HAKI_PRIVATE_FILE_DELIVERY_ENABLED;
 try{const disabled=httpContext();assert.equal((await files.download._handler(disabled,request())).status,503);assert.equal(disabled.calls.length,0);}finally{process.env.HAKI_PRIVATE_FILE_DELIVERY_ENABLED='true';}
 assert.equal(httpPolicy.permittedPrivateFileOrigin('null','null'),false);assert.equal(httpPolicy.permittedPrivateFileOrigin('https://test.invalid','*'),false);
});
test('resource ownership and current case access protect document and voice authorization; wrong-table IDs fail closed',async()=>{
 const h=harness(),owner=await h.user(),outsider=await h.user(),caseId=await h.db.insert('cases',{beneficiaryId:owner,status:'assigned',publicId:'TEST ONLY'}),documentId=await h.db.insert('case_documents',{caseId,storageId:'blob-doc',name:'TEST ONLY.pdf',type:'application/pdf'}),conversationId=await h.db.insert('case_conversations',{caseId}),messageId=await h.db.insert('case_messages',{conversationId,type:'voice',storageId:'blob-voice',mimeType:'audio/mp4'});
 h.db.system={get:async id=>({size:4,contentType:id==='blob-doc'?'application/pdf':'audio/mp4'})};
 assert.equal((await h.invoke(files.authorize,{kind:'case_document',id:documentId},owner)).storageId,'blob-doc');
 assert.equal((await h.invoke(files.authorize,{kind:'case_voice',id:messageId},owner)).storageId,'blob-voice');
 assert.equal(await h.invoke(files.authorize,{kind:'case_document',id:documentId},outsider),null);
 assert.equal(await h.invoke(files.authorize,{kind:'case_voice',id:documentId},owner),null);
 const audits=[...h.records.values()].filter(row=>row.action==='private_file.access_authorized');assert.equal(audits.length,2);assert.ok(audits.every(row=>!row.metadata));
});
test('protected document responses stop issuing direct links; unassigned staff cannot read the upload queue',async()=>{
 const h=harness(),owner=await h.user(),staff=await h.user('staff'),caseId=await h.db.insert('cases',{beneficiaryId:owner,status:'assigned',publicId:'TEST ONLY',summary:'TEST ONLY — synthetic case'}),documentId=await h.db.insert('case_documents',{caseId,storageId:'blob-doc',name:'TEST ONLY.pdf',type:'application/pdf',uploaderId:owner,status:'pending_review'});
 const detail=await h.invoke(cases.getDocument,{documentId},owner);assert.equal(detail.url,null);assert.deepEqual(JSON.parse(JSON.stringify(detail.download)),{kind:'case_document',id:documentId});
 assert.equal((await h.invoke(cases.staffDocumentQueue,{},staff)).length,0);
 await h.db.insert('case_participants',{caseId,userId:staff,role:'case_officer',status:'active'});
 const queue=await h.invoke(cases.staffDocumentQueue,{},staff);assert.equal(queue.length,1);assert.equal(queue[0].url,null);assert.equal(queue[0].download.id,documentId);assert.equal('email' in queue[0].uploader,false);
});
test('download endpoint selection never puts credentials in a URL and requires an explicit custom HTTP host',()=>{
 assert.equal(policy.privateDownloadEndpoint('https://synthetic.convex.cloud'),'https://synthetic.convex.site/private-file');
 assert.throws(()=>policy.privateDownloadEndpoint('https://custom.test.invalid'));
 assert.throws(()=>policy.privateDownloadEndpoint('https://synthetic.convex.cloud','https://user:password@custom.test.invalid'));
 assert.throws(()=>policy.privateDownloadEndpoint('https://synthetic.convex.cloud','http://custom.test.invalid'));
});

test('client file fetch uses an authorization header, body reference and no redirects or persistent cache',async()=>{
 const original=globalThis.fetch,calls=[];
 globalThis.fetch=async(url,init)=>{calls.push({url,init});return new Response(new Blob(['test'],{type:'application/pdf'}),{status:200,headers:{'Content-Length':'4'}});};
 try{
  const blob=await policy.fetchPrivateFile('https://backend.test.invalid/private-file',{kind:'case_document',id:'document-test'},token);assert.equal(blob.size,4);assert.equal(calls[0].init.headers.Authorization,`Bearer ${token}`);assert.equal(calls[0].init.cache,'no-store');assert.equal(calls[0].init.redirect,'error');assert.equal(calls[0].init.credentials,'omit');assert.equal(calls[0].url.includes(token),false);assert.deepEqual(JSON.parse(calls[0].init.body),{kind:'case_document',id:'document-test'});
  await assert.rejects(policy.fetchPrivateFile('https://backend.test.invalid/private-file',{kind:'case_document',id:'document-test'},''),/Sign in/);assert.equal(calls.length,1);
 }finally{globalThis.fetch=original;}
});
test('client file fetch rejects oversized or failed responses without reflecting backend diagnostics',async()=>{
 const original=globalThis.fetch;
 try{
  globalThis.fetch=async()=>new Response('Private backend diagnostic',{status:403});
  await assert.rejects(policy.fetchPrivateFile('https://backend.test.invalid/private-file',{kind:'case_document',id:'document-test'},token),error=>!error.message.includes('diagnostic'));
  globalThis.fetch=async()=>new Response('test',{status:200,headers:{'Content-Length':String(policy.MAX_PRIVATE_FILE_BYTES+1)}});
  await assert.rejects(policy.fetchPrivateFile('https://backend.test.invalid/private-file',{kind:'case_document',id:'document-test'},token),/limit/);
 }finally{globalThis.fetch=original;}
});

test('owner-only personal files and request attachments retain scan and removal guards',async()=>{
 const h=harness(),owner=await h.user(),outsider=await h.user(),requestId=await h.db.insert('legal_help_requests',{ownerId:owner,status:'draft'}),attachmentId=await h.db.insert('request_attachments',{requestId,ownerId:owner,storageId:'blob-attachment',name:'TEST ONLY.pdf',type:'application/pdf'}),personalId=await h.db.insert('personal_documents',{ownerId:owner,storageId:'blob-personal',name:'TEST ONLY.pdf',type:'application/pdf'});
 h.db.system={get:async()=>({size:4,contentType:'application/pdf'})};
 const attachmentReceipt=await h.db.insert('managed_uploads',{ownerId:owner,storageId:'blob-attachment',purpose:'request_attachment',status:'clean'}),personalReceipt=await h.db.insert('managed_uploads',{ownerId:owner,storageId:'blob-personal',purpose:'personal_document',status:'clean'});
 for(const [kind,id]of [['request_attachment',attachmentId],['personal_document',personalId]]){assert.ok(await h.invoke(files.authorize,{kind,id},owner));assert.equal(await h.invoke(files.authorize,{kind,id},outsider),null);}
 await h.db.patch(attachmentId,{removedAt:Date.now()});assert.equal(await h.invoke(files.authorize,{kind:'request_attachment',id:attachmentId},owner),null);
 await h.db.patch(personalReceipt,{status:'rejected'});assert.equal(await h.invoke(files.authorize,{kind:'personal_document',id:personalId},owner),null);assert.ok(attachmentReceipt);
});

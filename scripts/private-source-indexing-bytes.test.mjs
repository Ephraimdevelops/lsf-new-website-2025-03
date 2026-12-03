import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
function runtime({identity=true,roles=['staff'],receipt=true,size=4,actual=4,type='application/pdf'}={}){
 const calls=[],action=x=>({_handler:x.handler}),v=new Proxy({}, {get:()=>()=>({})});
 const internal={users:{getActiveRolesByClerkIdInternal:'roles'},managedUploads:{authorizeSource:'receipt'},sara:{createDocument:'create'}};
 const require=name=>name==='./_generated/server'?{action}:name==='./_generated/api'?{internal,api:{}}:name==='convex/values'?{v}:name==='./lib/saadaUploadMetadata'?{sourceUploadMetadata:{sourceType:{},publicationStatus:{},reportingPeriod:{}}}:name==='./lib/security'?{normalizeText:value=>value.trim()}:name==='./lib/pdfText'?{extractPdfText:async bytes=>{calls.push({kind:'parse',length:bytes.byteLength});return 'TEST ONLY synthetic legal source';}}:{};
 const code=ts.transpileModule(fs.readFileSync('convex/sara_actions.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,module={exports:{}};
 vm.runInNewContext(`(function(require,module,exports){${code}\n})`,{process:{env:{}},Uint8Array,console,fetch:()=>{throw Error('Public fetch is prohibited during private ingestion');}})(require,module,module.exports);
 const ctx={auth:{getUserIdentity:async()=>identity?{subject:'test-uploader'}:null},runQuery:async(fn,args)=>{calls.push({kind:fn,args});if(fn==='roles')return roles;if(!receipt)throw Error('Clean source upload required');return true;},storage:{get:async id=>{calls.push({kind:'bytes',id});return {size,type,arrayBuffer:async()=>new ArrayBuffer(actual)};},getUrl:async()=>{throw Error('Reusable file URL must not be generated');}},runMutation:async(fn,args)=>{calls.push({kind:fn,args});return {documentId:'documents:test',created:false,indexingStatus:'ready'};}};
 return {calls,run:()=>module.exports.ingestDocument._handler(ctx,{storageId:'blob-private',title:'TEST ONLY',publisher:'TEST ONLY',reviewDueAt:Date.now()+60000,contentCategory:'test',versionLabel:'test-v1',jurisdiction:'national',language:'sw'})};
}
test('source indexing reads backend bytes after role and clean-upload checks, without creating or fetching a public URL',async()=>{
 const r=runtime(),result=await r.run();assert.equal(result.success,true);assert.deepEqual(r.calls.map(x=>x.kind),['roles','receipt','bytes','parse','create']);assert.equal(r.calls[1].args.storageId,'blob-private');assert.equal(r.calls[3].length,4);assert.equal(r.calls[4].args.uploadedByClerkId,'test-uploader');assert.equal(r.calls[4].args.text,'TEST ONLY synthetic legal source');
});
test('source indexing refuses missing identity, reviewer role or clean receipt before touching private bytes',async()=>{
 for(const options of [{identity:false},{roles:['user']},{receipt:false}]){const r=runtime(options);await assert.rejects(r.run());assert.equal(r.calls.some(x=>x.kind==='bytes'),false);}
});
test('source indexing bounds stored bytes and rejects non-PDF, empty or changed data before parsing or index/model work',async()=>{
 for(const options of [{size:0},{size:16*1024*1024},{type:'text/html'},{size:4,actual:3}]){const r=runtime(options);await assert.rejects(r.run());assert.equal(r.calls.some(x=>x.kind==='parse'||x.kind==='create'),false);}
});

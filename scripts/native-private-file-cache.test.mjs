import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return{promise,resolve};};
function runtime(options={}){
 const files=new Map([['file:///cache/unrelated-upload.pdf','keep'],['file:///cache/haki-private-files-v1/orphan.pdf','remove']]),directories=new Set(['file:///cache/haki-private-files-v1']);let previews=0,deletions=0;
 const path=x=>typeof x==='string'?x:x.uri;
 class Directory{constructor(parent,name){this.uri=path(parent)+'/'+name;}get exists(){return directories.has(this.uri);}async delete(){deletions++;if(options.directoryDelete)await options.directoryDelete();for(const key of files.keys())if(key.startsWith(this.uri+'/'))files.delete(key);directories.delete(this.uri);}async create(){directories.add(this.uri);}}
 class File{constructor(parent,name){this.uri=path(parent)+'/'+name;}get exists(){return files.has(this.uri);}async create(){files.set(this.uri,'pending');}async write(bytes){if(options.write)await options.write();files.set(this.uri,bytes);}async delete(){if(options.fileDelete)await options.fileDelete(this.uri);files.delete(this.uri);}async canPreview(){return options.canPreview?await options.canPreview():true;}async preview(){previews++;}}
 const require=name=>name==='expo-file-system'?{Directory,File,Paths:{cache:{uri:'file:///cache'}}}:name==='react-native'?{Platform:{OS:options.platform??'ios'}}:{MAX_PRIVATE_FILE_BYTES:20*1024*1024};
 const code=ts.transpileModule(fs.readFileSync('mobile/src/privateFiles/cache.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,module={exports:{}};
 vm.runInNewContext(`(function(require,module,exports){${code}\n})`,{Blob,Uint8Array,Date,Math,URL:options.url??URL})(require,module,module.exports);
 return{api:module.exports,files,directories,get previews(){return previews;},get deletions(){return deletions;}};
}
test('native temporary files have neutral names and startup cleanup touches only the dedicated directory',async()=>{
 const r=runtime(),signal=new AbortController().signal,blob=new Blob(['test'],{type:'application/pdf'});
 const one=await r.api.materializePrivateFile(blob,signal),two=await r.api.materializePrivateFile(blob,signal);
 assert.equal(r.files.get('file:///cache/unrelated-upload.pdf'),'keep');assert.equal(r.files.has('file:///cache/haki-private-files-v1/orphan.pdf'),false);assert.equal(r.deletions,1);assert.notEqual(one.uri,two.uri);assert.match(one.uri,/private-[a-z0-9-]+\.pdf$/);
 await one.dispose();assert.equal(r.files.has(one.uri),false);assert.equal(r.files.has(two.uri),true);await two.dispose();
});
test('cancelling an in-flight native file write removes its result before returning a usable lease',async()=>{
 const wait=deferred(),r=runtime({write:()=>wait.promise}),controller=new AbortController();const pending=r.api.materializePrivateFile(new Blob(['test']),controller.signal);
 await new Promise(resolve=>setImmediate(resolve));controller.abort();wait.resolve();await assert.rejects(pending,/unavailable/);assert.equal([...r.files.keys()].filter(path=>path.includes('haki-private-files-v1')).length,0);
});
test('a cancelled native preview never presents after a deferred viewer-capability check',async()=>{
 const wait=deferred(),r=runtime({canPreview:()=>wait.promise}),controller=new AbortController(),file=await r.api.materializePrivateFile(new Blob(['test'],{type:'application/pdf'}),controller.signal);
 const pending=file.preview();controller.abort();wait.resolve(true);await assert.rejects(pending,/unavailable/);assert.equal(r.previews,0);await file.dispose();
});

test('account reset invalidates existing leases immediately and removes only the dedicated cache',async()=>{
 const r=runtime(),lease=await r.api.materializePrivateFile(new Blob(['TEST ONLY']),new AbortController().signal);let invalidations=0;const stop=r.api.onPrivateFileCacheInvalidated(()=>invalidations++);const reset=r.api.resetPrivateFileCache();await assert.rejects(lease.preview(),/unavailable/);await reset;assert.equal(invalidations,1);assert.equal(r.files.has(lease.uri),false);assert.equal(r.files.get('file:///cache/unrelated-upload.pdf'),'keep');stop();await r.api.resetPrivateFileCache();assert.equal(invalidations,1);
});
test('reset during an old write waits for settlement and cannot leave an old-account file after the sweep',async()=>{
 const wait=deferred();let writing=true;const r=runtime({write:()=>writing?wait.promise:undefined}),old=r.api.materializePrivateFile(new Blob(['OLD TEST ONLY']),new AbortController().signal);const rejected=assert.rejects(old,/unavailable/);await new Promise(setImmediate);const reset=r.api.resetPrivateFileCache();wait.resolve();await rejected;await reset;assert.equal([...r.files.keys()].filter(path=>path.includes('haki-private-files-v1')).length,0);writing=false;const next=await r.api.materializePrivateFile(new Blob(['NEW TEST ONLY']),new AbortController().signal);assert.equal(r.files.has(next.uri),true);await next.dispose();
});
test('failed file deletion invalidates other leases and blocks new files until the whole-cache cleanup succeeds',async()=>{
 let failed=false,failSweep=false;const r=runtime({fileDelete:()=>{if(failed)throw Error('TEST ONLY deletion failure');},directoryDelete:()=>{if(failSweep)throw Error('TEST ONLY sweep failure');}}),signal=new AbortController().signal,a=await r.api.materializePrivateFile(new Blob(['A']),signal),b=await r.api.materializePrivateFile(new Blob(['B']),signal);
 let invalidated=0;r.api.onPrivateFileCacheInvalidated(()=>invalidated++);failed=true;failSweep=true;await assert.rejects(a.dispose(),/deletion failure/);assert.equal(invalidated,1);await assert.rejects(a.preview(),/unavailable/);await assert.rejects(b.preview(),/unavailable/);const count=r.files.size;await assert.rejects(r.api.materializePrivateFile(new Blob(['NEW']),signal),/sweep failure/);assert.equal(r.files.size,count);failed=false;failSweep=false;const c=await r.api.materializePrivateFile(new Blob(['C']),signal);assert.equal(r.files.has(a.uri),false);assert.equal(r.files.has(b.uri),false);assert.equal(r.files.has(c.uri),true);await c.dispose();
});
test('a throwing invalidation subscriber cannot prevent the reset or another subscriber from clearing its view',async()=>{
 const r=runtime(),file=await r.api.materializePrivateFile(new Blob(['test']),new AbortController().signal);let notified=false;r.api.onPrivateFileCacheInvalidated(()=>{throw Error('TEST ONLY failed view');});r.api.onPrivateFileCacheInvalidated(()=>{notified=true;});await r.api.resetPrivateFileCache();assert.equal(notified,true);assert.equal(r.files.has(file.uri),false);
});
test('OS eviction of the dedicated cache directory is recoverable without sweeping unrelated files',async()=>{
 const r=runtime(),signal=new AbortController().signal;await r.api.materializePrivateFile(new Blob(['test']),signal);r.directories.delete('file:///cache/haki-private-files-v1');for(const path of r.files.keys())if(path.includes('haki-private-files-v1'))r.files.delete(path);const next=await r.api.materializePrivateFile(new Blob(['new']),signal);assert.equal(r.files.has(next.uri),true);assert.equal(r.files.get('file:///cache/unrelated-upload.pdf'),'keep');await next.dispose();
});

test('reset during a deferred native viewer check cannot present the previous generation',async()=>{
 const wait=deferred(),r=runtime({canPreview:()=>wait.promise}),file=await r.api.materializePrivateFile(new Blob(['test']),new AbortController().signal);const preview=file.preview();await r.api.resetPrivateFileCache();wait.resolve(true);await assert.rejects(preview,/unavailable/);assert.equal(r.previews,0);
});
test('web account reset revokes object URLs and old leases cannot trigger a download',async()=>{
 const revoked=[],r=runtime({platform:'web',url:{createObjectURL:()=> 'blob:test-only',revokeObjectURL:uri=>revoked.push(uri)}}),file=await r.api.materializePrivateFile(new Blob(['test']),new AbortController().signal);await r.api.resetPrivateFileCache();assert.deepEqual(revoked,['blob:test-only']);await assert.rejects(file.preview(),/unavailable/);assert.equal(r.deletions,0);
});

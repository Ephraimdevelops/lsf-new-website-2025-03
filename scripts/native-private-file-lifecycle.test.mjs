import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return{promise,resolve};};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function runtime(options={}){
 const state=[],refs=[],layout=[],focus=[],callbacks=[];let si=0,ri=0,li=0,fi=0,ci=0,disposed=false,pending=[];
 const f={userId:'owner-one',reference:{kind:'case_document',id:'document-one'},fetches:0,materialized:0,disposals:0,lateWrites:0,...options};
 const changed=(a,b)=>!a||b.some((value,index)=>value!==a[index]);
 const react={useState(initial){const i=si++;if(!(i in state))state[i]=initial;return[state[i],next=>{if(disposed)f.lateWrites++;state[i]=typeof next==='function'?next(state[i]):next;}];},useRef(initial){const i=ri++;return refs[i]??(refs[i]={current:initial});},useLayoutEffect(fn,deps){const i=li++;if(changed(layout[i]?.deps,deps))pending.push(()=>{layout[i]?.cleanup?.();layout[i]={deps,cleanup:fn()};});},useCallback(fn,deps){const i=ci++;if(changed(callbacks[i]?.deps,deps))callbacks[i]={deps,fn};return callbacks[i].fn;}};
 const require=name=>name==='react'?react:name==='expo-router'?{useFocusEffect(fn){const i=fi++;if(focus[i]?.fn!==fn)pending.push(()=>{focus[i]?.cleanup?.();focus[i]={fn,cleanup:fn()};});}}:name.endsWith('/auth')?{useAuth:()=>({userId:f.userId,getToken:async()=>f.token?await f.token():'synthetic'})}:name.endsWith('/config')?{appConfig:{convexUrl:'https://synthetic.convex.cloud'}}:name.endsWith('/i18n')?{useLanguage:()=>({locale:'sw'})}:name.endsWith('/plainLanguage')?{plainError:(_e,_l,fallback)=>fallback}:name.endsWith('/privateFileDelivery')?{privateDownloadEndpoint:()=> 'https://synthetic.convex.site/private-file',fetchPrivateFile:async(...args)=>{f.fetches++;return f.fetch?await f.fetch(...args):new Blob(['test']);}}:name.endsWith('/cache')?{onPrivateFileCacheInvalidated:listener=>{f.invalidate=listener;return()=>{f.invalidate=null;};},materializePrivateFile:async(blob,signal)=>{f.materialized++;f.signal=signal;if(f.materialize)return f.materialize(blob,signal);return{uri:'file:///cache/synthetic',dispose:async()=>{f.disposals++;},preview:async()=>{}};}}:{};
 const code=ts.transpileModule(fs.readFileSync('mobile/src/privateFiles/usePrivateFile.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,module={exports:{}};
 vm.runInNewContext(`(function(require,module,exports){${code}\n})`,{AbortController,process:{env:{}}})(require,module,module.exports);
 const render=()=>{si=ri=li=fi=ci=0;pending=[];const result=module.exports.usePrivateFile(f.reference);pending.forEach(fn=>fn());return result;};render();
 return{f,render,unmount(){disposed=true;layout.forEach(e=>e.cleanup?.());focus.forEach(e=>e.cleanup?.());},blur(){focus.forEach(e=>e.cleanup?.());}};
}
test('leaving during token acquisition stops download and local file creation',async()=>{
 const wait=deferred(),r=runtime({token:()=>wait.promise});const pending=r.render().load();r.unmount();wait.resolve('synthetic');assert.equal(await pending,null);assert.equal(r.f.fetches,0);assert.equal(r.f.materialized,0);assert.equal(r.f.lateWrites,0);
});
test('leaving during download does not create a local file or acknowledge the result',async()=>{
 const wait=deferred(),r=runtime({fetch:()=>wait.promise});const pending=r.render().load();await tick();r.unmount();wait.resolve(new Blob(['test']));await pending;assert.equal(r.f.materialized,0);assert.equal(r.f.lateWrites,0);
});
test('a local file completing after blur is disposed before it can be previewed',async()=>{
 const wait=deferred();let disposals=0;const r=runtime({materialize:()=>wait.promise});const pending=r.render().load();await tick();r.blur();wait.resolve({uri:'file:///cache/late',dispose:async()=>disposals++,preview:async()=>{throw Error('Must not present');}});assert.equal(await pending,null);assert.equal(disposals,1);assert.equal(r.render().uri,null);
});
test('account changes revoke the loaded lease signal and clear its URI',async()=>{
 const r=runtime();await r.render().load();assert.equal(r.render().uri,'file:///cache/synthetic');assert.equal(r.f.signal.aborted,false);
 r.f.userId='owner-two';r.render();await tick();assert.equal(r.f.signal.aborted,true);assert.equal(r.f.disposals,1);assert.equal(r.render().uri,null);
});
test('duplicate taps do not duplicate a private file fetch',async()=>{
 const wait=deferred(),r=runtime({fetch:()=>wait.promise});const pending=r.render().load();await tick();await r.render().load();assert.equal(r.f.fetches,1);wait.resolve(new Blob(['test']));await pending;r.unmount();assert.equal(r.f.disposals,1);
});

test('cache invalidation clears a focused URI, aborts its signal and permits a fresh authorised load',async()=>{
 const r=runtime();await r.render().load();const signal=r.f.signal;assert.equal(r.render().uri,'file:///cache/synthetic');r.f.invalidate();await tick();assert.equal(signal.aborted,true);assert.equal(r.render().uri,null);assert.equal(r.f.disposals,1);await r.render().load();assert.equal(r.f.fetches,2);r.unmount();assert.equal(r.f.invalidate,null);
});

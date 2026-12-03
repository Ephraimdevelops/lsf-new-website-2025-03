import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const actions=loadHandlerModule('shared/documentRequestActions.ts');
function runtime(native,onCall){
 const state=[],refs=[],cleanup=[];let si=0,ri=0,li=0,ids=0,disposed=false;
 const f={details:{case:{_id:'case-test'},workerSupportRequests:[]},calls:[],lateWrites:0};
 const react={useState(initial){const i=si++;if(!(i in state))state[i]=initial;return[state[i],value=>{if(disposed)f.lateWrites++;state[i]=typeof value==='function'?value(state[i]):value;}];},useRef(initial){const i=ri++;return refs[i]??(refs[i]={current:initial});},useLayoutEffect(fn){const i=li++;if(!cleanup[i])cleanup[i]=fn();}};
 const jsx=(type,props)=>({type,props});
 const require=name=>name==='react'?react:name==='react/jsx-runtime'?{jsx,jsxs:jsx}:name==='convex/react'?{useMutation:()=>async args=>{f.calls.push(structuredClone(args));return onCall?onCall(args):'support-test';}}:name.endsWith('/documentRequestActions')?actions:name.endsWith('/api')?{api:{paralegals:{requestSupport:'support'}}}:name.endsWith('/plainLanguage')?{plainError:(_error,_locale,fallback)=>fallback}:name.endsWith('/LanguageProvider')?{useLanguage:()=>({locale:'en'})}:name.endsWith('/theme')?{colors:{},type:{}}:{};
 let raw=fs.readFileSync(native?'mobile/src/work/CaseSupport.tsx':'src/components/work/CaseSupport.tsx','utf8').replace('function Panel(','export function Panel(');const point=native?' return <View style={{gap:12,padding:16':' const row=';assert.ok(raw.includes(point));raw=raw.replace(point,' return {submit,setNote,error,busy};\n'+point);
 const module={exports:{}},code=ts.transpileModule(raw,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 vm.runInNewContext(`(function(require,module,exports){${code}\n})`,{Date,Math,crypto:{randomUUID:()=>`support-${++ids}`}})(require,module,module.exports);
 return{f,render(){si=ri=li=0;return module.exports.Panel({details:f.details,sw:true});},view(){return module.exports.CaseSupport({details:f.details,sw:true});},dispose(){disposed=true;cleanup.forEach(fn=>fn?.());}};
}
for(const native of [false,true]){
 const label=native?'native':'web';
 test(`${label}: guidance retries retain the action identity, case and note and hide raw diagnostics`,async()=>{
  let failed=true;const r=runtime(native,()=>{if(failed){failed=false;throw Error('PRIVATE DIAGNOSTIC');}return'support-test';});r.render().setNote('TEST ONLY — guidance request');await r.render().submit();assert.doesNotMatch(r.render().error,/PRIVATE/);await r.render().submit();assert.deepEqual(r.f.calls[0],r.f.calls[1]);assert.equal(r.f.calls[1].caseId,'case-test');
 });
 test(`${label}: pending guidance locks duplicate taps and departure prevents late writes`,async()=>{
  let resolve;const wait=new Promise(r=>resolve=r),r=runtime(native,()=>wait);r.render().setNote('TEST ONLY — guidance request');const pending=r.render().submit();await r.render().submit();assert.equal(r.f.calls.length,1);r.dispose();resolve('support-test');await pending;assert.equal(r.f.lateWrites,0);
 });
 test(`${label}: older backends expose no case-linked support mutation control`,()=>{
  const r=runtime(native);delete r.f.details.workerSupportRequests;assert.equal(r.view(),null);assert.equal(r.f.calls.length,0);
 });
}

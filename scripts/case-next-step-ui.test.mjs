import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const policy=loadHandlerModule('shared/caseNextStep.ts');
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return{promise,resolve};};
function runtime(native,options={}){
 const state=[],refs=[],cleanups=[];let si=0,ri=0,li=0,disposed=false,ids=0;
 const f={details:{case:{_id:'case-test',version:4,status:'assigned'},nextStepCurrent:false,closureReadiness:{},outcome:null},calls:[],lateWrites:0,...options};
 const react={useState(initial){const i=si++;if(!(i in state))state[i]=initial;return[state[i],next=>{if(disposed)f.lateWrites++;state[i]=typeof next==='function'?next(state[i]):next;}];},useRef(initial){const i=ri++;return refs[i]??(refs[i]={current:initial});},useLayoutEffect(fn){const i=li++;if(!cleanups[i])cleanups[i]=fn();}};
 const jsx=(type,props)=>({type,props});
 const require=name=>name==='react'?react:name==='react/jsx-runtime'?{jsx,jsxs:jsx,Fragment:'fragment'}:name==='convex/react'?{useMutation:()=>async args=>{f.calls.push(structuredClone(args));return f.onCall?f.onCall(args):{version:5};}}:name.endsWith('/caseNextStep')?policy:name.endsWith('/api')?{api:{caseManagement:{setNextStep:'set'}}}:name.endsWith('/plainLanguage')?{plainError:(_error,_locale,fallback)=>fallback}:name.endsWith('/LanguageProvider')?{useLanguage:()=>({locale:'en'})}:name.endsWith('/theme')?{colors:{},type:{}}:{};
 const path=native?'mobile/src/work/CaseNextStep.tsx':'src/components/work/CaseNextStep.tsx';let raw=fs.readFileSync(path,'utf8').replace('function Editor(','export function Editor(');
 const point=' return <>';assert.ok(raw.includes(point));raw=raw.replace(point,' return {submit,setText,setWho,error,busy,editing};\n'+point);
 const code=ts.transpileModule(raw,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,module={exports:{}};
 vm.runInNewContext(`(function(require,module,exports){${code}\n})`,{Date,Math,crypto:{randomUUID:()=>`test-action-${++ids}`}})(require,module,module.exports);
 return{f,render(){si=ri=li=0;return module.exports.Editor({details:f.details,sw:true});},view(){return module.exports.CaseNextStep({details:f.details,actorId:'actor-test',sw:false});},dispose(){disposed=true;cleanups.forEach(fn=>fn?.());}};
}
for(const native of [false,true]){
 const name=native?'native':'web';
 test(`${name}: duplicate taps share a single save and uncertain retries keep the original action/version`,async()=>{
  let failed=true;const r=runtime(native,{onCall:()=>{if(failed){failed=false;throw Error('PRIVATE DIAGNOSTIC');}return{version:5};}});r.render().setText('TEST ONLY clear next step');r.render().setWho('together');await r.render().submit();assert.doesNotMatch(r.render().error,/PRIVATE/);r.f.details.case.version=6;await r.render().submit();assert.equal(r.f.calls.length,2);assert.deepEqual(r.f.calls[0],r.f.calls[1]);assert.equal(r.f.calls[1].expectedVersion,4);assert.equal(r.f.calls[1].step.responsible,'together');
 });
 test(`${name}: a confirmed stale-version conflict preserves the draft and allows an explicit new reviewed save`,async()=>{
  let first=true;const r=runtime(native,{onCall:()=>{if(first){first=false;throw{data:{code:'CONFLICT'}};}return{version:10};}});r.render().setText('TEST ONLY preserved draft');await r.render().submit();r.f.details.case.version=9;await r.render().submit();assert.equal(r.f.calls[1].expectedVersion,9);assert.notEqual(r.f.calls[1].clientActionId,r.f.calls[0].clientActionId);assert.equal(r.f.calls[1].step.text,'TEST ONLY preserved draft');
 });
 test(`${name}: pending saves lock double taps and do not write into a departed screen`,async()=>{
  const wait=deferred(),r=runtime(native,{onCall:()=>wait.promise});r.render().setText('TEST ONLY pending next step');const pending=r.render().submit();await r.render().submit();assert.equal(r.f.calls.length,1);r.dispose();wait.resolve({version:5});await pending;assert.equal(r.f.lateWrites,0);
 });
 test(`${name}: old backend responses cannot expose a new mutation control`,()=>{
  const r=runtime(native);delete r.f.details.nextStepCurrent;assert.equal(r.view(),null);assert.equal(r.f.calls.length,0);
 });
}

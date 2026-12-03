import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const actions=loadHandlerModule('shared/documentRequestActions.ts'),next=loadHandlerModule('shared/caseNextStep.ts');
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return{promise,resolve};};
function runtime(native,kind,options={}){
 const state=[],refs=[],cleanups=[];let si=0,ri=0,li=0,disposed=false,ids=0;
 const f={details:{case:{_id:'case-test',version:4,status:'assigned'},documentRequests:[],closureReadiness:{},outcome:null},request:{_id:'request-test',version:1,status:'open',current:true},calls:[],lateWrites:0,...options};
 const react={useState(initial){const i=si++;if(!(i in state))state[i]=initial;return[state[i],next=>{if(disposed)f.lateWrites++;state[i]=typeof next==='function'?next(state[i]):next;}];},useRef(initial){const i=ri++;return refs[i]??(refs[i]={current:initial});},useLayoutEffect(fn){const i=li++;if(!cleanups[i])cleanups[i]=fn();}};
 const jsx=(type,props)=>({type,props});
 const require=name=>name==='react'?react:name==='react/jsx-runtime'?{jsx,jsxs:jsx,Fragment:'fragment'}:name==='convex/react'?{useMutation:method=>async args=>{f.calls.push({method,args:structuredClone(args)});return f.onCall?f.onCall(method,args):'request-test';}}:name.endsWith('/documentRequestActions')?actions:name.endsWith('/caseNextStep')?next:name.endsWith('/api')?{api:{caseDocumentRequests:{create:'create',respond:'respond',cancel:'cancel'}}}:name.endsWith('/plainLanguage')?{plainError:(_error,_locale,fallback)=>fallback}:name.endsWith('/LanguageProvider')?{useLanguage:()=>({locale:'en'})}:name.endsWith('/theme')?{colors:{},type:{}}:{};
 let raw=fs.readFileSync(native?'mobile/src/work/CaseDocumentRequests.tsx':'src/components/work/CaseDocumentRequests.tsx','utf8');
 raw=raw.replace('function Create(','export function Create(').replace('function Request(','export function Request(');
 const createPoint=' return <>{!open?',requestPoint=' const choices=documents.filter';assert.ok(raw.includes(createPoint)&&raw.includes(requestPoint));
 raw=raw.replace(createPoint,' return {submit,setTitle,setReason,error,busy};\n'+createPoint).replace(requestPoint,' return {submit,setDocumentId,error,busy};\n'+requestPoint);
 const code=ts.transpileModule(raw,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,module={exports:{}};
 vm.runInNewContext(`(function(require,module,exports){${code}\n})`,{Date,Math,crypto:{randomUUID:()=>`action-${++ids}`}})(require,module,module.exports);
 return{f,render(){si=ri=li=0;return kind==='create'?module.exports.Create({details:f.details,sw:true}):module.exports.Request({request:f.request,documents:[],worker:false,sw:true});},view(){return module.exports.CaseDocumentRequests({details:f.details,documents:[],worker:true,sw:true});},dispose(){disposed=true;cleanups.forEach(fn=>fn?.());}};
}
for(const native of [false,true]){
 const name=native?'native':'web';
 test(`${name}: a create retry retains the original case version and identity after subscription updates`,async()=>{
  let failed=true;const r=runtime(native,'create',{onCall:()=>{if(failed){failed=false;throw Error('PRIVATE DIAGNOSTIC');}return'request-test';}});
  r.render().setTitle('TEST ONLY document');r.render().setReason('TEST ONLY purpose');await r.render().submit();assert.doesNotMatch(r.render().error,/PRIVATE/);r.f.details.case.version=5;await r.render().submit();assert.deepEqual(r.f.calls[0],r.f.calls[1]);assert.equal(r.f.calls[1].args.expectedCaseVersion,4);
 });
 test(`${name}: document responses lock duplicate taps and ignore late results after leaving the case`,async()=>{
  const wait=deferred(),r=runtime(native,'respond',{onCall:()=>wait.promise});r.render().setDocumentId('document-test');const pending=r.render().submit('provided');await r.render().submit('provided');assert.equal(r.f.calls.length,1);assert.equal(r.f.calls[0].args.documentId,'document-test');r.dispose();wait.resolve('request-test');await pending;assert.equal(r.f.lateWrites,0);
 });
 test(`${name}: a confirmed conflict permits a new explicit response with the current request version`,async()=>{
  let failed=true;const r=runtime(native,'respond',{onCall:()=>{if(failed){failed=false;throw{data:{code:'CONFLICT'}};}return'request-test';}});await r.render().submit('unavailable');r.f.request.version=2;await r.render().submit('unavailable');assert.equal(r.f.calls[0].args.expectedVersion,1);assert.equal(r.f.calls[1].args.expectedVersion,2);assert.notEqual(r.f.calls[0].args.clientActionId,r.f.calls[1].args.clientActionId);assert.equal(r.f.calls[1].args.documentId,undefined);
 });
 test(`${name}: a backend without document-request capability exposes no new mutation control`,()=>{
  const r=runtime(native,'create');delete r.f.details.documentRequests;assert.equal(r.view(),null);assert.equal(r.f.calls.length,0);
 });
}

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const {nextStepConflict}=loadHandlerModule('shared/caseNextStep.ts');
function runtime(native,onCall){
 const filename=native?'mobile/app/case/[id].tsx':'src/pages/ParalegalDashboard.tsx',name=native?'recordOutcome':'saveOutcome',raw=fs.readFileSync(filename,'utf8'),ast=ts.createSourceFile(filename,raw,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);let found;
 function visit(node){if(ts.isFunctionDeclaration(node)&&node.name?.text===name)found=node;else ts.forEachChild(node,visit);}visit(ast);assert.ok(found);
 const f={caseId:'case-test',selectedCaseId:'case-test',details:{case:{version:4,status:'assistance_underway'},outcomeVersionCheck:true},caseDetail:{case:{version:4,status:'assistance_underway'},outcomeVersionCheck:true},outcomeSummary:'TEST ONLY — clear guidance and next steps.',outcomeCode:'advice_given',outcomeResolution:'resolved',reviewingOutcome:false,outcomeAttempt:{current:null},outcomeLock:{current:false},locale:'en',calls:[],errors:[],pending:Promise.resolve(),lateWrites:0,disposed:false};
 for(const key of ['ReviewingOutcome','OutcomeSummary','RecordingOutcome','Error','Notice'])f[`set${key}`]=value=>{if(f.disposed)f.lateWrites++;f[key[0].toLowerCase()+key.slice(1)]=value;};
 const save=async args=>{f.calls.push(structuredClone(args));return onCall?onCall(args):'outcome-test';};f.recordOutcomeMutation=save;f.recordOutcome=save;
 f.nextStepConflict=nextStepConflict;f.plainError=(_error,_locale,fallback)=>fallback;
 f.run=action=>{f.pending=action().catch(error=>f.errors.push(error));return f.pending;};
 const module={exports:{}},code=ts.transpileModule('export '+found.getText(ast),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 vm.runInNewContext(`(function(module,exports){${code}\n})`,f)(module,module.exports);
 return{f,async call(){const value=module.exports[name]();await(value??f.pending);},begin(){return module.exports[name]();}};
}
for(const native of [false,true]){
 const label=native?'native':'web';
 test(`${label}: outcome confirmation sends the reviewed version and result, and uncertain retries keep that exact payload`,async()=>{
  let failed=true;const r=runtime(native,()=>{if(failed){failed=false;throw Error('PRIVATE DIAGNOSTIC');}return'outcome-test';});
  await r.call();assert.equal(r.f.calls.length,0);r.f.details={case:{version:5,status:'assigned'}};r.f.caseDetail=r.f.details;
  await r.call();assert.equal(r.f.calls[0].expectedVersion,4);assert.equal(r.f.calls[0].resolution,'resolved');await r.call();assert.deepEqual(r.f.calls[0],r.f.calls[1]);
 });
 test(`${label}: a confirmed stale-version conflict requires another review before a fresh outcome save`,async()=>{
  let failed=true;const r=runtime(native,()=>{if(failed){failed=false;throw{data:{code:'CONFLICT'}};}return'outcome-test';});await r.call();await r.call();assert.equal(r.f.reviewingOutcome,false);assert.equal(r.f.outcomeAttempt.current,null);assert.ok(r.f.outcomeSummary.length>20);
  r.f.details={case:{version:6,status:'assistance_underway'},outcomeVersionCheck:true};r.f.caseDetail=r.f.details;await r.call();assert.equal(r.f.calls.length,1);await r.call();assert.equal(r.f.calls[1].expectedVersion,6);
 });
 test(`${label}: synchronous duplicate confirmation taps issue one outcome mutation`,async()=>{
  let resolve;const wait=new Promise(r=>resolve=r),r=runtime(native,()=>wait);await r.call();const first=r.begin(),second=r.begin();assert.equal(r.f.calls.length,1);resolve('outcome-test');await Promise.all([first,second,r.f.pending]);
 });
}
test('native: departure invalidates the frozen outcome attempt and prevents late screen writes',async()=>{
 let resolve;const wait=new Promise(r=>resolve=r),r=runtime(true,()=>wait);await r.call();const pending=r.begin();r.f.disposed=true;r.f.outcomeAttempt.current=null;resolve('outcome-test');await pending;assert.equal(r.f.lateWrites,0);
});
for(const native of [false,true])test(`${native?'native':'web'}: older backends receive only the existing outcome arguments`,async()=>{
 const r=runtime(native);delete r.f.details.outcomeVersionCheck;delete r.f.caseDetail.outcomeVersionCheck;await r.call();await r.call();assert.equal('expectedVersion' in r.f.calls[0],false);
});

// Executes real mobile callbacks with synthetic query results and deferred I/O.
// Authorization, atomicity and provider acceptance are exercised by handler tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as theme from '../mobile/src/theme.ts';
import {loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const copy=loadHandlerModule('shared/helpRoutingCopy.ts');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const candidate={profileId:'profile-test',scopeVersion:2,name:'TEST ONLY — helper'};
function runtime(options={}){
 const states=[],refs=[],cleanups=[];let si=0,ri=0,li=0,disposed=false;
 const f={state:{enabled:true,creationSource:'automatic',requestStatus:'converted_to_case',caseStatus:'assignment_pending',caseId:'case-test',attempts:[{consentId:'old-consent',status:'declined',providerName:'TEST ONLY — previous'}],exceptions:[]},detail:{request:{intakeVersion:2,status:'converted_to_case',version:4,intakeContext:{revision:3}}},choices:{enabled:true,outcome:'matches',candidates:[candidate]},calls:[],queryArgs:[],lateWrites:0,...options};
 const react={useState(initial){const i=si++;if(!(i in states))states[i]=initial;return[states[i],next=>{if(disposed)f.lateWrites++;states[i]=typeof next==='function'?next(states[i]):next;}];},useRef(initial){const i=ri++;return refs[i]??(refs[i]={current:initial});},useLayoutEffect(fn){const i=li++;if(!cleanups[i])cleanups[i]=fn();}};
 const api={helpRouting:Object.fromEntries(['status','candidates','confirmAndOffer','submitForSupport','revokeSharing','withdraw'].map(name=>[name,name])),legalHelp:{getMyRequest:'detail',withdrawMyRequest:'withdrawLegacy'}};
 const dependencies={react,'convex/react':{useQuery:(name,args)=>{f.queryArgs.push({name,args});return args==='skip'?undefined:name==='status'?f.state:name==='detail'?f.detail:f.choices;},useMutation:name=>async args=>{f.calls.push({name,args});return f.onCall?f.onCall(name,args):{status:'offered'};}},'react-native':{StyleSheet:{create:x=>x}},'expo-router':{router:{push(){}}}};
 const require=name=>dependencies[name]??(name.endsWith('/backend/api')?{api}:name.endsWith('/i18n')?{useLanguage:()=>({locale:'sw'})}:name.endsWith('/theme')?theme:name.endsWith('/routingFeature')?{routineRoutingEnabled:true}:name.endsWith('/helpRoutingCopy')?copy:name.endsWith('/plainLanguage')?{plainError:(_e,_l,fallback)=>fallback,displayLabel:v=>v}:{});
 let raw=fs.readFileSync('mobile/src/intake/RoutingRequestPanel.tsx','utf8').replace('function ConnectedPanel(', 'export function ConnectedPanel(');
 const point='  if (!state || !detail)';assert.ok(raw.includes(point));
 raw=raw.replace(point,'  return {canChoose,selectHelper,changeConsent,sendAlternative,askTeam,setConfirm,confirmWithdrawal,busy,error,selected,consent};\n'+point);
 const code=ts.transpileModule(raw,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,module={exports:{}};
 vm.runInNewContext(`(function(require,module,exports){${code}\n})`,{Date,Math})(require,module,module.exports);
 const render=()=>{si=ri=li=0;return module.exports.ConnectedPanel({requestId:'request-test'});};render();
 return{f,render,count:name=>f.calls.filter(call=>call.name===name).length,unmount(){disposed=true;cleanups.forEach(fn=>fn?.());},choose(){render().selectHelper(candidate);render().changeConsent(true);}};
}
test('native alternatives need fresh named permission and retry the identical action after uncertainty',async()=>{
 let first=true;const r=runtime({onCall:()=>{if(first){first=false;throw Error('Synthetic private diagnostic');}return {status:'offered'};}});
 await r.render().sendAlternative();assert.equal(r.count('confirmAndOffer'),0);
 r.choose();await r.render().sendAlternative();assert.equal(r.count('confirmAndOffer'),1);assert.doesNotMatch(r.render().error,/private diagnostic/);
 await r.render().sendAlternative();const calls=r.f.calls.filter(c=>c.name==='confirmAndOffer');assert.equal(calls.length,2);assert.deepEqual(calls[0].args,calls[1].args);assert.equal(calls[0].args.expectedVersion,4);assert.equal(calls[0].args.contextRevision,3);assert.equal(r.render().consent,false);
});
test('pending, accepted, closed, withdrawn, staff and active-exception requests do not offer a second helper',async()=>{
 for(const change of [{attempts:[{status:'offered'}]},{attempts:[{status:'accepted'}]},{caseStatus:'resolved'},{requestStatus:'withdrawn'},{creationSource:'staff'},{exceptions:[{status:'in_progress'}]},{enabled:false}]){
  const r=runtime();r.f.state={...r.f.state,...change};r.choose();assert.equal(r.render().canChoose,false);await r.render().sendAlternative();await r.render().askTeam();assert.equal(r.f.calls.length,0);
 }
 const draft=runtime();draft.f.detail.request.status='draft';assert.equal(draft.render().canChoose,false);
});
test('an explicit native support action never sends a provider offer',async()=>{
 const r=runtime({choices:{enabled:true,outcome:'no_match',candidates:[]}});await r.render().askTeam();assert.equal(r.count('submitForSupport'),1);assert.equal(r.count('confirmAndOffer'),0);assert.equal(r.f.calls[0].args.askForHuman,true);
});
test('sharing revocation and whole-request withdrawal are distinct confirmed actions',async()=>{
 const r=runtime();r.f.state.attempts=[{status:'accepted',consentId:'active-consent'}];
 await r.render().confirmWithdrawal();assert.equal(r.f.calls.length,0);
 r.render().setConfirm('sharing');await r.render().confirmWithdrawal();assert.equal(r.count('revokeSharing'),1);assert.equal(r.count('withdraw'),0);assert.equal(r.f.calls[0].args.consentId,'active-consent');
 r.render().setConfirm('request');await r.render().confirmWithdrawal();assert.equal(r.count('withdraw'),1);assert.equal(r.count('withdrawLegacy'),0);
 const legacy=runtime();legacy.f.state={...legacy.f.state,creationSource:undefined,attempts:[]};legacy.render().setConfirm('request');await legacy.render().confirmWithdrawal();assert.equal(legacy.count('withdrawLegacy'),1);assert.equal(legacy.count('withdraw'),0);
});
test('leaving native progress during an action prevents late state writes',async()=>{
 const wait=deferred(),r=runtime({onCall:()=>wait.promise});r.choose();const task=r.render().sendAlternative();r.unmount();wait.resolve({status:'offered'});await task;assert.equal(r.f.lateWrites,0);
});
test('native progress serializes double taps while a provider action is pending',async()=>{
 const wait=deferred(),r=runtime({onCall:()=>wait.promise});r.choose();const first=r.render().sendAlternative();await r.render().sendAlternative();assert.equal(r.count('confirmAndOffer'),1);wait.resolve({status:'offered'});await first;
});

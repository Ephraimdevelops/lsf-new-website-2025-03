import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const profile={_id:'profile-test',userId:'worker-test',proposedBy:'proposer-test',scopeVersion:3,professionalCurrent:true,publicName:'TEST ONLY — helper'};
function runtime({record=profile,reviewerId='reviewer-test',onCall}={}){
 const values=[],refs=[],cleanups=[];let si=0,ri=0,li=0,disposed=false,lateWrites=0;const calls=[];
 const react={useState(initial){const i=si++;if(!(i in values))values[i]=initial;return[values[i],next=>{if(disposed)lateWrites++;values[i]=typeof next==='function'?next(values[i]):next;}];},useRef(initial){const i=ri++;return refs[i]??(refs[i]={current:initial});},useLayoutEffect(fn){const i=li++;if(!cleanups[i])cleanups[i]=fn();}};
 const require=name=>name==='react'?react:name==='convex/react'?{useMutation:()=>async args=>{calls.push(args);return onCall?.(args);}}:name.endsWith('/_generated/api')?{api:{providerRouting:{review:'review'}}}:name.endsWith('/LanguageProvider')?{useLanguage:()=>({locale:'sw'})}:name.endsWith('/usePlainError')?{usePlainError:()=>((_e,fallback)=>fallback)}:{};
 let raw=fs.readFileSync('src/pages/ProviderRoutingReviews.tsx','utf8').replace('function ReviewProfile(', 'export function ReviewProfile(');
 const point='  const issueNames:';assert.ok(raw.includes(point));raw=raw.replace(point,'  return {decide,setChecked,setExpiry,setNote,message};\n'+point);
 const code=ts.transpileModule(raw,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,module={exports:{}};
 vm.runInNewContext(`(function(require,module,exports){${code}\n})`,{Date})(require,module,module.exports);
 const render=()=>{si=ri=li=0;return module.exports.ReviewProfile({profile:record,reviewerId});};render();
 return{render,calls,prepare(){render().setChecked(true);render().setExpiry(new Date(Date.now()+86400000).toISOString().slice(0,10));render().setNote('TEST ONLY — independent verification of scope and current permissions.');},unmount(){disposed=true;cleanups.forEach(fn=>fn?.());},get lateWrites(){return lateWrites;}};
}
test('scope review requires evidence attestation, expiry and independent reviewer before approval',async()=>{
 const r=runtime();await r.render().decide('approve');assert.equal(r.calls.length,0);r.prepare();await r.render().decide('approve');assert.equal(r.calls.length,1);assert.equal(r.calls[0].expectedScopeVersion,3);assert.equal(r.calls[0].decision,'approve');assert.ok(r.calls[0].reviewExpiresAt>Date.now());
 for(const reviewerId of ['worker-test','proposer-test']){const own=runtime({reviewerId});own.prepare();await own.render().decide('approve');assert.equal(own.calls.length,0);}
 const invalid=runtime({record:{...profile,professionalCurrent:false}});invalid.prepare();await invalid.render().decide('approve');assert.equal(invalid.calls.length,0);
});
test('a reasoned suspension does not require granting approval or claiming provider availability',async()=>{
 const r=runtime({record:{...profile,professionalCurrent:false}});r.render().setNote('TEST ONLY — current affiliation could not be verified.');await r.render().decide('suspend');assert.equal(r.calls[0].decision,'suspend');assert.equal(r.calls[0].reviewExpiresAt,undefined);assert.equal('availability' in r.calls[0],false);
});
test('scope review handles unmount during mutation without late state writes',async()=>{
 let resolve;const wait=new Promise(r=>{resolve=r;});const r=runtime({onCall:()=>wait});r.prepare();const pending=r.render().decide('approve');r.unmount();resolve();await pending;assert.equal(r.lateWrites,0);
});

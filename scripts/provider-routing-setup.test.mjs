import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const scope={jurisdiction:'tanzania_mainland',areas:[{region:'Dar es Salaam',allDistricts:false,districts:['Kinondoni']}],issues:['employment'],acceptsUnclassified:true,languages:['sw']};
function runtime({profile,onCall,native=false}={}){
 const values=[],refs=[],cleanups=[];let si=0,ri=0,li=0,disposed=false;const calls=[];let lateWrites=0;
 const react={useState(initial){const i=si++;if(!(i in values))values[i]=typeof initial==='function'?initial():initial;return[values[i],next=>{if(disposed)lateWrites++;values[i]=typeof next==='function'?next(values[i]):next;}];},useRef(initial){const i=ri++;return refs[i]??(refs[i]={current:initial});},useLayoutEffect(fn){const i=li++;if(!cleanups[i])cleanups[i]=fn();}};
 const api={providerRouting:{propose:'propose',setAvailability:'setAvailability'}};
 const require=name=>name==='react'?react:name==='react-native'?{StyleSheet:{create:x=>x}}:name.endsWith('/theme')?loadHandlerModule('mobile/src/theme.ts'):name==='convex/react'?{useMutation:name=>async args=>{calls.push({name,args});return onCall?.(name,args);}}:(name.endsWith('/_generated/api')||name.endsWith('/backend/api'))?{api}:name.endsWith('/providerRouting')?loadHandlerModule('shared/providerRouting.ts'):(name.endsWith('/LanguageProvider')||name.endsWith('/i18n'))?{useLanguage:()=>({locale:'sw'})}:name.endsWith('/plainLanguage')?{plainError:(_e,_l,fallback)=>fallback}:name.endsWith('/usePlainError')?{usePlainError:()=>((_error,fallback)=>fallback)}:{};
 let raw=fs.readFileSync(native?'mobile/src/provider/ProviderRoutingSetup.tsx':'src/components/provider/ProviderRoutingSetup.tsx','utf8').replace('function ScopeEditor(', 'export function ScopeEditor(');
 const point=native?'  return (\n    <View style={styles.section}>':'  return (\n    <div className="space-y-4">';const index=raw.lastIndexOf(point);assert.ok(index>=0);raw=raw.slice(0,index)+'  return {save,setScope,setName,setAvailability,setLimit,message,scope,availability,limit};\n'+raw.slice(index);
 const code=ts.transpileModule(raw,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,module={exports:{}};
 vm.runInNewContext(`(function(require,module,exports){${code}\n})`,{Date})(require,module,module.exports);
 const render=()=>{si=ri=li=0;return module.exports.ScopeEditor({profile,organizationId:profile?.organizationId,defaultName:'TEST ONLY — helper'});};render();
 return{render,calls,unmount(){disposed=true;cleanups.forEach(fn=>fn?.());},get lateWrites(){return lateWrites;}};
}
test('provider setup defaults do not silently claim coverage, language or accepting capacity',async()=>{
 const r=runtime();assert.equal(r.render().availability,'unavailable');assert.equal(r.render().limit,'0');await r.render().save(false);assert.equal(r.calls.length,0);
 r.render().setScope(scope);await r.render().save(false);assert.equal(r.calls.length,1);assert.equal(r.calls[0].name,'propose');assert.equal(r.calls[0].args.availability,'unavailable');assert.equal(r.calls[0].args.maxActiveRequests,0);assert.equal('decision' in r.calls[0].args,false);
});
test('capacity updates use the owner-only endpoint without pretending to review new scope',async()=>{
 const profile={_id:'profile-test',scopeVersion:3,scope,availability:'paused',maxActiveRequests:0,publicName:'TEST ONLY — helper',organizationId:'organisation-test'};
 const r=runtime({profile});r.render().setLimit('2');r.render().setAvailability('accepting');await r.render().save(true);
 assert.equal(r.calls[0].name,'setAvailability');assert.deepEqual(JSON.parse(JSON.stringify(r.calls[0].args)),{profileId:'profile-test',availability:'accepting',maxActiveRequests:2});
 await r.render().save(false);assert.equal(r.calls[1].name,'propose');assert.equal(r.calls[1].args.expectedScopeVersion,3);assert.equal(r.calls[1].args.organizationId,'organisation-test');
});
test('provider request limits reject fractions, negatives and empty values before mutation',async()=>{
 const r=runtime();r.render().setScope(scope);
 for(const limit of ['','-1','1.5','51']){r.render().setLimit(limit);await r.render().save(false);}
 assert.equal(r.calls.length,0);
});
test('a provider settings response cannot write into an unmounted editor',async()=>{
 let resolve;const wait=new Promise(r=>{resolve=r;});const r=runtime({onCall:()=>wait});r.render().setScope(scope);const pending=r.render().save(false);r.unmount();resolve();await pending;assert.equal(r.lateWrites,0);
});

test('native scope setup requires explicit coverage and distinguishes active capacity from scope review',async()=>{
 const fresh=runtime({native:true});await fresh.render().save(false);assert.equal(fresh.calls.length,0);assert.equal(fresh.render().availability,'unavailable');assert.equal(fresh.render().limit,'0');
 fresh.render().setScope(scope);await fresh.render().save(false);assert.equal(fresh.calls[0].name,'propose');assert.equal(fresh.calls[0].args.maxActiveRequests,0);
 const profile={_id:'profile-test',scopeVersion:4,scope,availability:'paused',maxActiveRequests:0,publicName:'TEST ONLY — helper'};
 const existing=runtime({native:true,profile});existing.render().setAvailability('accepting');existing.render().setLimit('3');await existing.render().save(true);assert.equal(existing.calls[0].name,'setAvailability');assert.equal(existing.calls[0].args.maxActiveRequests,3);
 await existing.render().save(false);assert.equal(existing.calls[1].args.expectedScopeVersion,4);
});
test('native scope editor does not acknowledge an action after unmount',async()=>{
 let resolve;const wait=new Promise(r=>{resolve=r;});const r=runtime({native:true,onCall:()=>wait});r.render().setScope(scope);const pending=r.render().save(false);r.unmount();resolve();await pending;assert.equal(r.lateWrites,0);
});

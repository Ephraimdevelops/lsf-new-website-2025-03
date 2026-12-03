import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import ts from 'typescript';
import {harness,loadHandlerModule} from './test-support/convex-handler-harness.mjs';
function component(file,capability,role='admin'){
 const calls=[],api={ops:{getSystemStatus:'capability'},users:{currentAccess:'access'},paralegals:{getMyApplication:'application',updateParalegalProfile:'update'},providerRouting:{reviewQueue:'queue'}};
 const react={useState:initial=>[typeof initial==='function'?initial():initial,()=>{}],useRef:initial=>({current:initial}),useEffect:()=>{},useLayoutEffect:()=>{}};
 const jsx=(type,props)=>({type,props});
 const query=(ref,args)=>{calls.push({ref,args});return ref==='capability'?capability===undefined?{}:{providerSetupAvailable:capability}:ref==='access'?{roles:[role],userId:'fixture-admin'}:ref==='application'?{_id:'fixture-app',status:'approved'}:undefined;};
 const require=name=>name==='react'?react:name==='react/jsx-runtime'?{jsx,jsxs:jsx}:name==='convex/react'?{useQuery:query,useMutation:()=>()=>{throw Error('Read-only gate test');}}:name==='react-native'?{View:'view',Text:'text',Pressable:'pressable',TextInput:'input',StyleSheet:{create:value=>value}}:name==='expo-router'?{router:{push(){}}}:name==='react-router-dom'?{Link:'link'}:name.endsWith('/_generated/api')||name.endsWith('/backend/api')?{api}:name.endsWith('/LanguageProvider')||name.endsWith('/i18n')?{useLanguage:()=>({locale:'sw'})}:name.endsWith('/auth')?{useAuth:()=>({isSignedIn:true})}:name.endsWith('/theme')?loadHandlerModule('mobile/src/theme.ts'):name.endsWith('/ProviderRoutingSetup')?{ProviderRoutingSetup:'provider-setup'}:name.endsWith('/routingFeature')?{routineRoutingEnabled:false}:name.endsWith('/providerRouting')?loadHandlerModule('shared/providerRouting.ts'):{};
 const code=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText,module={exports:{}};
 vm.runInNewContext(`(function(require,module,exports){${code}\n})`,{})(require,module,module.exports);return{render:()=>module.exports.default(),calls};
}
function contains(tree,type){if(!tree||typeof tree!=='object')return false;if(tree.type===type)return true;return Object.values(tree).some(value=>Array.isArray(value)?value.some(item=>contains(item,type)):contains(value,type));}
test('web providers can prepare before matching starts; older backends do not receive unsupported setup queries',()=>{
 const file='src/components/provider/ProviderRoutingSetup.tsx';assert.ok(component(file,true).render());for(const capability of [false,undefined])assert.equal(component(file,capability).render(),null);
});
test('scope-review queue depends on deployed capability and current reviewer role, not a matching rollout switch',()=>{
 const file='src/pages/ProviderRoutingReviews.tsx';for(const [capability,role,expected]of [[true,'admin',false],[true,'user',true],[undefined,'admin',true],[false,'admin',true]]){const r=component(file,capability,role);r.render();assert.equal(r.calls.find(row=>row.ref==='queue').args==='skip',expected);}
});
test('native request setup is reachable while matching is off, with compatible legacy fallback',()=>{
 const file='mobile/app/paralegal-availability.tsx';for(const capability of [true,false,undefined]){const r=component(file,capability,'paralegal');assert.equal(contains(r.render(),'provider-setup'),capability===true);}
});
test('public provider-setup capability never enables the automatic matching backend',async()=>{
 const previous=process.env.HAKI_ROUTINE_ROUTING_ENABLED;delete process.env.HAKI_ROUTINE_ROUTING_ENABLED;
 try{const h=harness(),status=await h.invoke(loadHandlerModule('convex/ops.ts').getSystemStatus);assert.equal(status.providerSetupAvailable,true);assert.throws(()=>loadHandlerModule('convex/lib/routineRouting.ts').requireRoutineRoutingEnabled(),/not enabled/);}
 finally{if(previous===undefined)delete process.env.HAKI_ROUTINE_ROUTING_ENABLED;else process.env.HAKI_ROUTINE_ROUTING_ENABLED=previous;}
});

// Executes real progress views with JSX/hook doubles; no browser/device layout claim.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import * as theme from '../mobile/src/theme.ts';
import {loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const copy=loadHandlerModule('shared/helpRoutingCopy.ts');
function runtime(native,{availability='unavailable',closed=false,locale='en'}={}){
 const states=[],refs=[],calls=[];let si=0,ri=0;
 const state={enabled:true,creationSource:'automatic',requestStatus:'converted_to_case',caseStatus:closed?'resolved':'assigned',caseId:'case-test',attempts:[{consentId:'consent-test',status:'accepted',availability,providerName:'TEST ONLY helper'}],exceptions:[]};
 const api={helpRouting:Object.fromEntries(['status','candidates','revokeSharing','confirmAndOffer','submitForSupport','withdraw'].map(name=>[name,name])),legalHelp:{getMyRequest:'detail',withdrawMyRequest:'withdrawLegacy'}};
 const jsx=(type,props)=>({type,props});
 const deps={react:{useState(initial){const i=si++;if(!(i in states))states[i]=initial;return[states[i],value=>states[i]=typeof value==='function'?value(states[i]):value];},useRef(initial){return refs[ri++]??(refs[ri-1]={current:initial});},useLayoutEffect(){}},'react/jsx-runtime':{jsx,jsxs:jsx,Fragment:'Fragment'},'convex/react':{useQuery:(name,args)=>args==='skip'?undefined:name==='status'?state:name==='detail'?{request:{intakeVersion:2,status:'converted_to_case',version:4,intakeContext:{revision:3}}}:{enabled:true,outcome:'matches',candidates:[]},useMutation:name=>async args=>{calls.push({name,args});return{status:'revoked'};}},'react-native':{StyleSheet:{create:value=>value},Text:'Text',View:'View'},'react-router-dom':{Link:'Link'},'expo-router':{router:{push(){}}}};
 const require=name=>deps[name]??(name.endsWith('/api')?{api}:name.endsWith('/helpRoutingCopy')?copy:name.endsWith('/plainLanguage')?{displayLabel:value=>value,plainError:(_e,_l,fallback)=>fallback}:name.endsWith('/LanguageProvider')||name.endsWith('/i18n')?{useLanguage:()=>({locale})}:name.endsWith('/usePlainError')?{usePlainError:()=>()=>''}:name.endsWith('/theme')?theme:name.endsWith('/routingFeature')?{routineRoutingEnabled:true}:name.endsWith('/button')||name.endsWith('/Button')?{Button:'Button'}:name.endsWith('/ProviderChoice')?{default:'ProviderChoice',ProviderChoice:'ProviderChoice',routingSupportOutcome:copy.routingSupportOutcome}:{TeamHandover:'TeamHandover'});
 const file=native?'mobile/src/intake/RoutingRequestPanel.tsx':'src/components/haki-yangu/RoutingRequestPanel.tsx';
 const source=fs.readFileSync(file,'utf8').replace('function ConnectedPanel(','export function ConnectedPanel('),code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,module={exports:{}};
 vm.runInNewContext(`(function(require,module,exports){${code}\n})`,{Date,Math,crypto:{randomUUID:()=> 'test-action-id'}})(require,module,module.exports);
 return {calls,render(){si=ri=0;return module.exports.ConnectedPanel({requestId:'request-test'});}};
}
function nodes(tree){if(!tree||typeof tree!=='object')return[];if(Array.isArray(tree))return tree.flatMap(nodes);return[tree,...nodes(tree.props?.children)];}
function text(tree){if(typeof tree==='string')return tree;if(!tree||typeof tree!=='object')return'';if(Array.isArray(tree))return tree.map(text).join(' ');return[tree.props?.label??'',text(tree.props?.children)].join(' ');}
function control(tree,label){return nodes(tree).find(node=>node.props?.label===label||['button','Button'].includes(node.type)&&text(node.props.children).trim()===label);}
for(const native of [false,true]){
 const platform=native?'native':'web';
 test(`${platform}: unavailable authority replaces active-assistance copy and preserves a history link`,()=>{const r=runtime(native),tree=r.render(),words=text(tree);assert.match(words,/Choose another helper/);assert.match(words,/cannot take or continue this request/);assert.match(words,/View request history/);assert.ok(control(tree,'Change helper'));assert.doesNotMatch(words,/Continue with messages and assistance/);assert.equal(r.calls.length,0);});
 test(`${platform}: changing helper requires explicit revocation confirmation and never sends a new offer or withdraws the entire request`,async()=>{const r=runtime(native),change=control(r.render(),'Change helper');(change.props.onPress??change.props.onClick)();assert.equal(r.calls.length,0);const confirm=control(r.render(),'Yes, withdraw');assert.ok(confirm);await(confirm.props.onPress??confirm.props.onClick)();await new Promise(setImmediate);assert.deepEqual(structuredClone(r.calls),[{name:'revokeSharing',args:{consentId:'consent-test'}}]);});
 test(`${platform}: permitted accepted work retains ordinary continuation rather than encouraging a new helper`,()=>{const r=runtime(native,{availability:'active'}),tree=r.render();assert.match(text(tree),/Your helper accepted/);assert.match(text(tree),/Continue with messages and assistance/);assert.equal(control(tree,'Change helper'),undefined);});
 test(`${platform}: closed history never offers a helper change even when old authority is unavailable`,()=>{const r=runtime(native,{closed:true}),tree=r.render();assert.match(text(tree),/Review the history and outcome/);assert.equal(control(tree,'Change helper'),undefined);assert.equal(r.calls.length,0);});
}

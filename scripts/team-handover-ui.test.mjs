// Execute the real web/native proposal decision callbacks. Layout/device and
// hosted backend acceptance are separate gates.
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import ts from 'typescript';
import {loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const policy=loadHandlerModule('shared/teamHandover.ts');
const proposal={id:'help_team_proposals:test',status:'proposed',name:'TEST ONLY helper',organizationName:'TEST ONLY organisation',scopeVersion:2,requestVersion:4,contextRevision:3,reason:'coverage',expiresAt:Date.now()+60000,available:true};
function runtime(native=false,provider=false){
 const state=[],refs=[],cleanups=[];let vi=0,ri=0,disposed=false;const f={calls:[],lateWrites:0,options:{candidates:[{profileId:'profile-test',scopeVersion:2,name:'TEST ONLY colleague'}],proposals:[],canPropose:true,blocked:null},run:async()=>({status:'offered'})};
 const react={useState(initial){const i=vi++;if(!(i in state))state[i]=initial;return[state[i],value=>{if(disposed)f.lateWrites++;state[i]=typeof value==='function'?value(state[i]):value;}];},useRef(initial){const i=ri++;return refs[i]??(refs[i]={current:initial});},useLayoutEffect(fn){if(!cleanups.length)cleanups.push(fn());}};
 const api={helpRouting:{confirmTeamHandover:'confirm',dismissTeamProposal:'dismiss',proposeTeamHandover:'propose',teamOptions:'options'}};
 function require(name){
  if(name==='react')return react;if(name==='convex/react')return{useQuery:()=>f.options,useMutation:method=>async args=>{f.calls.push({method,args});return f.run(method,args);}};
  if(name.endsWith('/_generated/api')||name.endsWith('/backend/api'))return{api};if(name.endsWith('/teamHandover'))return policy;
  if(name.endsWith('/LanguageProvider')||name.endsWith('/i18n'))return{useLanguage:()=>({locale:'sw'})};
  if(name.endsWith('/usePlainError'))return{usePlainError:()=>((_error,fallback)=>fallback)};
  if(name.endsWith('/plainLanguage'))return{plainError:(_error,_locale,fallback)=>fallback};
  if(name==='react-native')return{StyleSheet:{create:x=>x}};if(name.endsWith('/theme'))return{colors:{},radius:{},type:{}};
  return {};
 }
 const filename=provider?(native?'mobile/src/provider/ProviderTeamHandover.tsx':'src/components/provider/ProviderTeamHandover.tsx'):(native?'mobile/src/intake/TeamHandover.tsx':'src/components/haki-yangu/TeamHandover.tsx');
 let raw=fs.readFileSync(filename,'utf8').replace(provider?'function ProposalForm(':'function Proposal(',provider?'export function ProposalForm(':'export function Proposal(');
 const point=native?'  return <View style={styles.panel}':provider?'  return <details className=':'  return <section className=';assert.ok(raw.includes(point));raw=raw.replace(point,(provider?'  return {selected,setSelected,busy,message,act};\n':'  return {permission,setPermission,busy,message,decide};\n')+point);
 const compiled=ts.transpileModule(raw,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,module={exports:{}};
 vm.runInNewContext(`(function(require,module,exports){${compiled}\n})`,{Date,Math,crypto:{randomUUID:()=> 'synthetic-stable-key'}})(require,module,module.exports);
 return {f,render(p=proposal){vi=ri=0;return provider?module.exports.ProposalForm({consentId:'consent-test',onAppointments(){}}):module.exports.Proposal({proposal:p});},dispose(){disposed=true;cleanups.forEach(fn=>fn?.());}};
}
for(const native of [false,true]){
 const platform=native?'native':'web';
 test(`${platform}: beneficiary consent is mandatory and refusal never sends a replacement offer`,async()=>{const r=runtime(native);await r.render().decide(true);assert.equal(r.f.calls.length,0);await r.render().decide(false);assert.equal(r.f.calls[0].method,'dismiss');assert.equal(r.f.calls.length,1);});
 test(`${platform}: duplicate taps share one action and an uncertain retry keeps exact versions and action identifier`,async()=>{
  const r=runtime(native);let reject;r.f.run=()=>new Promise((_,no)=>reject=no);r.render().setPermission(true);const a=r.render().decide(true),b=r.render().decide(true);assert.equal(r.f.calls.length,1);reject(Error('uncertain transport'));await Promise.all([a,b]);r.f.run=async()=>({status:'offered'});await r.render().decide(true);assert.equal(r.f.calls.length,2);assert.deepEqual(r.f.calls[0].args,r.f.calls[1].args);assert.equal(r.f.calls[0].args.expectedVersion,4);assert.equal(r.render().permission,false);
 });
 test(`${platform}: late acknowledgements after leaving the screen never update the disposed screen`,async()=>{const r=runtime(native);let resolve;r.f.run=()=>new Promise(yes=>resolve=yes);r.render().setPermission(true);const pending=r.render().decide(true);r.dispose();resolve({status:'offered'});await pending;assert.equal(r.f.lateWrites,0);});
}
test('expired/unavailable proposals cannot submit and changed proposal versions reset the permission component key',()=>{
 assert.throws(()=>policy.teamConfirmation({...proposal,expiresAt:Date.now()-1},true,'synthetic-action'));
 assert.throws(()=>policy.teamConfirmation({...proposal,available:false},true,'synthetic-action'));
 for(const field of ['scopeVersion','requestVersion','contextRevision'])assert.notEqual(policy.teamProposalKey(proposal),policy.teamProposalKey({...proposal,[field]:99}));
 assert.match(policy.teamHandoverDisclosure(proposal,'en'),/case history, messages, documents and recordings/);assert.match(policy.teamHandoverDisclosure(proposal,'sw'),/historia ya kesi, ujumbe, nyaraka na rekodi za sauti/);
});

for(const native of [false,true]) {
 const platform=native?'native':'web';
 test(`${platform}: provider suggestions reuse the action on uncertain retry and never bypass beneficiary confirmation`,async()=>{
  const r=runtime(native,true);r.render().setSelected('profile-test');let reject;r.f.run=()=>new Promise((_,no)=>reject=no);const a=r.render().act(false),b=r.render().act(false);assert.equal(r.f.calls.length,1);assert.equal(r.f.calls[0].method,'propose');reject(Error('uncertain transport'));await Promise.all([a,b]);r.f.run=async()=>({status:'proposed'});await r.render().act(false);assert.deepEqual(r.f.calls[0].args,r.f.calls[1].args);assert.equal(r.f.calls.every(call=>call.method!=='confirm'),true);
 });
 test(`${platform}: blocked appointment/capacity states cannot propose and cancellation only cancels the pending suggestion`,async()=>{
  const r=runtime(native,true);r.render().setSelected('profile-test');r.f.options={candidates:[],proposals:[],blocked:'appointment',canPropose:false};await r.render().act(false);assert.equal(r.f.calls.length,0);r.f.options={candidates:[],proposals:[{id:'proposal-test',status:'proposed'}],canPropose:false,blocked:null};await r.render().act(true);assert.equal(r.f.calls.length,1);assert.equal(r.f.calls[0].method,'dismiss');assert.equal(r.f.calls[0].args.proposalId,'proposal-test');
 });
 test(`${platform}: provider navigation during a pending proposal ignores late acknowledgement`,async()=>{const r=runtime(native,true);r.render().setSelected('profile-test');let resolve;r.f.run=()=>new Promise(yes=>resolve=yes);const pending=r.render().act(false);r.dispose();resolve({status:'proposed'});await pending;assert.equal(r.f.lateWrites,0);});
}

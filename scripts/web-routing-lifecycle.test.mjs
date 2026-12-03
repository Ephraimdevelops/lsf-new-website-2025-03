// Executes the real form callbacks with deferred I/O. This is not a DOM/device
// test; browser layout and Convex handler authorisation have separate evidence.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import {loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const drafts=loadHandlerModule('src/lib/webIntakeDraft.ts');
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const candidate={profileId:'synthetic-profile',scopeVersion:1,name:'TEST ONLY — helper'};
function runtime(options={}){
 const values=[],refs=[],effects=[];let vi=0,ri=0,ei=0,disposed=false,pending=[];
 const f={signedIn:true,enabled:true,existing:null,choices:{enabled:true,outcome:'matches',candidates:[candidate]},calls:[],lateWrites:0,...options};
 const state=(initial)=>{const i=vi++;if(!(i in values))values[i]=typeof initial==='function'?initial():initial;return[values[i],next=>{if(disposed)f.lateWrites++;values[i]=typeof next==='function'?next(values[i]):next;}];};
 const react={useState:state,useRef(initial){const i=ri++;return refs[i]??(refs[i]={current:initial});},useEffect(fn,deps){const i=ei++,old=effects[i];if(!old||!deps||deps.some((v,j)=>v!==old.deps?.[j]))pending.push(()=>{old?.cleanup?.();effects[i]={deps,cleanup:fn()};});}};
 const names=['removeDraftAttachment','saveDraft','generateAttachmentUploadUrl','attachToDraft','submit'];
 const api={legalHelp:Object.fromEntries([...names,'getDraft'].map(n=>[n,n])),users:{current:'current',contactPreference:'contactPreference'},journeyAnalytics:{record:'record'},helpRouting:{candidates:'candidates',confirmAndOffer:'confirmAndOffer',submitForSupport:'submitForSupport'}};
 function result(name,args){
  if(name==='saveDraft'){
   const version=(f.existing?.request.version??0)+1;
   f.existing={request:{...args,_id:'synthetic-request',publicId:'HYR-SYNTHETIC',status:'draft',version},attachments:f.existing?.attachments??[]};
   return {requestId:'synthetic-request',publicId:'HYR-SYNTHETIC',status:'draft',version};
  }
  if(name==='removeDraftAttachment'){f.existing.request.version++;f.existing.attachments=f.existing.attachments.filter(a=>a._id!==args.attachmentId);return {status:'removed',version:f.existing.request.version};}
  if(name==='generateAttachmentUploadUrl')return 'https://example.invalid/synthetic-upload';
  if(name==='attachToDraft'){f.existing.request.version++;f.existing.attachments=[{name:args.name}];return {version:f.existing.request.version};}
  if(name==='submit'||name==='submitForSupport'||name==='confirmAndOffer')return {requestId:'synthetic-request',publicId:'HYR-SYNTHETIC',status:name==='confirmAndOffer'?'offered':'submitted'};
 }
 const call=async(name,args)=>{f.calls.push({name,args});return f.onCall?f.onCall(name,args,()=>result(name,args)):result(name,args);};
 const dependencies={react,'@clerk/clerk-react':{useAuth:()=>({isSignedIn:f.signedIn}),useUser:()=>({user:null})},'convex/react':{useMutation:name=>args=>call(name,args),useQuery:(name,args)=>args==='skip'?undefined:name==='getDraft'?f.existing:name==='candidates'?f.choices:null},'react-router-dom':{useSearchParams:()=>[new URLSearchParams()]}};
 function require(name){if(dependencies[name])return dependencies[name];if(name.endsWith('/backend/api')||name.endsWith('/_generated/api'))return {api};if(name.endsWith('/webIntakeDraft'))return drafts;if(name.endsWith('/tanzaniaPhone'))return loadHandlerModule('shared/tanzaniaPhone.ts');if(name.endsWith('/contactPreferences'))return loadHandlerModule('shared/contactPreferences.ts');if(name.endsWith('/routingFeature'))return {routineRoutingEnabled:f.enabled};if(name.endsWith('/ProviderChoice'))return {routingSupportOutcome:v=>['no_match','human_requested','specialist_support','review_needed'].includes(v)};if(name.endsWith('/LanguageProvider'))return {useLanguage:()=>({locale:'sw',setLocale(){}})};if(name.endsWith('/usePlainError'))return {usePlainError:()=>((_error,fallback)=>fallback)};if(name.endsWith('/useCopy'))return {useCopy:()=>x=>x};return {};}
 let raw=fs.readFileSync('src/pages/RequestHelp.tsx','utf8').replace('function RequestHelpForm(', 'export function RequestHelpForm(');
 const point='  const issueLabels:';assert.ok(raw.includes(point),'form callback exposure point changed');
 raw=raw.replace(point,'  return {draft,review,send,update,chooseFile,removeRemoteAttachment,selectHelper,setConsent,setSharingConsent,routingRequestId,selectedHelper,sharingConsent,error,step};\n'+point);
 const compiled=ts.transpileModule(raw,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,module={exports:{}};
 const storage=new Map();
 vm.runInNewContext(`(function(require,module,exports){${compiled}\n})`,{crypto:globalThis.crypto,URLSearchParams,sessionStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},window:{confirm:()=>true},fetch:async(...args)=>{f.calls.push({name:'binary',args});return f.onBinary?f.onBinary(...args):{ok:true,json:async()=>({storageId:'synthetic-storage'})};}})(require,module,module.exports);
 const render=()=>{vi=ri=ei=0;pending=[];const screen=module.exports.RequestHelpForm({owner:f.signedIn?'synthetic-owner':null});pending.forEach(fn=>fn());return screen;};
 render();render();
 const r={f,render,count:name=>f.calls.filter(c=>c.name===name).length,unmount(){disposed=true;effects.forEach(e=>e.cleanup?.());}};
 r.prepare=async()=>{r.render().update({story:'TEST ONLY — synthetic request for support.',region:'Dar es Salaam',district:'Kinondoni'});await r.render().review();r.render().selectHelper(candidate);r.render().setConsent(true);r.render().setSharingConsent(true);};
 return r;
}
test('leaving during matching preparation prevents late draft acknowledgement and further work',async()=>{
 const wait=deferred(),r=runtime({onCall:(name,_args,next)=>name==='saveDraft'?wait.promise:next()});
 r.render().update({story:'TEST ONLY — synthetic issue.',region:'Dar es Salaam',district:'Kinondoni'});const task=r.render().review();r.unmount();wait.resolve({requestId:'synthetic-request',publicId:'HYR-SYNTHETIC',status:'draft',version:1});await task;
 assert.equal(r.f.lateWrites,0);assert.equal(r.render().routingRequestId,null);assert.equal(r.count('confirmAndOffer'),0);
});
test('leaving before an upload URL returns prevents binary transfer and dispatch',async()=>{
 const wait=deferred(),r=runtime({onCall:(name,_args,next)=>name==='generateAttachmentUploadUrl'?wait.promise:next()});await r.prepare();
 r.render().chooseFile({name:'synthetic.pdf',type:'application/pdf',size:10});r.render().setConsent(true);r.render().setSharingConsent(true);
 const task=r.render().send();await tick();assert.equal(r.count('generateAttachmentUploadUrl'),1);r.unmount();wait.resolve('https://example.invalid/synthetic-upload');await task;
 assert.equal(r.count('binary'),0);assert.equal(r.count('attachToDraft'),0);assert.equal(r.count('confirmAndOffer'),0);assert.equal(r.f.lateWrites,0);
});
test('editing facts invalidates recipient choice and sharing permission',async()=>{
 const r=runtime();await r.prepare();assert.ok(r.render().routingRequestId);r.render().update({district:'Ilala'});
 const changed=r.render();assert.equal(changed.routingRequestId,null);assert.equal(changed.selectedHelper,null);assert.equal(changed.sharingConsent,false);await changed.send();assert.equal(r.count('confirmAndOffer'),0);
});
test('changing a selected file requires renewed permission before sending',async()=>{
 const r=runtime();await r.prepare();r.render().chooseFile({name:'synthetic.pdf',type:'application/pdf',size:10});await r.render().send();assert.equal(r.count('confirmAndOffer'),0);assert.equal(r.count('binary'),0);
});
test('an uncertain offer retries the same action and expected version without saving a new draft',async()=>{
 let first=true;const r=runtime({onCall:(name,_args,next)=>{if(name==='confirmAndOffer'&&first){first=false;throw new Error('private synthetic diagnostic');}return next();}});await r.prepare();await r.render().send();
 assert.equal(r.count('confirmAndOffer'),1);const saves=r.count('saveDraft');await r.render().send();assert.equal(r.count('saveDraft'),saves);assert.equal(r.count('confirmAndOffer'),2);
 const calls=r.f.calls.filter(c=>c.name==='confirmAndOffer');assert.deepEqual(calls[0].args,calls[1].args);assert.equal(r.render().step,'done');assert.doesNotMatch(r.render().error,/private synthetic/);
});
test('no-match support is an explicit action and does not also send a provider offer',async()=>{
 const r=runtime({choices:{enabled:true,outcome:'no_match',candidates:[]}});await r.prepare();await r.render().send();assert.equal(r.count('submitForSupport'),1);assert.equal(r.count('confirmAndOffer'),0);assert.equal(r.count('submit'),0);
 assert.equal(r.f.calls.find(c=>c.name==='submitForSupport').args.askForHuman,true);
});
test('disabled server matching never silently falls back to routine provider or staff dispatch',async()=>{
 const r=runtime({choices:{enabled:false,outcome:'disabled',candidates:[]}});await r.prepare();await r.render().send();assert.equal(r.count('confirmAndOffer'),0);assert.equal(r.count('submitForSupport'),0);assert.equal(r.count('submit'),0);
});

test('removing a saved attachment invalidates sharing and uses the latest owner draft version',async()=>{
 const r=runtime();await r.prepare();r.f.existing.attachments=[{_id:'synthetic-attachment',name:'voice.m4a'}];
 const before=r.render().draft.serverVersion;
 await r.render().removeRemoteAttachment('synthetic-attachment');
 const after=r.render();assert.equal(after.sharingConsent,false);assert.equal(after.draft.serverVersion,before+1);
 assert.equal(r.f.calls.find(c=>c.name==='removeDraftAttachment').args.expectedVersion,before);
 await after.send();assert.equal(r.count('confirmAndOffer'),0);
});
test('leaving while removing an attachment prevents late state changes or dispatch',async()=>{
 const wait=deferred(),r=runtime({onCall:(name,_args,next)=>name==='removeDraftAttachment'?wait.promise:next()});await r.prepare();
 const task=r.render().removeRemoteAttachment('synthetic-attachment');r.unmount();wait.resolve({status:'removed',version:5});await task;
 assert.equal(r.f.lateWrites,0);assert.equal(r.count('confirmAndOffer'),0);
});

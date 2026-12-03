import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
const load=async path=>{
  const result=await build({entryPoints:[path],bundle:true,write:false,platform:'node',format:'esm'});
  return import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'));
};
const {initialNativeContext,updateNativeDraft,reviewNativeDraft,nativeDraftReady,nativeReviewKey}=await load('mobile/src/intake/confirmedDraft.ts');
const {decodeDraft,transferGuestDraft,draftStorageKey}=await load('mobile/src/intake/draftStorage.ts');
function draft(){
  const value={clientRequestId:'mobile-synthetic',locale:'sw',intakeVersion:2,description:'',region:'',district:'',occurredOn:'',involvedParties:'',desiredHelp:'',safeContactMethod:'in_app',preferredLanguage:'sw',preferredLanguageOther:'',urgency:'standard',hasDocuments:false};
  return {...value,intakeContext:initialNativeContext(value)};
}
const ready=()=>updateNativeDraft(draft(),{description:'JARIBIO TU — mfano wa tatizo la ajira.',region:'Dar es Salaam',district:'Kinondoni'});

test('mobile review works without a legal category, remedy, dates, parties or evidence',()=>{
  const value=ready();assert.equal(nativeDraftReady(value),true);
  const reviewed=reviewNativeDraft(value);
  assert.equal(reviewed.issueCategory,undefined);assert.equal(reviewed.desiredHelp,'');
  assert.equal(reviewed.intakeContext.reviewedRevision,reviewed.intakeContext.revision);
  assert.equal(nativeReviewKey(reviewed),nativeReviewKey(value),'confirming the review must not immediately clear UI consent');
});
test('a directory search never overwrites the confirmed incident location or issue',()=>{
  const value=updateNativeDraft(ready(),{issueCategory:'employment'});
  const handed=updateNativeDraft(value,{region:'Arusha',district:'Arusha City',issueCategory:'land'},{area:'search',origin:'directory_hint'});
  assert.equal(handed.region,'Dar es Salaam');assert.equal(handed.district,'Kinondoni');assert.equal(handed.issueCategory,'employment');
  assert.equal(handed.intakeContext.facts.find(x=>x.field==='searchRegion').value,'Arusha');
  const unlocated=updateNativeDraft(draft(),{region:'Dar es Salaam',district:'Kinondoni'},{area:'search',origin:'directory_hint'});
  assert.equal(unlocated.region,'');assert.equal(unlocated.district,'');assert.equal(nativeDraftReady(unlocated),false);
});
test('typing preserves spaces, and a new region clears the old district',()=>{
  const value=updateNativeDraft(ready(),{description:'Sijalipwa mshahara '});
  assert.equal(value.description,'Sijalipwa mshahara ');
  assert.equal(value.intakeContext.facts.find(x=>x.field==='description').value,'Sijalipwa mshahara');
  const changed=updateNativeDraft(value,{region:'Arusha'});
  assert.equal(changed.district,'');assert.equal(nativeDraftReady(changed),false);
});
test('edits invalidate review but server acknowledgements and upload receipts preserve it',()=>{
  const file={uri:'file:///synthetic.pdf',name:'synthetic.pdf',mimeType:'application/pdf',size:100};
  const value=reviewNativeDraft(updateNativeDraft(ready(),{evidence:[file],hasDocuments:true}));
  const ack=updateNativeDraft(value,{serverVersion:3,evidence:[{...file,storageId:'blob',requestId:'owned',attachmentId:'attachment'}]});
  assert.equal(ack.intakeContext.reviewedRevision,ack.intakeContext.revision);assert.equal(nativeReviewKey(ack),nativeReviewKey(value));
  for(const patch of [{district:'Ilala'},{occurredOn:'2026-11-01'},{involvedParties:'Synthetic organisation'},{evidence:[]}]){
    const changed=updateNativeDraft(value,patch);assert.equal(changed.intakeContext.reviewedRevision,undefined);assert.notEqual(nativeReviewKey(changed),nativeReviewKey(value));
  }
});
test('outbound contact is editable, required when selected, and excluded from AI facts',()=>{
  const value=updateNativeDraft(ready(),{safeContactMethod:'phone'});assert.equal(nativeDraftReady(value),false);
  const provided=updateNativeDraft(value,{safeContactValue:'+255 700 000 000'});
  const reviewed=reviewNativeDraft(provided);assert.equal(nativeDraftReady(reviewed),true);
  assert.equal(JSON.stringify(reviewed.intakeContext).includes('700 000'),false);
  assert.equal(updateNativeDraft(reviewed,{safeContactValue:''}).intakeContext.reviewedRevision,undefined);
  assert.equal(updateNativeDraft(reviewed,{safeContactMethod:'none'}).safeContactValue,undefined);
});
test('legacy saved drafts upgrade only at review and snapshot tampering is rejected',()=>{
  const legacy={...ready()};delete legacy.intakeVersion;delete legacy.intakeContext;
  assert.equal(decodeDraft(JSON.stringify(legacy)).intakeVersion,undefined);
  const reviewed=reviewNativeDraft(legacy);assert.equal(reviewed.intakeVersion,2);assert.equal(reviewed.desiredHelp,'');
  assert.throws(()=>decodeDraft(JSON.stringify({...reviewed,district:'Ilala'})),/review district/);
  for(const patch of [{intakeVersion:3},{serverVersion:0},{safeContactValue:5}])assert.throws(()=>decodeDraft(JSON.stringify({...reviewed,...patch})));
});
test('guest transfer clears server bindings, upload receipts and previous review',async()=>{
  const guest=reviewNativeDraft(updateNativeDraft(ready(),{serverVersion:4,evidence:[{uri:'file:///synthetic.pdf',name:'synthetic.pdf',mimeType:'application/pdf',size:100,storageId:'old',requestId:'old-request',attachmentId:'old-attachment'}],hasDocuments:true}));
  const rows=new Map([[draftStorageKey(null),JSON.stringify(guest)]]);
  const result=await transferGuestDraft('alice','fresh-request',{read:async key=>rows.get(key)??null,write:async(key,value)=>rows.set(key,value),remove:async key=>rows.delete(key)});
  assert.equal(result.clientRequestId,'fresh-request');assert.equal(result.serverVersion,undefined);assert.equal(result.intakeContext.reviewedRevision,undefined);
  assert.equal(result.evidence[0].storageId,undefined);assert.equal(result.evidence[0].attachmentId,undefined);assert.equal(result.evidence[0].requestId,undefined);assert.equal(result.evidence[0].uri,'file:///synthetic.pdf');
});

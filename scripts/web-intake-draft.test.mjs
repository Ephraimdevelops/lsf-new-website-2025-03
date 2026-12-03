import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSync } from 'esbuild';
const load = path => import('data:text/javascript;base64,' + Buffer.from(buildSync({entryPoints:[path],bundle:true,write:false,platform:'node',format:'esm'}).outputFiles[0].text).toString('base64'));
const {decodeWebDraft,newWebDraft,webDraftKey,webDraftReady,reviewWebDraft,updateWebDraft}=await load('src/lib/webIntakeDraft.ts');
const {requestReachedStages,requestNextStep}=await load('mobile/src/requestProgress.ts');
test('web drafts cannot be restored under another account or guest identity',()=>{
 const draft=newWebDraft(new URLSearchParams('issue=employment&region=Dar+es+Salaam'));
 const raw=JSON.stringify({owner:'alice',draft});assert.equal(decodeWebDraft(raw,'alice').issue,'employment');
 for(const owner of ['bob',null])assert.throws(()=>decodeWebDraft(raw,owner));
 assert.notEqual(webDraftKey('guest'),webDraftKey(null));assert.notEqual(webDraftKey('a/b'),webDraftKey('a%2Fb'));
});
test('invalid saved fields do not enter the request form',()=>{
 const draft=newWebDraft(new URLSearchParams());
 for(const patch of [{story:5},{contact:'publish'},{urgency:'critical'},{id:''},{sourceServiceId:42},{story:'a'.repeat(5001)}])assert.throws(()=>decodeWebDraft(JSON.stringify({owner:null,draft:{...draft,...patch}}),null));
});
test('legacy review retains its meaningful story and desired-help requirements',()=>{
 const draft={...newWebDraft(new URLSearchParams(),'sw',false),region:'Dar es Salaam',district:'Ilala',story:'TEST ONLY — synthetic request.',desiredHelp:'Guidance'};
 assert.equal(webDraftReady(draft),true);
 assert.equal(webDraftReady({...draft,story:'a'}),false);assert.equal(webDraftReady({...draft,desiredHelp:'  '}),false);assert.equal(webDraftReady({...draft,district:''}),false);
});
test('simplified draft keeps office search hints separate and reviews without forcing a remedy',()=>{
 let draft=newWebDraft(new URLSearchParams('region=Dar+es+Salaam&district=Kinondoni'),'en');
 assert.equal(draft.region,'');assert.equal(draft.district,'');
 assert.equal(draft.context.facts.find(x=>x.field==='searchDistrict').confirmed,false);
 draft=updateWebDraft(draft,{story:'TEST ONLY — synthetic employment problem.',region:'Dar es Salaam',district:'Kinondoni'});
 assert.equal(webDraftReady(draft),true);assert.equal(draft.desiredHelp,'');
 const reviewed=reviewWebDraft(draft);
 assert.equal(reviewed.context.reviewedRevision,reviewed.context.revision);
 const restored=decodeWebDraft(JSON.stringify({owner:'alice',draft:reviewed}),'alice');
 assert.equal(restored.locale,'en');
 assert.equal(updateWebDraft(restored,{district:'Ilala'}).context.reviewedRevision,undefined);
});
test('unsafe or missing outbound destinations block simplified review without blocking in-app help',()=>{
 let draft=updateWebDraft(newWebDraft(new URLSearchParams()),{story:'TEST ONLY — synthetic employment problem.',region:'Dar es Salaam',district:'Kinondoni',contact:'phone'});
 assert.equal(webDraftReady(draft),false);
 draft=updateWebDraft(draft,{safeContactValue:'+255 700 000 000'});
 const reviewed=reviewWebDraft(draft);assert.equal(webDraftReady(reviewed),true);
 assert.equal(reviewed.context.facts.some(x=>x.field==='safeContactValue'),false);
 const changed=updateWebDraft(reviewed,{safeContactValue:''});
 assert.equal(changed.context.reviewedRevision,undefined);assert.equal(webDraftReady(changed),false);
 assert.equal(webDraftReady(updateWebDraft(changed,{contact:'in_app'})),true);
});
test('saved context and root fields cannot silently disagree',()=>{
 const draft=updateWebDraft(newWebDraft(new URLSearchParams()),{story:'TEST ONLY — synthetic employment problem.',region:'Dar es Salaam',district:'Kinondoni'});
 assert.throws(()=>decodeWebDraft(JSON.stringify({owner:null,draft:{...draft,district:'Ilala'}}),null),/review district/);
 for(const serverVersion of [-1,1.2,'5'])assert.throws(()=>decodeWebDraft(JSON.stringify({owner:null,draft:{...draft,serverVersion}}),null));
});
test('request progress shows optional clarification and actual outcomes without promising assignment',()=>{
 assert.deepEqual(requestReachedStages('submitted'),['submitted']);
 assert.deepEqual(requestReachedStages('waiting_for_information'),['submitted','under_review','waiting_for_information']);
 assert.deepEqual(requestReachedStages('converted_to_case'),['submitted','under_review','converted_to_case']);
 assert.deepEqual(requestReachedStages('withdrawn'),['submitted','withdrawn']);
 for(const status of ['closed','referred','information_only'])assert.equal(requestReachedStages(status).at(-1),status);
 assert.match(requestNextStep('waiting_for_information','en'),/reply/);assert.match(requestNextStep('waiting_for_information','sw'),/jibu/);
});

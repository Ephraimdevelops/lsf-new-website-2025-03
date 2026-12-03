import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import ts from 'typescript';
import {loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const rules=loadHandlerModule('shared/findHelp.ts'),webDraft=loadHandlerModule('src/lib/webIntakeDraft.ts'),facts=loadHandlerModule('shared/confirmedHelpContext.ts'),fetcher=loadHandlerModule('shared/publicDirectoryFetch.ts');
const service={name:'TEST ONLY Centre',organizationName:'TEST ONLY',region:'Dar es Salaam',district:'Kinondoni',ward:'Magomeni',issueCategories:['employment'],serviceTypes:['legal_information'],servicePointType:'legal_aid_provider',serviceCoverageRegions:['Mwanza']};
test('directory filters recognise ordinary bilingual topic labels and declared region coverage without requiring a topic',()=>{
 const filters={search:'',region:'',district:'',issue:''};assert.equal(rules.matchesDirectoryFilters(service,filters),true);
 assert.equal(rules.matchesDirectoryFilters(service,{...filters,search:'Sijalipwa mshahara',region:'Mwanza'}),true);
 assert.equal(rules.matchesDirectoryFilters(service,{...filters,search:'Magomeni'}),true);
 assert.equal(rules.matchesDirectoryFilters(service,{...filters,issue:'family'}),false);
 assert.equal(rules.matchesDirectoryFilters(service,{...filters,providerType:'government_office'}),false);
 assert.equal(rules.matchesDirectoryFilters(service,{...filters,serviceType:'appointment'}),false);
 assert.equal(rules.directoryTopicLabel('employment','sw'),'Kazi na malipo');
 assert.equal(rules.directoryIntakeLabel(undefined,'en'),'Contact to confirm intake');assert.match(rules.directoryIntakeLabel('closed','en'),/not accepting new requests/);
});
test('directory continuation preserves only search hints, never confirms the incident area or picks a provider',()=>{
 const params=rules.directoryRequestParams({region:'Dar es Salaam',district:'Kinondoni',issue:'employment'}),draft=webDraft.newWebDraft(params,'sw'),submission=facts.helpContextSubmission(draft.context);
 assert.equal(submission.region,undefined);assert.equal(submission.district,undefined);assert.equal(draft.sourceServiceId,undefined);
 assert.equal(draft.context.facts.find(f=>f.field==='searchDistrict').confirmed,false);assert.equal(params.has('consent'),false);
});
test('public recovery sends only a guest query with cancellation and no credentials; empty results remain valid',async()=>{
 const original=globalThis.fetch,calls=[],controller=new AbortController();globalThis.fetch=async(url,init)=>{calls.push({url,init});return new Response(JSON.stringify({status:'success',value:[]}),{status:200});};
 try{assert.deepEqual(await fetcher.fetchPublicDirectory('https://synthetic.convex.cloud','justiceServices:listPublicServices',{},controller.signal),[]);const {url,init}=calls[0];assert.equal(url,'https://synthetic.convex.cloud/api/query');assert.equal(init.credentials,'omit');assert.equal(init.redirect,'error');assert.equal(init.cache,'no-store');assert.equal(init.signal,controller.signal);assert.equal(init.headers.Authorization,undefined);assert.equal(JSON.parse(init.body).format,'json');}finally{globalThis.fetch=original;}
});
test('recovery rejects private queries, private paralegal requests and unsafe destinations before any network call',async()=>{
 const original=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;throw Error('Must not fetch');};const signal=new AbortController().signal;
 try{for(const [url,name,args]of [['https://synthetic.convex.cloud','caseManagement:getCase',{}],['https://synthetic.convex.cloud','paralegals:listApprovedParalegals',{includePrivate:true}],['https://user:password@synthetic.convex.cloud','justiceServices:listPublicServices',{}],['http://external.test.invalid','justiceServices:listPublicServices',{}]])await assert.rejects(fetcher.fetchPublicDirectory(url,name,args,signal));assert.equal(calls,0);}finally{globalThis.fetch=original;}
});
test('public recovery failures are not converted into an empty directory or exposed backend diagnostics',async()=>{
 const original=globalThis.fetch;try{for(const [status,body]of [[500,{errorMessage:'PRIVATE DIAGNOSTIC'}],[200,{status:'error',errorMessage:'PRIVATE DIAGNOSTIC'}],[200,{status:'success',value:{}}]]){globalThis.fetch=async()=>new Response(JSON.stringify(body),{status});await assert.rejects(fetcher.fetchPublicDirectory('https://synthetic.convex.cloud','justiceServices:listPublicServices',{},new AbortController().signal),error=>!error.message.includes('DIAGNOSTIC'));}}finally{globalThis.fetch=original;}
});
test('paralegal distance/radius uses public meeting offices, never a person-location distance or online presence',()=>{
 const geometry=loadHandlerModule('convex/lib/geography.ts'),calls=[],records=[{_id:'near-person',fullName:'TEST ONLY',region:'Dar es Salaam',district:'Kinondoni',specializations:[],distanceSource:'current_location',distanceKm:0.1,meetingPoint:null},{_id:'office',fullName:'TEST ONLY office',region:'Dar es Salaam',district:'Kinondoni',specializations:[],distanceSource:'current_location',distanceKm:999,meetingPoint:{id:'office',name:'TEST OFFICE',latitude:-6.8,longitude:39.25}}];
 let raw=fs.readFileSync('src/components/location/ParalegalDirectory.tsx','utf8');raw=raw.replace('  return <section','  return {people};\n  return <section');const module={exports:{}},compiled=ts.transpileModule(raw,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const require=name=>name.endsWith('/usePublicDirectoryQuery')?{usePublicDirectoryQuery:(_query,args)=>{calls.push(args);return{data:records};}}:name.endsWith('/_generated/api')?{api:{paralegals:{listApprovedParalegals:'public'}}}:name.endsWith('/geography')?geometry:name.endsWith('/LanguageProvider')?{useLanguage:()=>({locale:'sw'})}:{};
 vm.runInNewContext(`(function(require,module,exports){${compiled}\n})`,{})(require,module,module.exports);
 const result=module.exports.default({region:'',district:'',issue:'',origin:{latitude:-6.8,longitude:39.25},radiusKm:5});assert.equal(result.people.length,1);assert.equal(result.people[0]._id,'office');assert.equal(result.people[0].officeDistance,0);assert.equal(calls[0].origin,undefined);assert.equal(calls[0].radiusKm,undefined);
});

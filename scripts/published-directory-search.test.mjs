import test from 'node:test';
import assert from 'node:assert/strict';
import {harness,loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const {searchPublishedDirectory}=loadHandlerModule('convex/paralegals.ts');
test('public contact search uses a fixed publisher request, removes suspended contacts and bounds each page',async()=>{
 const oldFetch=globalThis.fetch,oldEnabled=process.env.LSF_PUBLIC_PARALEGAL_DIRECTORY_ENABLED,calls=[];
 process.env.LSF_PUBLIC_PARALEGAL_DIRECTORY_ENABLED='true';
 const rows=Array.from({length:35},(_,i)=>({_id:'source-'+i,fullName:'TEST ONLY '+i,region:'Dar es Salaam',district:'Kinondoni',phone:'0712'+String(100000+i)}));
 globalThis.fetch=async(url,init)=>{calls.push({url,init});return new Response(JSON.stringify({status:'success',value:rows}),{status:200});};
 try{
  const result=await searchPublishedDirectory._handler({runQuery:async()=>['published-paralegal:source-0']},{region:'Dar es Salaam',district:'Kinondoni'});
  assert.equal(result.contacts.length,30);assert.equal(result.nextOffset,30);assert.equal(result.total,34);assert.equal(result.contacts.some(x=>x.sourceId==='source-0'),false);assert.ok(result.contacts.every(x=>x.availability==='unconfirmed'&&!x.platformVerified));
  assert.deepEqual(JSON.parse(calls[0].init.body).args,[{}]);assert.equal(calls[0].init.credentials,'omit');assert.equal(calls[0].init.redirect,'error');assert.equal(calls[0].init.headers.Authorization,undefined);
  const next=await searchPublishedDirectory._handler({runQuery:async()=>['published-paralegal:source-0']},{region:'Dar es Salaam',offset:30});assert.equal(next.contacts.length,4);assert.equal(next.nextOffset,null);
 }finally{globalThis.fetch=oldFetch;if(oldEnabled===undefined)delete process.env.LSF_PUBLIC_PARALEGAL_DIRECTORY_ENABLED;else process.env.LSF_PUBLIC_PARALEGAL_DIRECTORY_ENABLED=oldEnabled;}
});
test('invalid area, search and offset are rejected before an outbound call',async()=>{const old=globalThis.fetch;let calls=0;globalThis.fetch=async()=>{calls++;throw Error('No network expected');};try{for(const args of [{region:''},{region:'Dar',offset:-1},{region:'Dar',offset:0.5},{region:'Dar',search:'x'.repeat(101)}])await assert.rejects(searchPublishedDirectory._handler({},args));assert.equal(calls,0);}finally{globalThis.fetch=old;}});

test('public profiles resolve current publisher data and cannot expose private fields or suspended contacts',async()=>{
 const {getPublishedProfile}=loadHandlerModule('convex/paralegals.ts');
 const oldFetch=globalThis.fetch,oldEnabled=process.env.LSF_PUBLIC_PARALEGAL_DIRECTORY_ENABLED,calls=[];
 process.env.LSF_PUBLIC_PARALEGAL_DIRECTORY_ENABLED='true';
 globalThis.fetch=async(url,init)=>{calls.push({url,init});return new Response(JSON.stringify({status:'success',value:[{_id:'profile-test',fullName:'TEST ONLY — public contact',phone:'0712345678',region:'Dar es Salaam',district:'Kinondoni',email:'PRIVATE NOT PUBLIC',certificateStorageId:'PRIVATE FILE'}]}));};
 try{
  const result=await getPublishedProfile._handler({runQuery:async()=>[]},{sourceId:'profile-test'});
  assert.equal(result.available,true);assert.equal(result.profile.fullName,'TEST ONLY — public contact');assert.equal(result.profile.platformVerified,false);assert.equal(result.profile.availability,'unconfirmed');assert.doesNotMatch(JSON.stringify(result),/PRIVATE/);
  assert.deepEqual(JSON.parse(calls[0].init.body).args,[{}]);assert.equal(calls[0].init.credentials,'omit');assert.equal(calls[0].init.headers.Authorization,undefined);
  for(const exclusion of ['published-paralegal:profile-test','phone:255712345678']){
   const suspended=await getPublishedProfile._handler({runQuery:async()=>[exclusion]},{sourceId:'profile-test'});assert.equal(suspended.profile,null);
  }
  assert.equal((await getPublishedProfile._handler({runQuery:async()=>[]},{sourceId:'missing'})).profile,null);
  const saturated=await getPublishedProfile._handler({runQuery:async()=>Array.from({length:1000},(_,i)=>'reference-'+i)},{sourceId:'profile-test'});assert.equal(saturated.available,false);assert.equal(saturated.profile,null);
 }finally{globalThis.fetch=oldFetch;if(oldEnabled===undefined)delete process.env.LSF_PUBLIC_PARALEGAL_DIRECTORY_ENABLED;else process.env.LSF_PUBLIC_PARALEGAL_DIRECTORY_ENABLED=oldEnabled;}
});
test('public profiles reject an invalid source ID before publisher access and distinguish an outage from removal',async()=>{
 const {getPublishedProfile}=loadHandlerModule('convex/paralegals.ts');const old=globalThis.fetch;let calls=0;
 globalThis.fetch=async()=>{calls++;throw Error('Synthetic outage');};
 try{for(const sourceId of ['', '../private', 'x'.repeat(101)])await assert.rejects(getPublishedProfile._handler({}, {sourceId}));assert.equal(calls,0);const result=await getPublishedProfile._handler({}, {sourceId:'profile-test'});assert.equal(result.available,false);assert.equal(result.profile,null);}finally{globalThis.fetch=old;}
});

test('registered beneficiary profiles are scoped to one current approved public record without application evidence',async()=>{
 const {getPublicProfile}=loadHandlerModule('convex/paralegals.ts'),h=harness();
 const id=await h.db.insert('paralegal_applications',{status:'approved',isVerified:true,reviewedBy:'reviewer',fullName:'TEST ONLY — app profile',phone:'0712345678',region:'Dar es Salaam',district:'Kinondoni',email:'PRIVATE EMAIL',idDocumentStorageId:'PRIVATE ID',certificateStorageId:'PRIVATE CERTIFICATE',onboardingCompleted:true,ethicsAcceptedAt:1,codeOfConductAcceptedAt:1,safeguardingTrainingCompletedAt:1});
 const publicProfile=await h.invoke(getPublicProfile,{id});assert.equal(publicProfile.fullName,'TEST ONLY — app profile');assert.equal(publicProfile.isVerified,true);assert.doesNotMatch(JSON.stringify(publicProfile),/PRIVATE|reviewedBy|StorageId|email/);
 assert.equal(await h.invoke(getPublicProfile,{}),null);
 await h.db.patch(id,{isVerified:false});assert.equal(await h.invoke(getPublicProfile,{id}),null);
 await h.db.patch(id,{isVerified:true,syntheticDevelopmentFixture:true});assert.equal(await h.invoke(getPublicProfile,{id}),null);
 await h.db.patch(id,{syntheticDevelopmentFixture:false});const exclusion=await h.db.insert('ai_reference_reviews',{suspended:true,referenceId:'paralegal:'+id});assert.equal(await h.invoke(getPublicProfile,{id}),null);
 await h.db.patch(exclusion,{suspended:false});assert.ok(await h.invoke(getPublicProfile,{id}));
 await h.db.patch(exclusion,{suspended:true,referenceId:'different',phoneKey:'phone:255712345678'});assert.equal(await h.invoke(getPublicProfile,{id}),null);
});

test('a beneficiary profile links only a current public office and never exposes a safe-house address',async()=>{
 const {getPublicProfile}=loadHandlerModule('convex/paralegals.ts'),h=harness();
 const officeId=await h.db.insert('justice_services',{name:'TEST ONLY — office',active:true,visibility:'restricted',verificationStatus:'verified',servicePointType:'safe_house',nextReviewAt:Date.now()+86400000,physicalLocation:'CONFIDENTIAL LOCATION',latitude:-6,longitude:39});
 const id=await h.db.insert('paralegal_applications',{status:'approved',isVerified:true,reviewedBy:'reviewer',fullName:'TEST ONLY',phone:'0712345678',region:'Dar es Salaam',district:'Kinondoni',idDocumentStorageId:'PRIVATE ID',certificateStorageId:'PRIVATE CERTIFICATE',onboardingCompleted:true,ethicsAcceptedAt:1,codeOfConductAcceptedAt:1,safeguardingTrainingCompletedAt:1,publicMeetingServiceId:officeId});
 let profile=await h.invoke(getPublicProfile,{id});assert.equal(profile.meetingPoint,null);assert.doesNotMatch(JSON.stringify(profile),/CONFIDENTIAL LOCATION|latitude|longitude/);
 await h.db.patch(officeId,{visibility:'public'});assert.equal((await h.invoke(getPublicProfile,{id})).meetingPoint,null);
 await h.db.patch(officeId,{servicePointType:'legal_aid_provider'});profile=await h.invoke(getPublicProfile,{id});assert.deepEqual(profile.meetingPoint,{id:officeId,name:'TEST ONLY — office'});
 await h.db.patch(officeId,{nextReviewAt:Date.now()-1});assert.equal((await h.invoke(getPublicProfile,{id})).meetingPoint,null);
});

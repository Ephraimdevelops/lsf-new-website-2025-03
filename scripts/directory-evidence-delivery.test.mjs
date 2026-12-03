import test from 'node:test';
import assert from 'node:assert/strict';
import {harness,loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const {answerEvidenceDelivery}=loadHandlerModule('convex/lib/answerEvidenceDelivery.ts');
const {publicReferenceRevision}=loadHandlerModule('convex/lib/publicReferenceRevision.ts');
const chat=loadHandlerModule('convex/sara_chat.ts'),social=loadHandlerModule('convex/socialMessaging.ts');
const now=()=>Date.now(),future=()=>Date.now()+3600000;
async function service(h,fields={}){return h.db.insert('justice_services',{name:'TEST ONLY office',active:true,visibility:'public',verificationStatus:'verified',servicePointType:'legal_aid_provider',nextReviewAt:future(),phone:'+255717000001',region:'Dar es Salaam',district:'Kinondoni',currentIntakeState:'closed',...fields});}
async function person(h,fields={}){return h.db.insert('paralegal_applications',{fullName:'TEST ONLY helper',email:'test-only@example.invalid',phone:'+255717000001',region:'Dar es Salaam',district:'Kinondoni',status:'approved',isVerified:true,reviewedBy:'reviewer',idDocumentStorageId:'test-only-id',certificateStorageId:'test-only-cert',onboardingCompleted:true,ethicsAcceptedAt:1,codeOfConductAcceptedAt:1,safeguardingTrainingCompletedAt:1,...fields});}
async function reference(h,type,id,fields={}){const row=await h.db.get(id);return{id:type+':'+id,kind:type==='research'?'published':'directory',title:'TEST ONLY',phone:type==='research'?row.publicReference?.phone:row.phone,revision:await publicReferenceRevision(type,row.publicReference??row),...fields};}
const check=(h,references,scope='app:test')=>answerEvidenceDelivery(h,{references,scope});
test('public closed-intake offices remain valid contacts, while private, safe-house, expired, inactive and synthetic records are withheld',async()=>{
 const h=harness(),id=await service(h);assert.equal((await check(h,[await reference(h,'service',id)])).blocked,false);
 for(const fields of [{visibility:'confidential'},{servicePointType:'safe_house'},{nextReviewAt:now()-1},{active:false},{verificationStatus:'draft'},{syntheticDevelopmentFixture:true}]){const id=await service(h,fields);assert.equal((await check(h,[await reference(h,'service',id)])).blocked,true);}
});
test('a material public service change invalidates generated contact, location, scope and intake details, even if the record remains approved',async()=>{
 for(const changes of [{phone:'+255717000002'},{physicalLocation:'TEST ONLY new office'},{district:'Ilala'},{currentIntakeState:'open'},{serviceTypes:['changed']}]){const h=harness(),id=await service(h),ref=await reference(h,'service',id);await h.db.patch(id,changes);assert.equal((await check(h,[ref])).blocked,true,JSON.stringify(changes));}
});
test('fingerprints ignore private administration fields and normalise projection defaults',async()=>{
 const row={fullName:'TEST ONLY',phone:'+255717000001'};
 assert.equal(await publicReferenceRevision('paralegal',row),await publicReferenceRevision('paralegal',{...row,languages:[],specializations:[],availabilityStatus:'unknown',idDocumentStorageId:'PRIVATE',reviewNotes:'PRIVATE'}));
 assert.match(await publicReferenceRevision('paralegal',row),/^[a-f0-9]{64}$/);
});
test('public paralegal readiness and changed names/areas are rechecked, without treating a contact as an accepted assignment',async()=>{
 const h=harness(),id=await person(h),ref=await reference(h,'paralegal',id);assert.equal((await check(h,[ref])).blocked,false);
 await h.db.patch(id,{district:'Ilala'});assert.equal((await check(h,[ref])).blocked,true);
 for(const fields of [{isVerified:false},{onboardingCompleted:false},{status:'rejected'},{certificateStorageId:undefined},{syntheticDevelopmentFixture:true}]){const id=await person(h,fields);assert.equal((await check(h,[await reference(h,'paralegal',id)])).blocked,true);}
});
test('published research needs a current public review and a matching reviewed public snapshot',async()=>{
 const h=harness(),id=await h.db.insert('directory_research',{archived:false,publicReference:{scope:'published_contact',titleEn:'TEST ONLY',titleSw:'TEST ONLY',phone:'+255717000001',reviewDueAt:future(),reviewedAt:now()}}),ref=await reference(h,'research',id);
 assert.equal((await check(h,[ref])).blocked,false);await h.db.patch(id,{publicReference:{...(await h.db.get(id)).publicReference,bodyEn:'Changed'}});assert.equal((await check(h,[ref])).blocked,true);
 await h.db.patch(id,{archived:true});assert.equal((await check(h,[await reference(h,'research',id)])).blocked,true);
 await h.db.patch(id,{archived:false,publicReference:undefined});assert.equal((await check(h,[ref])).blocked,true);
});
test('same-chat wrong-number reports prevent repeating that phone under a different listing; other chats are isolated',async()=>{
 const h=harness(),old=await service(h),alternative=await service(h),ref=await reference(h,'service',alternative);
 await h.db.insert('ai_reference_exposures',{scope:'app:test',referenceId:'service:'+old,phone:'0717000001'});
 await h.db.insert('ai_information_reports',{scope:'app:test',referenceId:'service:'+old,relatedIds:[]});
 assert.equal((await check(h,[ref])).blocked,true);assert.equal((await check(h,[ref],'app:other')).blocked,false);
});
test('global phone suspensions prevent an alternative alias from repeating a disputed number',async()=>{
 const h=harness(),id=await service(h);await h.db.insert('ai_reference_reviews',{referenceId:'another:record',phoneKey:'phone:255717000001',suspended:true});assert.equal((await check(h,[await reference(h,'service',id)])).blocked,true);
});
test('a library report is institutional evidence only while independently published, indexed, approved and current',async()=>{
 const h=harness(),id=await h.db.insert('documents',{sourceType:'lsf_knowledge',publicationStatus:'published',indexingStatus:'ready',approvalStatus:'approved',reviewDueAt:future()}),ref={id:'lsf-report:'+id,kind:'published',title:'TEST ONLY report'};
 assert.equal((await check(h,[ref])).blocked,false);await h.db.patch(id,{publicationStatus:'draft'});assert.equal((await check(h,[ref])).blocked,true);
});
test('known publisher references remain contact-only, respect suspensions, and unknown directory IDs cannot validate',async()=>{
 const h=harness(),ref={id:'publisher:lhrc',kind:'published',title:'TEST ONLY'};assert.equal((await check(h,[ref])).blocked,false);await h.db.insert('ai_reference_reviews',{referenceId:ref.id,suspended:true});assert.equal((await check(h,[ref])).blocked,true);assert.equal((await check(h,[{id:'unknown:office',kind:'directory',title:'TEST ONLY'}])).blocked,true);
});
test('ordinary uncited replies perform no directory reads',async()=>{
 assert.equal((await answerEvidenceDelivery({db:{query(){throw Error('Unexpected lookup');}}},{references:[],scope:'app:test'})).blocked,false);
});
test('the app publication transaction removes outdated directory prose and cards and does not record the contact as newly shown',async()=>{
 const h=harness(),id=await service(h),ref=await reference(h,'service',id),message=await h.db.insert('sara_chats',{userId:'alice',role:'assistant',content:'',timestamp:1});await h.db.patch(id,{active:false});
 const result=await h.invoke(chat.updateMessage,{messageId:message,isDone:true,locale:'en',content:'OLD PHONE +255717000001\n::SERVICE_CARD:{"name":"OLD"}::',references:[ref]});assert.equal(result.evidenceRejected,true);assert.match(result.content,/recheck those contact/);assert.doesNotMatch(result.content,/OLD PHONE|SERVICE_CARD|255717000001/);assert.equal((await h.db.query('ai_reference_exposures').collect()).some(row=>row.referenceId===ref.id),false);
});
for(const channel of ['whatsapp','messenger','instagram'])test(`${channel}: changed directory details replace the queued send without a human takeover or a duplicate send`,async()=>{
 const h=harness(),id=await service(h),ref=await reference(h,'service',id),conversation=await h.db.insert('social_conversations',{channel,account:'test-account',sender:'test-person',humanMode:false,consent:true,replyLocale:'sw',updatedAt:now()}),message=await h.db.insert('social_messages',{channel,account:'test-account',sender:'test-person',eventId:'test-event',text:'Msaada',sentAt:now(),status:'drafting',replyLocale:'sw'});
 await h.invoke(social.finishDraft,{id:message,text:'TEST ONLY old office details',kind:'directory',references:[ref]});assert.equal((await h.db.get(message)).approvedText,'TEST ONLY old office details');await h.db.patch(id,{physicalLocation:'New TEST ONLY location'});
 const payload=await h.invoke(social.claimSend,{id:message});assert.match(payload.approvedText,/Nahitaji kuhakiki/);assert.doesNotMatch(payload.approvedText,/old office details|New TEST/);assert.deepEqual(payload.aiReferences,[]);assert.equal(payload.escalationReason,undefined);assert.equal((await h.db.get(conversation)).humanMode,false);assert.equal(await h.invoke(social.claimSend,{id:message}),null);
});

test('actual public service/paralegal query projections produce the same revisions as their current stored records',async()=>{
 const h=harness(),id=await service(h),p=await person(h);
 const services=loadHandlerModule('convex/justiceServices.ts'),people=loadHandlerModule('convex/paralegals.ts');
 const office=await h.invoke(services.getPublicService,{id}),profiles=await h.invoke(people.listApprovedParalegals,{}),profile=profiles.find(row=>row._id===p);
 assert.ok(profile);assert.equal(profile.idDocumentStorageId,undefined);
 const refs=[{id:'service:'+id,kind:'directory',phone:office.phone,revision:await publicReferenceRevision('service',office)},{id:'paralegal:'+p,kind:'directory',phone:profile.phone,revision:await publicReferenceRevision('paralegal',profile)}];
 assert.equal((await check(h,refs)).blocked,false);
});
test('the actual published research projection preserves a verifiable public snapshot without reviewer identity',async()=>{
 const h=harness(),id=await h.db.insert('directory_research',{archived:false,title:'TEST ONLY',publicReference:{scope:'published_contact',titleEn:'TEST ONLY office',titleSw:'TEST ONLY ofisi',bodyEn:'TEST ONLY contact',bodySw:'TEST ONLY mawasiliano',sourceUrls:['https://example.invalid'],phone:'+255717000001',reviewDueAt:future(),reviewedAt:now(),reviewedBy:'PRIVATE REVIEWER',note:'PRIVATE NOTE'}}),research=loadHandlerModule('convex/directoryResearch.ts');
 const rows=await h.invoke(research.searchPublicReferences,{search:'TEST ONLY'}),row=rows.find(ref=>ref.id==='research:'+id);assert.ok(row);assert.equal(row.reviewedBy,undefined);
 const ref={id:row.id,kind:'published',phone:row.phone,revision:await publicReferenceRevision('research',row)};assert.equal((await check(h,[ref])).blocked,false);
});

test('an uncited meeting office used in the answer context is rechecked separately from shown citations',async()=>{
 const h=harness(),id=await service(h),p=await person(h),officeRef=await reference(h,'service',id),personRef=await reference(h,'paralegal',p),c=await h.db.insert('social_conversations',{channel:'messenger',account:'office',sender:'person',humanMode:false,consent:true,replyLocale:'en',updatedAt:now()}),message=await h.db.insert('social_messages',{channel:'messenger',account:'office',sender:'person',eventId:'test',text:'Find a helper',sentAt:now(),status:'drafting',replyLocale:'en'});
 await h.invoke(social.finishDraft,{id:message,text:'TEST ONLY helper and meeting office',kind:'directory',references:[personRef],evidenceReferences:[personRef,officeRef]});
 assert.equal((await h.db.get(message)).aiReferences.length,1);await h.db.patch(id,{visibility:'confidential'});
 const payload=await h.invoke(social.claimSend,{id:message});assert.match(payload.approvedText,/recheck those contact/);assert.deepEqual(payload.aiEvidenceReferences,[]);assert.equal((await h.db.get(c)).humanMode,false);
});

import test from 'node:test';import assert from 'node:assert/strict';
import {loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const {IntakeClarificationSession}=loadHandlerModule('shared/intakeClarificationSession.ts'),facts=loadHandlerModule('shared/confirmedHelpContext.ts'),policy=loadHandlerModule('shared/intakeClarification.ts'),web=loadHandlerModule('src/lib/webIntakeDraft.ts');
const context=()=>facts.updateHelpFacts(facts.emptyHelpContext(),{description:'bosi hajalipa mshahara miezi miwili',safeContactMethod:'phone',selectedServiceId:'PRIVATE SERVICE ID'});
const result=args=>policy.clarificationResult(policy.clarificationPayload(args.context,args.locale),{summary:'Hujalipwa mshahara.',issueCategory:'employment',needsSituationDetail:false});
const defer=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return{promise,resolve,reject};};
function session(execute=async args=>result(args)){const calls=[],views=[],instance=new IntakeClarificationSession(async args=>{calls.push(args);return execute(args);},view=>views.push(view),"inquiry-test");return{instance,calls,views,get view(){return views.at(-1);}};}
test('clarification waits for permission, locks duplicate taps and does not mutate the original facts',async()=>{
 const pending=defer(),s=session(()=>pending.promise),input=context(),before=JSON.stringify(input);s.instance.update(input,'sw');await s.instance.run();assert.equal(s.calls.length,0);s.instance.permission(true);const a=s.instance.run(),b=s.instance.run();assert.equal(s.calls.length,1);assert.equal(s.view.busy,true);pending.resolve(result(s.calls[0]));await Promise.all([a,b]);assert.equal(s.view.result.issueCategory,'employment');assert.equal(JSON.stringify(input),before);assert.equal(JSON.stringify(s.calls[0]).includes('PRIVATE SERVICE ID'),false);assert.equal(JSON.stringify(s.calls[0]).includes('safeContactMethod'),false);
});
test('edits and language changes reset permission and reject late responses; leaving discards the private cache',async()=>{
 const pending=defer(),s=session(()=>pending.promise),input=context();s.instance.update(input,'sw');s.instance.permission(true);const work=s.instance.run();s.instance.update(facts.updateHelpFacts(input,{description:'tatizo lingine kabisa la familia'}),'en');assert.equal(s.view.permission,false);pending.resolve(result(s.calls[0]));await work;assert.equal(s.view.result,null);assert.equal(s.view.busy,false);
 const later=defer(),t=session(()=>later.promise);t.instance.update(input,'sw');t.instance.permission(true);const task=t.instance.run(),count=t.views.length;t.instance.dispose();later.resolve(result(t.calls[0]));await task;assert.equal(t.views.length,count);assert.equal(t.instance.takeIssue(),null);
});
test('unchanged semantic input reuses one result without another paid call, even after a private-contact-only revision',async()=>{
 const s=session(),input=context();s.instance.update(input,'sw');s.instance.permission(true);await s.instance.run();s.instance.permission(true);await s.instance.run();assert.equal(s.calls.length,1);
 s.instance.update({...input,revision:input.revision+1},'sw');assert.equal(s.view.result.revision,input.revision+1);assert.equal(s.view.permission,false);await s.instance.run();assert.equal(s.calls.length,1);
});
test('three changed-input attempts bound a screen session; manual fallback and failures never require changing or submitting the story',async()=>{
 const s=session(async()=>{throw Error('Provider unavailable');});let input=context();for(let i=0;i<4;i++){input=facts.updateHelpFacts(input,{description:'swali la mshahara ambalo limebadilika '+i});s.instance.update(input,'sw');s.instance.permission(true);await s.instance.run();}assert.equal(s.calls.length,3);assert.equal(s.view.rounds,3);
 const m=session(async args=>policy.clarificationResult(policy.clarificationPayload(args.context,args.locale)));m.instance.update(input,'sw');m.instance.permission(true);await m.instance.run();assert.equal(m.view.result.status,'manual');assert.equal(m.instance.takeIssue(),null);
});
test('accepted issue keeps AI provenance, invalidates review, preserves the original words and cannot overwrite a confirmed category',async()=>{
 let draft=web.newWebDraft(new URLSearchParams(),'sw');draft=web.updateWebDraft(draft,{story:'  bosi hajalipa mshahara miezi miwili  ',region:'Dar es Salaam',district:'Kinondoni',contact:'in_app'});draft=web.reviewWebDraft(draft); // Review explicitly confirms an unknown category.
 const s=session();s.instance.update(draft.context,'sw');s.instance.permission(true);await s.instance.run();const issue=s.instance.takeIssue();assert.equal(issue,'employment');assert.equal(s.instance.takeIssue(),null);
 const accepted=web.acceptWebIssueSuggestion(draft,issue);assert.equal(accepted.story,draft.story);assert.equal(accepted.context.reviewedRevision,undefined);assert.equal(accepted.context.facts.find(f=>f.field==='issueCategory').origin,'ai_suggestion');assert.equal(accepted.context.facts.find(f=>f.field==='issueCategory').confirmed,true);
 const protectedDraft=web.updateWebDraft(draft,{issue:'family'});assert.equal(web.acceptWebIssueSuggestion(protectedDraft,'employment').issue,'family');
});
test('empty and invalid context cannot crash the manual form or trigger a provider call',async()=>{
 const s=session();assert.doesNotThrow(()=>s.instance.update({},'sw'));s.instance.permission(true);await s.instance.run();assert.equal(s.calls.length,0);s.instance.update(facts.emptyHelpContext(),'sw');assert.equal(s.view.ready,false);
});

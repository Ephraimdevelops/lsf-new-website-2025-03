import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import ts from 'typescript';
import {loadHandlerModule,harness} from './test-support/convex-handler-harness.mjs';
const policy=loadHandlerModule('shared/intakeClarification.ts'),facts=loadHandlerModule('shared/confirmedHelpContext.ts'),gate=loadHandlerModule('convex/intakeClarification.ts'),pricing=loadHandlerModule('convex/lib/aiPricing.ts');
const context=facts.updateHelpFacts(facts.emptyHelpContext(),{description:'bosi hajanilipa mshahara wangu miezi miwili',searchRegion:'Dar es Salaam',safeContactMethod:'phone',selectedServiceId:'secret-service-reference'});
const interpretation={summary:'Hujalipwa mshahara kwa miezi miwili.',issueCategory:'employment',needsSituationDetail:false};
test('clarification projects only inquiry facts and does not confuse search area with confirmed incident location',()=>{
 const payload=policy.clarificationPayload({...context,safeContactValue:'PRIVATE PHONE DO NOT SEND'},'sw'),serialized=JSON.stringify(payload);
 for(const secret of ['PRIVATE PHONE DO NOT SEND','secret-service-reference','searchRegion','safeContactMethod'])assert.equal(serialized.includes(secret),false);
 assert.equal(policy.nextIntakeQuestion(payload).field,'incidentRegion');assert.equal(policy.clarificationResult(payload,interpretation).revision,context.revision);
 const located=facts.updateHelpFacts(context,{incidentRegion:'Dar es Salaam',incidentDistrict:'Kinondoni',issueCategory:'family'}),result=policy.clarificationResult(policy.clarificationPayload(located,'sw'),interpretation);
 assert.equal(result.question,null);assert.equal(result.issueCategory,null);assert.equal(facts.helpContextSubmission(located).issueCategory,'family');
});
test('interpretations cannot set contact, geography, urgency, consent or arbitrary fields; invalid schema and link output fail closed',()=>{
 for(const output of [{...interpretation,confirmed:true},{...interpretation,incidentDistrict:'Kinondoni'},{...interpretation,summary:'See https://unverified.invalid'},{...interpretation,summary:'x'.repeat(601)},{...interpretation,issueCategory:'criminal-law'},[],null])assert.throws(()=>policy.parseIntakeInterpretation(output));
 assert.equal(policy.parseIntakeInterpretation(interpretation).summary,interpretation.summary);
 const question=policy.clarificationResult(policy.clarificationPayload(context,'en'),{...interpretation,needsSituationDetail:true}).question;assert.equal(question.field,'description');assert.match(question.text,/what happened/);
});
function runtime({identity=true,enabled=true,key=true,budget=true,authorized=true,status='completed',output=JSON.stringify(interpretation),failure=false,model='gpt-6-luna'}={}){
 const calls=[];
 class OpenAI {constructor(options){calls.push({kind:'client',options});this.responses={create:async args=>{calls.push({kind:'provider',args});if(failure)throw Error('PRIVATE PROVIDER DIAGNOSTIC');return{status,output_text:output,usage:{input_tokens:30,output_tokens:40}};}};}}
 const v=new Proxy({}, {get:()=>()=>({})}),require=name=>name==='openai'?{__esModule:true,default:OpenAI}:name==='convex/values'?{v,ConvexError:class extends Error{}}:name==='./_generated/server'?{action:x=>({_handler:x.handler})}:name==='./_generated/api'?{internal:{intakeClarification:{authorize:'authorize'}}}:name==='../shared/intakeClarification'?policy:name==='./lib/meteredAi'?{meteredAi:async(_ctx,meter,operation)=>{calls.push({kind:'budget',meter});if(!budget)throw Error('Budget refused');return operation();}}:{};
 const code=ts.transpileModule(fs.readFileSync('convex/intakeClarificationActions.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,module={exports:{}};
 vm.runInNewContext(`(function(require,module,exports){${code}\n})`,{process:{env:{HAKI_INTAKE_CLARIFICATION_ENABLED:enabled?'true':'false',OPENAI_API_KEY:key?'synthetic-not-a-credential':'',HAKI_INTAKE_CLARIFICATION_MODEL:model}}})(require,module,module.exports);
 const ctx={auth:{getUserIdentity:async()=>identity?{subject:'synthetic-owner'}:null},runMutation:async(_fn,args)=>{calls.push({kind:'authorize',args});return authorized;}};
 return{calls,run:args=>module.exports.interpret._handler(ctx,{inquiryId:"inquiry-test",context,locale:'sw',consent:true,round:0,...args})};
}
test('one structured, un-stored, bounded call follows admission and uses the selected language without tools or history',async()=>{
 const r=runtime(),result=await r.run();assert.equal(result.status,'suggestion');assert.equal(result.issueCategory,'employment');assert.equal(result.question.field,'incidentRegion');
 const req=r.calls.find(x=>x.kind==='provider').args;assert.equal(req.model,'gpt-6-luna');assert.equal(req.store,false);assert.equal(req.max_output_tokens,400);assert.equal(req.reasoning.effort,'none');assert.equal(req.service_tier,'default');assert.equal(req.text.format.strict,true);assert.equal(req.tools,undefined);assert.match(req.instructions,/Tanzanian Kiswahili/);assert.equal(r.calls.filter(x=>x.kind==='provider').length,1);
 assert.ok(r.calls.findIndex(x=>x.kind==='budget')<r.calls.findIndex(x=>x.kind==='provider'));assert.equal(r.calls.find(x=>x.kind==='client').options.maxRetries,0);assert.equal(r.calls.find(x=>x.kind==='client').options.timeout,12000);
});
test('missing permission/identity and excess rounds stop before admission or provider calls',async()=>{
 for(const [options,args]of [[{identity:false},{}],[{}, {consent:false}],[{}, {round:3}],[{}, {round:0.5}]]){const r=runtime(options);await assert.rejects(r.run(args));assert.equal(r.calls.length,0);}
});
test('disabled, unpriced, budget-denied, timed-out, refused and malformed interpretation returns one safe manual question',async()=>{
 for(const options of [{enabled:false},{key:false},{model:'unreviewed-model'},{budget:false},{authorized:false},{failure:true},{status:'incomplete'},{output:''},{output:'not json'},{output:JSON.stringify({...interpretation,region:'invented'})}]){
  const r=runtime(options),result=await r.run();assert.equal(result.status,'manual');assert.equal(result.summary,null);assert.equal(result.issueCategory,null);assert.equal(result.question.field,'incidentRegion');assert.equal(JSON.stringify(result).includes('DIAGNOSTIC'),false);assert.ok(r.calls.filter(x=>x.kind==='provider').length<=1);
  if(options.budget===false||options.enabled===false||options.key===false||options.authorized===false||options.model)assert.equal(r.calls.some(x=>x.kind==='provider'),false);
 }
});
test('clarification admission is per authenticated owner and its audit excludes the narrative',async()=>{
 process.env.HAKI_INTAKE_CLARIFICATION_ENABLED='true';const h=harness(),owner=await h.user();
 for(let i=0;i<6;i++)assert.equal(await h.invoke(gate.authorize,{inquiryId:'inquiry-'+i,locale:'sw'},owner),true);
 await assert.rejects(h.invoke(gate.authorize,{inquiryId:'inquiry-extra',locale:'sw'},owner));
 const logs=[...h.records.values()].filter(row=>row.action==='intake.ai_assistance_requested');assert.equal(logs.length,6);assert.equal(JSON.stringify(logs).includes('bosi'),false);assert.ok(pricing.quoteMicroUsd('gpt-6-luna','bounded input',400)>0);
});

test('the same owner/inquiry has a durable three-attempt admission cap, including across client sessions',async()=>{
 process.env.HAKI_INTAKE_CLARIFICATION_ENABLED='true';const h=harness(),owner=await h.user(),other=await h.user();
 for(let i=0;i<3;i++)assert.equal(await h.invoke(gate.authorize,{inquiryId:'inquiry-stable',locale:'sw'},owner),true);
 await assert.rejects(h.invoke(gate.authorize,{inquiryId:'inquiry-stable',locale:'sw'},owner));
 assert.equal(await h.invoke(gate.authorize,{inquiryId:'inquiry-stable',locale:'sw'},other),true);
});

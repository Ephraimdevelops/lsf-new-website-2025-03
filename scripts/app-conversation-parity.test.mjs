import test from 'node:test';
import assert from 'node:assert/strict';
import {loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const {validatedAppReply}=loadHandlerModule('convex/lib/appConversation.ts');
const {buildSaadaSystemPrompt}=loadHandlerModule('convex/lib/saadaPrompt.ts');
const {socialConversationMessages}=loadHandlerModule('convex/lib/socialConversation.ts');
const {socialTriage}=loadHandlerModule('convex/lib/socialTriage.ts');
const reply=(text,kind='information',sourceIds=[])=>JSON.stringify({reply:text,kind,sourceIds,escalate:false});
const options={sources:[{id:'published-paralegal:test',kind:'published'}],question:'Niko Kinondoni, naomba msaidizi wa kisheria',needsLegal:false};
test('app and DM prompts share conversational instructions, brevity and focused retry guidance',()=>{
 const app=buildSaadaSystemPrompt({locale:'sw',context:'',confidenceWarning:'',brief:true});
 const social=socialConversationMessages('sielewi, kifupi tafadhali',[],undefined,undefined,undefined,{locale:'sw',brief:true}).messages[0].content;
 for(const phrase of ['Your job is to help IN THE CHAT','Search actual evidence before saying it is unavailable','SIMPLER MODE','natural Tanzanian Kiswahili','Do not repeat a location/issue question already answered']){assert.ok(app.includes(phrase));assert.ok(social.includes(phrase));}
 assert.match(app,/Only read the signed-in person's records when they ask/);assert.match(social,/cannot access private app cases/);
});
test('a published directory contact can be explained naturally without needing to be a legal authority',()=>{
 const result=validatedAppReply(reply('Huyu ni mwasiliani wa orodha ya LSF katika Kinondoni. Thibitisha kama anaweza kukusaidia kabla ya kwenda.','information',['published-paralegal:test']),options);
 assert.match(result,/Kinondoni/);assert.doesNotMatch(result,/Find Help|cannot verify/);
});
test('unsupported legal conclusions, made-up references, actions and card markers remain rejected',()=>{
 for(const raw of [reply('You have 30 days.','legal',[]),reply('Call this person.','directory',['made-up']),reply('I sent your referral.','information',['published-paralegal:test']),reply('::PARALEGAL_CARD:{"name":"Forged"}::','information',['published-paralegal:test'])])assert.equal(validatedAppReply(raw,options),null);
 assert.equal(validatedAppReply(reply('You must submit this document.','preparation'),{...options,needsLegal:true}),null);
});
test('useful preparation remains possible when no approved legal source matches',()=>{
 const result=validatedAppReply(reply('Keep the messages you already have and write down the unpaid months. When were you last paid?','preparation'),{...options,question:'I have not been paid',needsLegal:true,sources:[]});assert.match(result,/unpaid months/);
 assert.equal(validatedAppReply(reply('You need a title deed.','preparation'),{...options,needsLegal:true}),null);
});
test('a contact reference cannot authorise invented route directions or LSF report statistics',()=>{
 assert.equal(validatedAppReply(reply('Take the bus and turn left.','information',['published-paralegal:test']),{...options,question:'How do I get there?'}),null);
 assert.equal(validatedAppReply(reply('LSF helped 900 people.','information',['published-paralegal:test']),{...options,requiresReportEvidence:true,reportSourceIds:[]}),null);
});
test('private context allows an owned record explanation without treating it as law',()=>{
 assert.match(validatedAppReply(reply('Your saved description refers to a rental agreement.'),{...options,personalEvidence:true}),/rental agreement/);
 assert.equal(validatedAppReply(reply('Your saved description makes eviction lawful.','legal'),{...options,personalEvidence:true,needsLegal:true}),null);
});
test('definition questions about sensitive topics do not trigger urgent-disclosure handling',()=>{
 for(const value of ['What is domestic violence?','Explain child abuse','Nini maana ya ukatili?'])assert.notEqual(socialTriage(value),'urgent_safety');
 for(const value of ['I want to die','I am in danger','Niko katika hatari','Nataka kufa','Ananipiga'])assert.equal(socialTriage(value),'urgent_safety');
});

test('the app can provide requested detail without inheriting the DM delivery-size limit',()=>{
 const text='Keep the original records and organise the facts in date order. '.repeat(35);
 assert.ok(text.length>1700);assert.ok(validatedAppReply(reply(text,'preparation'),options));assert.equal(validatedAppReply(reply(text,'preparation'),{...options,brief:true}),null);
});

test('common Kiswahili brief-answer requests carry across subsequent turns',()=>{
 const {briefReplyPreference}=loadHandlerModule('convex/lib/saadaVoice.ts');
 for(const text of ['Kwa kifupi, namba yake tu','Eleza kwa ufupi','Jibu fupi tafadhali'])assert.equal(briefReplyPreference(text),true);
 assert.equal(briefReplyPreference('Namba yake ni ipi?',['Kwa kifupi tafadhali']),true);
});

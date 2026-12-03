// Application-level acceptance with actual guest handlers and synthetic model replies.
import test from 'node:test';
import assert from 'node:assert/strict';
import {getFunctionName} from 'convex/server';
import {harness,loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const website=loadHandlerModule('convex/websiteAi.ts');
test('website keeps conversational context through informal Kiswahili, a short location and an explicit English switch',async()=>{
 const configuration={WEBSITE_AI_ENABLED:'true',WEBSITE_AI_RETENTION_MINUTES:'60',WEBSITE_AI_MONTHLY_BUDGET_USD:'1',SAADA_MONTHLY_BUDGET_USD:'5',OPENAI_API_KEY:'synthetic-not-real',SAADA_CHAT_MODEL:'gpt-4o'},saved={};
 for(const [key,value]of Object.entries(configuration)){saved[key]=process.env[key];process.env[key]=value;}
 const originalFetch=globalThis.fetch,requests=[];
 const replies=['Habari Asha. Unahitaji msaada gani?','Nimekuelewa. Unaweza kueleza kilichotokea kwa ufupi?','Of course. What would you like to explain first?','Take your time. You can tell me what happened.'];
 globalThis.fetch=async(input,options)=>{
  const url=typeof input==='string'?input:input instanceof URL?input.href:input.url;
  assert.match(url,/^https:\/\/api\.openai\.com\//);
  const body=JSON.parse(options?.body??await input.text());requests.push(body);
  const reply=replies[requests.length-1];assert.ok(reply,'Unexpected additional model attempt');
  return new Response(JSON.stringify({id:'synthetic',object:'chat.completion',created:1,model:'gpt-4o',choices:[{index:0,message:{role:'assistant',content:JSON.stringify({reply,kind:'clarification',escalate:false,sourceIds:[]})},finish_reason:'stop'}],usage:{prompt_tokens:10,completion_tokens:10,total_tokens:20}}),{headers:{'content-type':'application/json'}});
 };
 try{
  const h=harness(),dispatch=(ref,args)=>{const [module,method]=getFunctionName(ref).split(':');return h.invoke(loadHandlerModule('convex/'+module+'.ts')[method],args);},ctx={runQuery:dispatch,runMutation:dispatch};
  const session=await website.start._handler(ctx,{locale:'sw',consentVersion:'haki-website-ai-v2'});
  const texts=['Habari naitwa Asha, nahitaji msaada','nipo kinodnoni','Please answer in English','okay'];
  for(let n=0;n<texts.length;n++){
   const response=await website.ask._handler(ctx,{capability:session.capability,requestId:'acceptance-turn-'+n,message:texts[n],locale:'sw',consentVersion:'haki-website-ai-v2'});
   assert.equal(response.status,'complete');assert.equal(response.reply.replace(/\s+/g,' '),replies[n]);
  }
  assert.equal(requests.length,4);
  assert.match(requests[1].messages[0].content,/Reply in natural Tanzanian Kiswahili/);
  assert.ok(requests[1].messages.some(row=>row.role==='user'&&row.content.includes('Asha')));
  assert.ok(requests[1].messages.some(row=>row.role==='assistant'&&row.content.replace(/\s+/g,' ')===replies[0]));
  assert.match(requests[2].messages[0].content,/Reply in plain conversational English/);
  assert.match(requests[3].messages[0].content,/Reply in plain conversational English/);
  assert.ok(requests[3].messages.some(row=>row.role==='user'&&row.content==='nipo kinodnoni'));
  assert.ok(requests.every(row=>row.store===false&&!JSON.stringify(row).includes(session.capability)));
  await website.clear._handler(ctx,{capability:session.capability});
  const next=await website.start._handler(ctx,{locale:'en',consentVersion:'haki-website-ai-v2'});
  assert.notEqual(session.capability,next.capability);
  assert.equal((await h.db.query('website_ai_turns').collect()).length,0);
 }finally{globalThis.fetch=originalFetch;for(const key of Object.keys(configuration))if(saved[key]===undefined)delete process.env[key];else process.env[key]=saved[key];}
});

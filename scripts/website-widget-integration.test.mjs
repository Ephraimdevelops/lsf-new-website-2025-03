import test from 'node:test';
import assert from 'node:assert/strict';
import {getFunctionName} from 'convex/server';
import {runtime} from './test-support/website-widget-harness.mjs';
import {harness,loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const website=loadHandlerModule('convex/websiteAi.ts'),ops=loadHandlerModule('convex/ops.ts');
async function configured(fn){const values={WEBSITE_AI_ENABLED:'true',WEBSITE_AI_RETENTION_MINUTES:'60',WEBSITE_AI_MONTHLY_BUDGET_USD:'1',SAADA_MONTHLY_BUDGET_USD:'5',OPENAI_API_KEY:'test-not-a-real-key'},previous={};for(const [key,value]of Object.entries(values)){previous[key]=process.env[key];process.env[key]=value;}try{await fn();}finally{for(const key of Object.keys(values))if(previous[key]===undefined)delete process.env[key];else process.env[key]=previous[key];}}
async function setup(language){const h=harness();const dispatch=(ref,args)=>{const [module,method]=getFunctionName(ref).split(':');return h.invoke(loadHandlerModule('convex/'+module+'.ts')[method],args);};const ctx={runMutation:dispatch,runQuery:dispatch};const widget=runtime(undefined,{language,bridge:(method,args)=>website[method]._handler(ctx,args)});widget.f.available=(await h.invoke(ops.getSystemStatus)).websiteAiAvailable;return{h,widget};}
test('the actual widget, coordinator and guest handlers deliver Kiswahili vocabulary without n8n or a model call',()=>configured(async()=>{
 const {h,widget}=await setup('swahili');widget.render().handleAcceptDisclaimer();widget.render().setInputText('Rasimu ni nini?');widget.render().handleSend();await widget.settle();const view=widget.render();assert.ok(view.messages.some(row=>row.sender==='assistant'&&/rasimu/i.test(row.text)));assert.equal((await h.db.query('website_ai_sessions').collect()).length,1);assert.equal((await h.db.query('website_ai_turns').collect()).length,1);assert.equal((await h.db.query('ai_usage_calls').collect()).length,0);assert.ok(widget.f.actions.every(row=>['start','ask'].includes(row.method)));
 const privateCase=await h.db.insert('cases',{summary:'TEST ONLY PRIVATE CASE'});widget.render().setInputText('Angalia hali ya kesi yangu');widget.render().handleSend();await widget.settle();assert.ok(widget.render().messages.some(row=>/ingia kwenye Haki Yangu/.test(row.text)));assert.ok(await h.db.get(privateCase));assert.ok(!JSON.stringify(widget.render().messages).includes('PRIVATE CASE'));
 await widget.render().clearConversation();assert.equal((await h.db.query('website_ai_turns').collect()).length,0);assert.equal(widget.render().ended,true);assert.ok(await h.db.get(privateCase));
}));
test('explicit stop AI from the English widget physically clears guest context and requires new consent',()=>configured(async()=>{
 const {h,widget}=await setup('english');widget.render().handleAcceptDisclaimer();widget.render().setInputText('HUMAN');widget.render().handleSend();await widget.settle();assert.ok(widget.render().messages.some(row=>/haven’t sent this conversation/.test(row.text)));
 widget.render().setInputText('stop AI');widget.render().handleSend();await widget.settle();assert.equal(widget.render().ended,true);assert.equal((await h.db.query('website_ai_turns').collect()).length,0);assert.equal((await h.db.query('ai_usage_calls').collect()).length,0);widget.render().startNewConversation();assert.equal(widget.render().hasAcceptedDisclaimer,false);
}));

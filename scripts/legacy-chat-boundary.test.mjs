import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const proxy=loadHandlerModule('convex/chatbotProxy.ts');
test('cached legacy clients receive only a refresh notice without a fetch, data access or message echo',async()=>{
 const oldFetch=globalThis.fetch;let fetched=false;globalThis.fetch=async()=>{fetched=true;throw Error('No external request is allowed.');};const ctx=new Proxy({},{get(){throw Error('Retired endpoint must not access application state.');}});
 try{for(const language of ['swahili','english']){const reply=await proxy.sendMessage._handler(ctx,{message:'TEST ONLY PRIVATE QUESTION',threadId:'TEST ONLY PRIVATE THREAD',language});assert.equal(reply.retired,true);assert.match(reply.message,/pakia|refresh/);assert.ok(!JSON.stringify(reply).includes('PRIVATE'));}assert.equal(fetched,false);}finally{globalThis.fetch=oldFetch;}
});
test('runtime website sources no longer configure or call the vendor forwarding path',()=>{
 const widget=fs.readFileSync('src/components/shared/chatbot/LSFChatbot.tsx','utf8'),server=fs.readFileSync('convex/chatbotProxy.ts','utf8'),env=fs.readFileSync('.env.example','utf8'),gates=fs.readFileSync('scripts/check-convex-security.mjs','utf8');
 assert.doesNotMatch(widget,/chatbotProxy|N8N_CHATBOT|sendChatbotMessage/);assert.doesNotMatch(server,/fetch\s*\(|process\.env|runMutation|runQuery/);assert.doesNotMatch(env,/N8N_CHATBOT_WEBHOOK_URL/);assert.doesNotMatch(gates,/public-proxied-chatbot/);assert.equal(fs.existsSync('convex/chatbotLimits.ts'),false);assert.equal(fs.existsSync('convex/lib/legacyChatbotBoundary.ts'),false);
});

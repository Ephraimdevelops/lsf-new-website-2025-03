import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ts from 'typescript';
import {runtime} from './test-support/website-widget-harness.mjs';
test('ordinary guest messages produce only content-free session analytics, not transcript classification',async()=>{
 const r=runtime();r.render().handleAcceptDisclaimer();for(let i=0;i<6;i++){r.render().setInputText(`TEST ONLY PRIVATE QUESTION ${i}`);r.render().handleSend();await r.settle();}
 assert.equal(r.f.actions.filter(call=>call.method==='ask').length,6);assert.equal(r.f.actions.filter(call=>call.method==='start').length,1);assert.ok(r.f.actions.every(call=>['start','ask'].includes(call.method)));assert.equal(r.f.events.length,1);assert.equal(r.f.events[0].type,'sara_session_start');assert.ok(!JSON.stringify(r.f.events).includes('PRIVATE QUESTION'));assert.ok(!JSON.stringify(r.f.events).includes('a'.repeat(64)));assert.ok(r.f.actions.every(call=>!('transcript' in call.args)));
});
test('pending guest sends lock both keyboard and quick-action duplicates without discarding another question',async()=>{
 let resolve;const pending=new Promise(r=>resolve=r),r=runtime(()=>pending);r.render().handleAcceptDisclaimer();r.render().setInputText('TEST ONLY first question');r.render().handleSend();r.render().handleSend();r.render().handleQuickAction('TEST ONLY duplicate quick action');assert.equal(r.f.actions.length,1);
 resolve({status:'complete',reply:'TEST ONLY reply',cited:[]});await r.settle();r.render().setInputText('TEST ONLY next question');r.render().handleSend();await r.settle();assert.equal(r.f.actions.filter(call=>call.method==='ask').length,2);
});
test('guest requests remain gated by consent and connectivity',async()=>{
 const r=runtime();r.render().setInputText('TEST ONLY no consent');r.render().handleSend();assert.equal(r.f.actions.length,0);r.render().handleAcceptDisclaimer();r.f.online=false;r.render().handleSend();r.render().handleQuickAction('TEST ONLY offline');assert.equal(r.f.actions.length,0);assert.equal(r.f.events.length,0);
});
test('retired analytics endpoints and AI dependencies are absent while historical topic reporting remains',()=>{
 const raw=fs.readFileSync('convex/analytics.ts','utf8'),ast=ts.createSourceFile('analytics.ts',raw,ts.ScriptTarget.Latest,true);const exports=ast.statements.filter(ts.isVariableStatement).flatMap(node=>node.declarationList.declarations.map(row=>row.name.getText(ast)));
 assert.ok(!exports.includes('classifyChat'));assert.ok(!exports.includes('logClassification'));assert.ok(exports.includes('getChatTopicStats'));
 const imports=ast.statements.filter(ts.isImportDeclaration).map(node=>node.moduleSpecifier.text);assert.ok(!imports.includes('openai'));assert.ok(!imports.includes('./lib/meteredAi'));
});
test('website capability availability gates new actions, including an older backend without the capability field',async()=>{
 const r=runtime();r.render().handleAcceptDisclaimer();r.render().setInputText('TEST ONLY question');for(const available of [false,undefined]){r.f.available=available;r.render().handleSend();r.render().handleQuickAction('TEST ONLY quick action');}assert.equal(r.f.actions.length,0);assert.equal(r.f.events.length,0);
});
test('an uncertain or pending response leaves the question available for a safe receipt-preserving retry',async()=>{
 let pending=true;const r=runtime(()=>pending?{status:'pending'}:{status:'complete',reply:'TEST ONLY recovered reply',cited:[]});r.render().handleAcceptDisclaimer();r.render().setInputText('TEST ONLY question');r.render().handleSend();await r.settle();assert.equal(r.render().inputText,'TEST ONLY question');pending=false;r.render().handleSend();await r.settle();const asks=r.f.actions.filter(row=>row.method==='ask');assert.deepEqual(asks[0].args,asks[1].args);assert.ok(r.render().messages.some(row=>row.text==='TEST ONLY recovered reply'));
});
test('clear during an actual pending widget reply prevents late text from returning and resets consent for the next chat',async()=>{
 let resolve;const wait=new Promise(r=>resolve=r),r=runtime(()=>wait);r.render().handleAcceptDisclaimer();r.render().setInputText('TEST ONLY PRIVATE QUESTION');r.render().handleSend();await new Promise(setImmediate);await r.render().clearConversation();resolve({status:'complete',reply:'TEST ONLY PRIVATE LATE ANSWER',cited:[]});await r.settle();assert.equal(r.render().ended,true);assert.ok(!JSON.stringify(r.render().messages).includes('PRIVATE'));r.render().startNewConversation();assert.equal(r.render().hasAcceptedDisclaimer,false);assert.equal(r.render().ended,false);
});
test('unmount suppresses a late widget answer without clearing the resumable server conversation',async()=>{
 let resolve;const wait=new Promise(r=>resolve=r),r=runtime(()=>wait);r.render().handleAcceptDisclaimer();r.render().setInputText('TEST ONLY question');r.render().handleSend();await new Promise(setImmediate);r.dispose();resolve({status:'complete',reply:'TEST ONLY late answer',cited:[]});await r.settle();assert.equal(r.f.lateWrites,0);assert.ok(!r.f.actions.some(row=>row.method==='clear'));
});
test('a changed question recovers the earlier receipt first and leaves the new draft ready without duplicate bubbles',async()=>{
 let pending=true;const r=runtime(()=>pending?{status:'pending'}:{status:'complete',reply:'TEST ONLY prior reply',cited:[]});r.render().handleAcceptDisclaimer();r.render().setInputText('TEST ONLY prior question');r.render().handleSend();await r.settle();pending=false;r.render().setInputText('TEST ONLY new question');r.render().handleSend();await r.settle();assert.equal(r.render().inputText,'TEST ONLY new question');assert.ok(r.render().messages.some(row=>/Reply to your earlier question/.test(row.text)));const asks=r.f.actions.filter(row=>row.method==='ask');assert.equal(asks[0].args.requestId,asks[1].args.requestId);r.render().handleSend();await r.settle();assert.equal(r.render().messages.filter(row=>row.sender==='user'&&row.text==='TEST ONLY new question').length,1);assert.notEqual(r.f.actions.filter(row=>row.method==='ask')[2].args.requestId,asks[1].args.requestId);
});

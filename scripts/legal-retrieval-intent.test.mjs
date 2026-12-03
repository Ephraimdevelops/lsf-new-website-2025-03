import test from 'node:test';
import assert from 'node:assert/strict';
import {loadHandlerModule} from './test-support/convex-handler-harness.mjs';
const {legalRetrievalQuery}=loadHandlerModule('convex/lib/legalRetrievalIntent.ts');
const user=content=>({role:'user',content}),assistant=content=>({role:'assistant',content});
test('private status, ordinary conversation and directory searches do not eagerly retrieve legal authority',()=>{
 for(const message of ['Show my cases','My appointments and documents','Show all AI spending','Find a paralegal near Kinondoni','Namba ya ofisi ya TAWLA iko wapi?','Asante sana','LSF inafanya nini?'])assert.equal(legalRetrievalQuery(message),null,message);
});
test('concrete problems and explicit legal questions select current-turn retrieval',()=>{
 for(const message of ['I have not been paid since last month','Sijalipwa mshahara','Help me understand my rights as a tenant','Mkataba wa ajira huandikwa nini?','How do I get a birth certificate?'])assert.equal(legalRetrievalQuery(message),message);
});
test('a location reply between the legal problem and follow-up preserves the issue without copying assistant claims',()=>{
 const history=[user('Sijalipwa mshahara kwa miezi miwili'),assistant('Uko wapi? Unverified deadline is 999 days.'),user('Niko Magomeni, Kinondoni, Tanzania Bara'),assistant('Assistant claims are not law'),user('Na sasa?')];
 const query=legalRetrievalQuery('Na sasa?',history);
 assert.match(query,/Sijalipwa mshahara/);assert.match(query,/Magomeni/);assert.match(query,/Na sasa/);assert.doesNotMatch(query,/999|Assistant claims/);
});
test('a bare district answer is retained only when the preceding turn asked for location',()=>{
 const issue=user('Help with rent');
 assert.match(legalRetrievalQuery('What next?',[issue,assistant('Which district are you in?'),user('Kinondoni')]),/rent\nKinondoni/);
 assert.equal(legalRetrievalQuery('What next?',[issue,assistant('What would you like to discuss?'),user('An unrelated subject')]),null);
});
test('short follow-ups do not revive an older legal topic across an intervening topic change',()=>{
 assert.equal(legalRetrievalQuery('What next?',[user('I have unpaid wages'),user('Tell me what LSF does')]),null);
 assert.equal(legalRetrievalQuery('What next?'),null);
 assert.equal(legalRetrievalQuery('Tell me a joke',[user('Help with rent')]),null);
});
test('follow-up context is bounded, user-only, and restricted to recent turns',()=>{
 const query=legalRetrievalQuery('What next?',[user('rent '+ 'x'.repeat(1000)),assistant('Which region?'),user('I am in Dar es Salaam')]);
 assert.ok(query.length<=600);assert.doesNotMatch(query,/Which region/);
 assert.equal(legalRetrievalQuery('What next?',[user('Help with rent'),...Array.from({length:12},()=>assistant('No user context'))]),null);
});

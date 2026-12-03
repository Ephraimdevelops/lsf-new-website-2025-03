import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const compiled = await build({entryPoints:['shared/confirmedHelpContext.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const api = await import('data:text/javascript;base64,'+Buffer.from(compiled.outputFiles[0].text).toString('base64'));
const {emptyHelpContext,updateHelpFacts,confirmHelpFacts,parseHelpContext,helpContextSubmission,helpContextReadiness,reviewHelpContext,assertHelpContextMatchesSubmission} = api;
const essentialFacts = {description:'Sijalipwa mshahara wa miezi miwili.',incidentRegion:'Dar es Salaam',incidentDistrict:'Kinondoni',preferredLanguage:'sw',safeContactMethod:'in_app',urgency:'standard'};
const ready = () => updateHelpFacts(emptyHelpContext(),essentialFacts);

test('an office/search hint never becomes the confirmed incident area',()=>{
  const context = updateHelpFacts(emptyHelpContext(),{searchRegion:'Dar es Salaam',searchDistrict:'Kinondoni'},'directory_hint');
  const confirmed = confirmHelpFacts(context,['searchRegion','searchDistrict']);
  assert.equal(helpContextSubmission(confirmed).region,undefined);
  assert.equal(helpContextSubmission(confirmed).district,undefined);
  assert.ok(helpContextReadiness(confirmed).missing.includes('district'));
});
test('AI suggestions need explicit confirmation and cannot overwrite confirmed user facts',()=>{
  const suggestion = updateHelpFacts(emptyHelpContext(),essentialFacts,'ai_suggestion');
  assert.equal(helpContextReadiness(suggestion).ready,false);
  const confirmed = confirmHelpFacts(suggestion,Object.keys(essentialFacts));
  assert.equal(helpContextReadiness(confirmed).ready,true);
  const original = ready();
  assert.deepEqual(updateHelpFacts(original,{incidentDistrict:'Ilala'},'ai_suggestion'),original);
  assert.deepEqual(updateHelpFacts(original,{incidentDistrict:undefined},'directory_hint'),original);
});
test('correcting or clearing a confirmed fact invalidates review and advances context revision',()=>{
  const reviewed = reviewHelpContext(ready());
  const corrected = updateHelpFacts(reviewed,{incidentDistrict:'Ilala'});
  assert.equal(corrected.reviewedRevision,undefined);
  assert.equal(corrected.revision,reviewed.revision+1);
  assert.equal(helpContextSubmission(corrected).district,'Ilala');
  assert.equal(updateHelpFacts(corrected,{incidentDistrict:'Ilala'}).revision,corrected.revision);
  const cleared = updateHelpFacts(reviewed,{description:''});
  assert.equal(cleared.reviewedRevision,undefined);
  assert.deepEqual(helpContextReadiness(cleared).missing,['description']);
  assert.throws(()=>reviewHelpContext(cleared),/missing request details/);
});
test('context excludes roles/consent and rejects duplicate, excessive or malformed facts',()=>{
  for(const patch of [{schemaVersion:3},{revision:-1},{revision:1.2},{reviewedRevision:99},{facts:[...ready().facts,ready().facts[0]]},{facts:[{field:'role',value:'admin',origin:'user',confirmed:true}]},{facts:[{field:'description',value:'x'.repeat(5001),origin:'user',confirmed:true}]},{facts:[{field:'urgency',value:'fake',origin:'user',confirmed:true}]}])
    assert.throws(()=>parseHelpContext({...ready(),...patch}));
  assert.throws(()=>updateHelpFacts(ready(),{consent:'yes'}),/Unsupported/);
  assert.throws(()=>confirmHelpFacts(ready(),['jurisdiction']),/missing fact/);
});
test('unknown classification is honest and root/context discrepancies fail closed',()=>{
  const context = updateHelpFacts(ready(),{issueCategory:'unknown'});
  const submission = helpContextSubmission(context);
  assert.equal(submission.issueCategory,undefined);
  assert.equal(submission.desiredHelp,undefined);
  assert.doesNotThrow(()=>assertHelpContextMatchesSubmission(context,submission));
  assert.throws(()=>assertHelpContextMatchesSubmission(context,{...submission,district:'Ilala'}),/review district/);
  assert.throws(()=>assertHelpContextMatchesSubmission(context,{...submission,sourceServiceId:'different-office'}),/review sourceServiceId/);
});

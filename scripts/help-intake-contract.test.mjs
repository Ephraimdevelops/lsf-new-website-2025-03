import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
const bundle = await build({entryPoints:['shared/helpIntakeContract.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {intakeReadiness} = await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
const essentials = {description:'Synthetic employment question',region:'Dar es Salaam',district:'Kinondoni',safeContactMethod:'in_app',preferredLanguage:'sw',urgency:'standard'};

test('simplified intake needs no invented remedy, legal category, evidence or party names',()=>{
  assert.deepEqual(intakeReadiness({...essentials,intakeVersion:2}),{ready:true,missing:[]});
  assert.deepEqual(intakeReadiness(essentials),{ready:false,missing:['desiredHelp']});
  assert.equal(intakeReadiness({...essentials,desiredHelp:'Understand my options'}).ready,true);
});
test('readiness returns specific missing facts, rather than requiring a full interview again',()=>{
  assert.deepEqual(intakeReadiness({...essentials,intakeVersion:2,district:'  ',description:'  '}),{ready:false,missing:['description','district']});
  assert.equal(intakeReadiness({...essentials,intakeVersion:2,description:'Hi'}).ready,false);
});
test('invalid channels, languages and urgency cannot become ready facts',()=>{
  for(const [key,value] of [['safeContactMethod','public'],['preferredLanguage','unknown'],['urgency','whatever']])
    assert.deepEqual(intakeReadiness({...essentials,intakeVersion:2,[key]:value}).missing,[key]);
  assert.deepEqual(intakeReadiness({...essentials,intakeVersion:2,preferredLanguage:'other'}).missing,['preferredLanguageOther']);
  assert.equal(intakeReadiness({...essentials,intakeVersion:2,preferredLanguage:'other',preferredLanguageOther:'Kigogo'}).ready,true);
});
test('an explicit no-outbound-contact preference does not demand a phone number',()=>{
  assert.equal(intakeReadiness({...essentials,intakeVersion:2,safeContactMethod:'none'}).ready,true);
});

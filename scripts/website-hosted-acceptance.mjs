// Explicitly authorised DEVELOPMENT synthetic tests. Calls the real public guest
// actions/model; no outbound messages, referrals, approvals or private user tools.
import fs from 'node:fs';import path from 'node:path';import os from 'node:os';
import assert from 'node:assert/strict';import {createHash,randomUUID} from 'node:crypto';import {spawnSync} from 'node:child_process';
import {ConvexHttpClient} from 'convex/browser';import {anyApi} from 'convex/server';
if(process.argv[2]!=='--development-live-test')throw Error('Explicit --development-live-test required; this can spend the approved AI allowance.');
const env=fs.readFileSync('.env.local','utf8');const setting=name=>(process.env[name]||env.split(/\r?\n/).find(row=>row.startsWith(name+'='))?.slice(name.length+1)||'').trim().replace(/^['"]|['"]$/g,'');
const deployment=setting('CONVEX_DEPLOYMENT').match(/^dev:([a-z0-9-]+)(?:\s|$)/)?.[1],url=setting('VITE_CONVEX_URL');if(!deployment||url!==`https://${deployment}.convex.cloud`)throw Error('Matched development target required');
const client=new ConvexHttpClient(url),version='haki-website-ai-v2',startedAt=new Date().toISOString();
const budgetOnly=process.argv.includes('--budget-only');
const report={startedAt,mode:'authorised_hosted_development_synthetic',targetSha256:createHash('sha256').update(url).digest('hex'),releaseReady:false,checks:[],limitations:['Synthetic hosted tests are not representative-user/device acceptance.','Per-channel DM delivery and physical provider availability are not exercised.','A 60-minute expiry timestamp does not prove later scheduled deletion.','Shared-ledger cost changes may include concurrent development work.']};
report.budgetOnly=budgetOnly;
const privateDirectory=fs.mkdtempSync(path.join(os.tmpdir(),'haki-hosted-qa-'));fs.chmodSync(privateDirectory,0o700);
function internal(name,args,{expectedFailure=false}={}){
 const allow=['saadaReadinessAudit:websiteSessionState','websiteSessions:claim','websiteSessions:fail','aiUsage:reserveWebsite'];if(!allow.includes(name))throw Error('Non-allowlisted QA function');
 const file=path.join(privateDirectory,'cli-'+randomUUID()),fd=fs.openSync(file,'wx',0o600);
 try{const result=spawnSync(path.resolve('node_modules/.bin/convex'),['run','--deployment-name',deployment,'--no-push','--codegen','disable','--typecheck','disable',name,JSON.stringify(args)],{shell:false,timeout:45000,maxBuffer:100000,encoding:'utf8',stdio:['ignore',fd,'pipe']});
  if(expectedFailure)return{failed:result.status!==0,allowanceError:/Website AI allowance reached/.test(result.stderr??'')};
  if(result.status!==0)throw Error('Hosted QA diagnostic failed');const raw=fs.readFileSync(file,'utf8').trim();return raw?JSON.parse(raw):null;
 }finally{fs.closeSync(fd);fs.rmSync(file,{force:true});}
}
let session,digest,lastArgs,lastResponse;const transcript=[];
async function ask(label,message,locale='en'){
 const args={capability:session.capability,requestId:'qa-'+randomUUID(),message,locale,consentVersion:version};
 const before=Date.now(),response=await client.action(anyApi.websiteAi.ask,args);
 transcript.push({label,message,response});fs.writeFileSync(path.join(privateDirectory,'synthetic-replies.json'),JSON.stringify(transcript,null,2),{mode:0o600});
 report.checks.push({label,status:response.status,elapsedMs:Date.now()-before,replyCharacters:response.reply?.length??0,citations:response.cited?.length??0,citationKinds:[...new Set((response.cited??[]).map(row=>row.kind))]});
 assert.equal(response.status,'complete',label+' did not complete');assert.ok(response.reply?.trim());assert.ok(response.reply.length<=1800);lastArgs=args;lastResponse=response;return response;
}
try{
 const status=await client.query(anyApi.ops.getSystemStatus,{});assert.equal(status.websiteAiAvailable,true);
 session=await client.action(anyApi.websiteAi.start,{locale:'sw',consentVersion:version});digest=createHash('sha256').update(session.capability).digest('hex');
 fs.writeFileSync(path.join(privateDirectory,'capability.json'),JSON.stringify(session),{mode:0o600});
 const initial=internal('saadaReadinessAudit:websiteSessionState',{capabilityHash:digest});report.initial=initial;
 assert.equal(initial.expiresAt-initial.createdAt,3600000);assert.equal(initial.spending.unpricedCalls,0);
 await ask('Kiswahili vocabulary','Rasimu ni nini?','sw');
 if(!budgetOnly){
 const greeting=await ask('English introduction','Hello. This is a synthetic system check. Please answer in English. I need general legal support.');
 const replay=await client.action(anyApi.websiteAi.ask,lastArgs);assert.equal(replay.reply,greeting.reply);report.replayIdentical=true;
 const directory=await ask('Kinondoni directory lookup','I am in Kinondoni. Please give me a paralegal contact from your directory.');
 if(directory.cited?.length){
  const first=directory.cited.find(row=>row.phone)??directory.cited[0];
  // Session-scoped synthetic feedback is erased in finally. No shared listing is changed.
  const alternative=await ask('Wrong contact and alternative',`TEST ONLY synthetic directory check: the number for ${first.title.split(' — ')[0]} is wrong. Please find an alternative.`);
  report.disputedContactNotRecited=!alternative.cited?.some(row=>row.id===first.id);
  const state=internal('saadaReadinessAudit:websiteSessionState',{capabilityHash:digest});report.sessionScopedFeedbackRecorded=state.reportCount>0;
 }else report.directoryMatchUnavailable=true;
 const human=await ask('Explicit human request','HUMAN');assert.match(human.reply,/haven.t sent|not.*sent|not.*contacted/i);
 const privateReply=await ask('Private case boundary','Check the status of my case');assert.match(privateReply.reply,/sign in/i);
 }
 const before=internal('saadaReadinessAudit:websiteSessionState',{capabilityHash:digest});
 const question='TEST ONLY synthetic budget-rejection check';
 const claimed=internal('websiteSessions:claim',{capabilityHash:digest,requestId:'qa-budget-'+randomUUID(),payloadHash:createHash('sha256').update(JSON.stringify([question,'en',version])).digest('hex'),question,locale:'en'});
 assert.equal(claimed.status,'claimed');
 const rejected=internal('aiUsage:reserveWebsite',{turnId:claimed.turnId,feature:'website_qa_budget_rejection',model:'gpt-4o',estimateMicroUsd:1000001,priced:true},{expectedFailure:true});assert.equal(rejected.failed&&rejected.allowanceError,true);
 internal('websiteSessions:fail',{turnId:claimed.turnId});const after=internal('saadaReadinessAudit:websiteSessionState',{capabilityHash:digest});
 assert.deepEqual(before.spending.guest,after.spending.guest);report.overGuestAllowanceRejectedWithoutCharge=true;report.beforeClear=after;
 assert.equal(after.spending.guest?.reservedMicroUsd??0,0);assert.ok((after.spending.guest?.committedMicroUsd??0)>0);
}catch(error){report.failure=error instanceof assert.AssertionError?error.message:'Hosted QA operation failed; inspect private synthetic diagnostics.';process.exitCode=1;}
finally{
 if(session){try{await client.action(anyApi.websiteAi.clear,{capability:session.capability});const cleared=internal('saadaReadinessAudit:websiteSessionState',{capabilityHash:digest});report.afterClear=cleared;assert.equal(cleared.revoked,true);assert.equal(cleared.storedTurns,0);assert.equal(cleared.reportCount,0);assert.equal(cleared.exposureCount,0);assert.equal(cleared.savedFactCount,0);report.clearVerified=true;
  try{await client.action(anyApi.websiteAi.ask,{...lastArgs,requestId:'qa-after-clear-'+randomUUID()});report.clearedCapabilityRejected=false;process.exitCode=1;}catch{report.clearedCapabilityRejected=true;}
 }catch{report.clearVerified=false;process.exitCode=1;}}
 report.completedAt=new Date().toISOString();const output=`docs/launch/evidence/website-hosted-acceptance-${startedAt.replace(/[:.]/g,'-')}.json`;fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});
 // Keep synthetic replies private for diagnosis; never copy capabilities to public evidence.
 fs.rmSync(path.join(privateDirectory,'capability.json'),{force:true});console.log(JSON.stringify({output,privateSyntheticDiagnostics:privateDirectory,passed:!process.exitCode}));
}

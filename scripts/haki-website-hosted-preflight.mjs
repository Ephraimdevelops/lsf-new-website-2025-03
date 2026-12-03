// Read-only hosted evidence; never invoke guest actions or expose credentials.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {ConvexHttpClient} from 'convex/browser';
import {anyApi} from 'convex/server';
const env=fs.readFileSync('.env.local','utf8');
const value=name=>(process.env[name]||env.split(/\r?\n/).find(row=>row.startsWith(name+'='))?.slice(name.length+1)||'').trim().replace(/^['"]|['"]$/g,'');
const deployment=value('CONVEX_DEPLOYMENT').match(/^dev:([a-z0-9-]+)(?:\s|$)/)?.[1],url=value('VITE_CONVEX_URL');
if(!deployment||url!==`https://${deployment}.convex.cloud`)throw Error('Matched development configuration required');
function cli(args){
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'haki-website-preflight-')),file=path.join(directory,'result'),fd=fs.openSync(file,'wx',0o600);
 try{const result=spawnSync(path.resolve('node_modules/.bin/convex'),args,{shell:false,timeout:45000,maxBuffer:100000,stdio:['ignore',fd,'pipe']});if(result.status!==0||fs.fstatSync(fd).size>8_000_000)throw Error('Read-only observation unavailable');return fs.readFileSync(file,'utf8').trim();}
 finally{fs.closeSync(fd);fs.rmSync(directory,{force:true,recursive:true});}
}
const report={schemaVersion:1,startedAt:new Date().toISOString(),target:{type:'development',matchedConfiguration:true,urlSha256:createHash('sha256').update(url).digest('hex')},backendWrites:0,modelCalls:0,enabledByThisCheck:false,releaseReady:false,settings:{},deployedFunctions:{},systemStatus:{},limitations:['Key presence is not validity, available credit or model permission.','Configured budget is not proof of live ledger enforcement.','Function existence is not proof of cron scheduling, cleanup or compatible deployed logic.','No session is created and no model/case/channel action is invoked.']};
for(const name of ['OPENAI_API_KEY','SAADA_CHAT_MODEL','SAADA_MONTHLY_BUDGET_USD','WEBSITE_AI_ENABLED','WEBSITE_AI_RETENTION_MINUTES','WEBSITE_AI_MONTHLY_BUDGET_USD']){
 try{
  const raw=cli(['env','get',name,'--deployment-name',deployment]);
  report.settings[name]=name==='OPENAI_API_KEY'?{observed:true,present:raw.length>0}:name==='SAADA_CHAT_MODEL'?{observed:true,configured:raw.length>0,value:/^[a-z0-9][a-z0-9._-]{0,79}$/.test(raw)?raw:null}:name==='WEBSITE_AI_ENABLED'?{observed:true,value:raw==='true'?'enabled':raw==='false'?'disabled':raw===''?'unset':'unrecognised'}:{observed:true,value:raw===''?null:/^\d+(\.\d{1,2})?$/.test(raw)?Number(raw):'invalid'};
 }catch{report.settings[name]={observed:false};}
}
try{
 const spec=JSON.parse(cli(['function-spec','--deployment-name',deployment]));
 if(spec.url!==url||!Array.isArray(spec.functions))throw Error('Spec target mismatch');
 const names=spec.functions.map(row=>row.identifier??row.name??'');
 for(const name of ['websiteAi:start','websiteAi:ask','websiteAi:clear','websiteSessions:purge','websiteSessions:create','websiteSessions:context','aiUsage:reserveWebsite','aiUsage:settleWebsite','ops:getSystemStatus','sara:getReadiness','chatbotProxy:sendMessage'])report.deployedFunctions[name]=names.some(item=>item.replace(/\.js:/,':')===name);
 if(!report.deployedFunctions['ops:getSystemStatus'])throw Error('Function specification did not identify the known public query');
 report.functionSpecObserved=true;
}catch{report.functionSpecObserved=false;}
try{const status=await new ConvexHttpClient(url).query(anyApi.ops.getSystemStatus,{});report.systemStatus={observed:true,isMaintenance:status.isMaintenance===true,guestCapabilityAdvertised:status.websiteAiAvailable===true,guestCapabilityFieldPresent:typeof status.websiteAiAvailable==='boolean'};}
catch{report.systemStatus={observed:false};}
report.completedAt=new Date().toISOString();
const output=`docs/launch/evidence/website-hosted-preflight-${report.startedAt.replace(/[:.]/g,'-')}.json`;
fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n',{flag:'wx',mode:0o600});console.log(output);
if(!report.functionSpecObserved||Object.values(report.settings).some(row=>!row.observed)||!report.systemStatus.observed)process.exitCode=1;

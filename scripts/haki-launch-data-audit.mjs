import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {launchDataInventory} from './lib/launchDataInventory.mjs';
const FILES={baseline:'baseline.json',guides:'guide-review-packet.json',directory:'directory-current-drafts.json',publishedStats:'lsf-live-directory-quality.json',publicationOutcome:'reviewed-reference-publication-outcome.json'};
export function readLaunchDataInventory(inputDirectory,{asOf=Date.now()}={}){
 const input={},artifacts=[];
 for(const [key,name]of Object.entries(FILES)){
  const file=path.join(inputDirectory,name);
  if(!fs.existsSync(file)){if(['baseline','guides','directory'].includes(key))throw Error('Missing required saved snapshot');artifacts.push({artifact:name,available:false});continue;}
  const stat=fs.statSync(file);if(!stat.isFile()||stat.size>32*1024*1024)throw Error('Saved snapshot exceeds audit bounds');
  const bytes=fs.readFileSync(file);input[key]=JSON.parse(bytes.toString('utf8'));artifacts.push({artifact:name,available:true,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
 }
 return {...launchDataInventory({...input,asOf}),inputArtifacts:artifacts};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 try{
  const args=process.argv.slice(2),value=flag=>{const index=args.indexOf(flag);return index<0?undefined:args[index+1];};
  const directory=value('--input-dir')??'docs/haki-yangu/ai-improvements-2026-11-16',output=value('--output');
  const report=readLaunchDataInventory(directory,{asOf:value('--as-of')?Date.parse(value('--as-of')):Date.now()});
  if(output){fs.mkdirSync(path.dirname(path.resolve(output)),{recursive:true});fs.writeFileSync(output,JSON.stringify(report,null,2)+'\n');}
  process.stdout.write(JSON.stringify({mode:report.mode,releaseReady:report.releaseReady,sourcesObserved:report.sources.observedRows,guideQueueRows:report.guides.queueRows,researchRows:report.research.rows,explicitFixturesExcluded:report.publicContacts.excludedExplicitFixtures,currentBackend:report.evidenceScope.currentBackend})+'\n');
  if(args.includes('--check'))process.exitCode=1;
 }catch{process.stderr.write('Data audit could not read complete bounded saved snapshots; backend state remains unverified.\n');process.exitCode=1;}
}

import {readdirSync} from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
export function selectContractTests(files,suite='all'){
 if(!['all','contracts','scanner'].includes(suite))throw Error('Unknown test suite');
 const available=files.filter(name=>name.endsWith('.test.mjs')).sort();
 if(!available.includes('private-scanner.test.mjs'))throw Error('Required scanner contract file is missing');
 const selected=available.filter(name=>suite==='all'||(suite==='scanner')===(name==='private-scanner.test.mjs'));
 if(!selected.length)throw Error('Selected test suite is empty');
 return selected.map(name=>path.join('scripts',name));
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 try{
  const args=process.argv.slice(2);if(args.length&&!(args.length===2&&args[0]==='--suite'))throw Error('Use --suite all, contracts or scanner');
  const suite=args[1]??'all',files=selectContractTests(readdirSync('scripts'),suite);
  console.log(`Running ${suite}: ${files.length} test files.${suite==='contracts'?' Scanner contracts are separate and still required.':''}`);
  const result=spawnSync(process.execPath,['--experimental-strip-types','--test',...files],{stdio:'inherit'});
  process.exitCode=result.status??1;
 }catch{console.error('Could not run the complete selected contract suite.');process.exitCode=1;}
}

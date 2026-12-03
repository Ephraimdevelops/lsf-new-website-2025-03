import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {parse} from 'yaml';
import {selectContractTests} from './run-contract-tests.mjs';
const workflow=()=>parse(fs.readFileSync('.github/workflows/verify.yml','utf8'));
test('CI uses read-only untrusted PR verification without secrets, deployment, artifact upload or persistent checkout credentials',()=>{
 const config=workflow();assert.deepEqual(Object.keys(config.on).sort(),['pull_request','push','workflow_dispatch']);assert.deepEqual(config.permissions,{contents:'read'});assert.deepEqual(Object.keys(config.jobs).sort(),['contracts','mobile','scanner']);
 const pins=new Set(['actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1','actions/setup-node@949feb2413d6458794dcd2491c4babbbce0c15c1']);
 for(const job of Object.values(config.jobs)){assert.equal(job['runs-on'],'ubuntu-24.04');assert.ok(job['timeout-minutes']<=20);assert.equal(job.environment,undefined);assert.equal(job.permissions,undefined);for(const step of job.steps){if(step.uses){assert.ok(pins.has(step.uses));assert.match(step.uses,/@[a-f0-9]{40}$/);if(step.uses.startsWith('actions/checkout'))assert.equal(step.with['persist-credentials'],false);if(step.uses.startsWith('actions/setup-node'))assert.equal(step.with['package-manager-cache'],false);}assert.doesNotMatch(JSON.stringify(step),/secrets\.|\bCONVEX_DEPLOY_KEY\b|\bOPENAI_API_KEY\b|\bVERCEL_TOKEN\b/);if(step.run)assert.doesNotMatch(step.run,/\b(?:deploy|publish|curl|wget|ssh|scp|eas|vercel)\b|convex dev/);}}
});
test('separate scanner and mobile jobs cannot be silently substituted by the permission-free contract job',()=>{
 const jobs=workflow().jobs,commands=name=>jobs[name].steps.map(step=>step.run).filter(Boolean);
 assert.ok(commands('contracts').includes('npm run test:contracts'));assert.ok(commands('contracts').includes('npm run convex:codegen:check'));assert.ok(commands('contracts').includes('npm run build'));assert.ok(commands('contracts').some(command=>command.includes('convex/tsconfig.json')));assert.ok(commands('scanner').includes('npm run test:scanner'));assert.equal(commands('scanner').some(command=>command.includes('npm ci')),false);assert.ok(commands('mobile').some(command=>command.includes('expo export --platform web')));assert.ok(jobs.mobile.steps.some(step=>step['working-directory']==='mobile'&&step.run==='./node_modules/.bin/tsc --noEmit'));
 for(const job of [jobs.contracts,jobs.mobile])assert.ok(job.steps.filter(step=>step.run?.startsWith('npm ci')).every(step=>step.run.includes('--ignore-scripts')));
});
test('test partition includes every current/future contract and exactly one required scanner file',()=>{
 const files=['z.test.mjs','private-scanner.test.mjs','future.test.mjs','not-a-test.mjs','a.test.mjs'],all=selectContractTests(files),contracts=selectContractTests(files,'contracts'),scanner=selectContractTests(files,'scanner');assert.deepEqual([...contracts,...scanner].sort(),all);assert.deepEqual(scanner,[path.join('scripts','private-scanner.test.mjs')]);assert.ok(contracts.includes(path.join('scripts','future.test.mjs')));assert.equal(new Set([...contracts,...scanner]).size,all.length);assert.throws(()=>selectContractTests(['a.test.mjs'],'contracts'),/Required scanner/);assert.throws(()=>selectContractTests(files,'typo'),/Unknown/);
});
test('local declaration check is read-only on stale output, and matches after local pure generation',()=>{
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'haki-codegen-check-')),script=path.resolve('scripts/generate-convex-api-local.mjs');
 try{fs.mkdirSync(path.join(directory,'convex','_generated'),{recursive:true});fs.writeFileSync(path.join(directory,'convex','sample.ts'),'export const sample = 1;\n');const target=path.join(directory,'convex','_generated','api.d.ts');fs.writeFileSync(target,'TEST ONLY stale declaration');fs.symlinkSync(path.resolve('node_modules'),path.join(directory,'node_modules'),'dir');const stale=spawnSync(process.execPath,[script,'--check'],{cwd:directory,encoding:'utf8'});assert.equal(stale.status,1);assert.equal(fs.readFileSync(target,'utf8'),'TEST ONLY stale declaration');const generated=spawnSync(process.execPath,[script],{cwd:directory,encoding:'utf8'});assert.equal(generated.status,0);const before=fs.readFileSync(target,'utf8'),current=spawnSync(process.execPath,[script,'--check'],{cwd:directory,encoding:'utf8'});assert.equal(current.status,0);assert.equal(fs.readFileSync(target,'utf8'),before);assert.match(current.stdout,/No files changed; no network or deployment/);
 }finally{fs.rmSync(directory,{recursive:true,force:true});}
});

// Local declaration generation only. Does not import the Convex CLI, load .env,
// open a network connection, upload source, or activate a backend deployment.
import {readdir,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {build} from 'esbuild';
const root=process.cwd(),directory=path.join(root,'convex'),modules=[];
async function visit(dir){
  for(const entry of await readdir(dir,{withFileTypes:true})){
    if(entry.name.startsWith('.')||entry.name.startsWith('#')||entry.name==='_generated')continue;
    if(entry.name==='convex.config.ts'||entry.name==='convex.config.js')throw new Error('Component apps require their official component-aware generator. No files changed.');
    if(entry.name==='_deps')throw new Error('Unexpected component dependency directory. No files changed.');
    const file=path.join(dir,entry.name);
    if(entry.isDirectory()){await visit(file);continue;}
    if(!/\.(?:js|jsx|ts|tsx|mjs|mts)$/.test(entry.name)||entry.name.split('.').length!==2||entry.name==='schema.ts'||entry.name==='schema.js'||path.relative(directory,file).includes(' '))continue;
    const source=await readFile(file,'utf8');
    if(/\.[cm]?tsx?$/.test(file)&&!/^\s*(?:import|export)\b/m.test(source))continue;
    modules.push(path.relative(directory,file).split(path.sep).join('/'));
  }
}
await visit(directory);
// The installed official template is a pure string generator; bundle only that
// template and its local header helper, never the CLI/network implementation.
const output=await build({entryPoints:['node_modules/convex/src/cli/codegen_templates/api.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {apiCodegen}=await import('data:text/javascript;base64,'+Buffer.from(output.outputFiles[0].text).toString('base64'));
const declarations=apiCodegen(modules.sort(),{useTypeScript:false}).DTS;
const target=path.join(directory,'_generated/api.d.ts'),expected=declarations.replace(/[ \t]+$/gm,'')+'\nexport declare const components: {};\n';
if(process.argv.includes('--check')){
 const current=await readFile(target,'utf8').catch(()=>null);
 if(current!==expected){console.error('Local API declarations are stale. Run npm run convex:codegen:local and review the declaration diff. No files changed.');process.exitCode=1;}
 else console.log(`Local API declarations match ${modules.length} modules. No files changed; no network or deployment.`);
}else{
 await writeFile(target,expected);
 console.log(`Generated local API declarations for ${modules.length} modules. Runtime bindings unchanged; no network or deployment.`);
}

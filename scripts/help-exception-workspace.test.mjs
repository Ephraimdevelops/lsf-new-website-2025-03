import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
const deferred=()=>{let resolve;const promise=new Promise(r=>{resolve=r;});return{promise,resolve};};
function runtime(options={}){
 const values=[],refs=[],cleanups=[];let si=0,ri=0,li=0,disposed=false;
 const f={roles:['admin'],lateWrites:0,calls:[],detail:{exception:{_id:'exception-test',status:'in_progress',updatedAt:3},request:{description:'TEST ONLY — synthetic issue'}},page:{page:[{id:'exception-test',updatedAt:3,status:'in_progress'}]},...options};
 const react={useState(initial){const i=si++;if(!(i in values))values[i]=initial;return[values[i],next=>{if(disposed)f.lateWrites++;values[i]=typeof next==='function'?next(values[i]):next;}];},useRef(initial){const i=ri++;return refs[i]??(refs[i]={current:initial});},useLayoutEffect(fn){const i=li++;if(!cleanups[i])cleanups[i]=fn();}};
 const api={helpExceptions:Object.fromEntries(['queue','detail','claim','respond','release','reassign','assignees','setFollowUp'].map(name=>[name,name]))};
 const require=name=>name==='react'?react:name==='convex/react'?{useQuery:(name,args)=>args==='skip'?undefined:name==='queue'?f.page:name==='detail'?f.detail:{candidates:[]},useMutation:name=>async args=>{f.calls.push({name,args});return f.onCall?.(name,args);}}:name.endsWith('/_generated/api')?{api}:name.endsWith('/LanguageProvider')?{useLanguage:()=>({locale:'sw'})}:name.endsWith('/usePlainError')?{usePlainError:()=>((_e,fallback)=>fallback)}:{};
 let raw=fs.readFileSync('src/pages/HelpExceptions.tsx','utf8').replace('function ExceptionWorkspace(', 'export function ExceptionWorkspace(');
 const point='  const reason =';assert.ok(raw.includes(point));raw=raw.replace(point,'  return {open,answer,assign,releaseWork,followUp,setManagementId,setAssigneeId,setSelected,selected,error};\n'+point);
 const code=ts.transpileModule(raw,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText,module={exports:{}};
 vm.runInNewContext(`(function(require,module,exports){${code}\n})`,{})(require,module,module.exports);
 const render=()=>{si=ri=li=0;return module.exports.ExceptionWorkspace({roles:f.roles,userId:'operator-test'});};render();
 return{f,render,unmount(){disposed=true;cleanups.forEach(fn=>fn?.());}};
}
test('reassignment uses metadata version and unsubscribes private detail before changing its owner',async()=>{
 const r=runtime();r.render().setSelected('exception-test');r.render().setManagementId('exception-test');r.render().setAssigneeId('new-operator');await r.render().assign();
 assert.equal(r.render().selected,null);assert.equal(r.f.calls[0].name,'reassign');assert.equal(r.f.calls[0].args.expectedUpdatedAt,3);assert.equal(r.f.calls[0].args.reason,'workload');
 const staff=runtime({roles:['staff']});staff.render().setManagementId('exception-test');staff.render().setAssigneeId('new-operator');await staff.render().assign();assert.equal(staff.f.calls.length,0);
});
test('release returns work to queue without sending a beneficiary answer',async()=>{
 const r=runtime({roles:['staff']});r.render().setSelected('exception-test');await r.render().releaseWork();assert.equal(r.render().selected,null);assert.deepEqual(JSON.parse(JSON.stringify(r.f.calls)),[{name:'release',args:{id:'exception-test',expectedUpdatedAt:3}}]);
});
test('a claim completing after leaving the workspace cannot open private detail or update another screen',async()=>{
 const wait=deferred(),r=runtime({onCall:()=>wait.promise});const pending=r.render().open('exception-test');r.unmount();wait.resolve();await pending;assert.equal(r.f.lateWrites,0);assert.equal(r.render().selected,null);
});
test('exception operations serialize double taps and mask private diagnostics',async()=>{
 const wait=deferred(),r=runtime({onCall:()=>wait.promise});const first=r.render().open('exception-test');await r.render().open('exception-test');assert.equal(r.f.calls.length,1);wait.resolve();await first;
 const failed=runtime({onCall:()=>{throw Error('Private synthetic diagnostics');}});await failed.render().open('exception-test');assert.doesNotMatch(failed.render().error,/Private synthetic/);
});

test('internal follow-up uses the current task version and cannot send a beneficiary reply',async()=>{const r=runtime();r.render().setSelected('exception-test');await r.render().followUp(24);assert.deepEqual(JSON.parse(JSON.stringify(r.f.calls)),[{name:'setFollowUp',args:{id:'exception-test',expectedUpdatedAt:3,delayHours:24}}]);});
test('follow-up double taps serialize and a late result cannot change a departed workspace',async()=>{const wait=deferred(),r=runtime({onCall:()=>wait.promise});r.render().setSelected('exception-test');const task=r.render().followUp(1);await r.render().followUp(1);assert.equal(r.f.calls.length,1);r.unmount();wait.resolve();await task;assert.equal(r.f.lateWrites,0);});

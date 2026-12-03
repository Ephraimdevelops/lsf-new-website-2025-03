import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
function runtime(){
 const raw=fs.readFileSync('mobile/app/_layout.tsx','utf8'),ast=ts.createSourceFile('layout.tsx',raw,ts.ScriptTarget.ES2022,true,ts.ScriptKind.TSX),component=ast.statements.find(statement=>ts.isFunctionDeclaration(statement)&&statement.name?.text==='PrivateFileCacheStartup');assert.ok(component);
 const f={isLoaded:false,userId:null,calls:0,fail:false};let deps;
 const code=ts.transpileModule('export '+component.getText(ast),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,module={exports:{}};
 vm.runInNewContext(`(function(module,exports){${code}\n})`,{useAuth:()=>f,useLayoutEffect:(fn,next)=>{if(!deps||next.some((value,index)=>value!==deps[index])){deps=next;fn();}},resetPrivateFileCache:()=>{f.calls++;return f.fail?Promise.reject(Error('TEST ONLY cache failure')):Promise.resolve();}})(module,module.exports);
 return{f,render:()=>module.exports.PrivateFileCacheStartup()};
}
test('actual root cache boundary resets after auth load, account switch and logout, without sweeping on ordinary rerenders',()=>{
 const r=runtime();r.render();assert.equal(r.f.calls,0);r.f.isLoaded=true;r.f.userId='test-owner-a';r.render();assert.equal(r.f.calls,1);r.render();assert.equal(r.f.calls,1);r.f.userId='test-owner-b';r.render();assert.equal(r.f.calls,2);r.f.userId=null;r.render();assert.equal(r.f.calls,3);
});
test('a failed boundary cleanup does not prevent sign-out rendering; cache-level recovery remains enforced separately',async()=>{
 const r=runtime();r.f.isLoaded=true;r.f.fail=true;assert.equal(r.render(),null);await new Promise(setImmediate);r.f.userId='test-owner';assert.equal(r.render(),null);await new Promise(setImmediate);assert.equal(r.f.calls,2);
});

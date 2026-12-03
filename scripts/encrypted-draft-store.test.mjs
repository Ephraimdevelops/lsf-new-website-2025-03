import assert from 'node:assert/strict';
import test from 'node:test';
import {build} from 'esbuild';
const bundle=await build({entryPoints:['mobile/src/intake/encryptedDraftStore.ts'],bundle:true,write:false,platform:'node',format:'esm'});
const {createEncryptedDraftStore}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].text).toString('base64'));
function memory(){
  const data=new Map();let writes=0,failWrite=0,failDelete=false;
  const adapter={read:async key=>data.get(key)??null,write:async(key,value)=>{
    if(++writes===failWrite)throw new Error('simulated write failure');
    assert.ok(Buffer.byteLength(value,'utf8')<=1200,'encrypted entry exceeds platform-safe budget');data.set(key,value);
  },remove:async key=>{if(failDelete)throw new Error('simulated delete failure');data.delete(key);}};
  return {data,adapter,failAt:n=>{writes=0;failWrite=n;},allowWrites:()=>{failWrite=0;},failDelete:v=>{failDelete=v;}};
}
const long=JSON.stringify({description:'Mfano wa rasimu 🏠 haki é '.repeat(500),context:{confirmed:true}});
test('long multilingual drafts round-trip using small encrypted entries; old generations are removed',async()=>{
  const m=memory(),store=createEncryptedDraftStore(m.adapter);
  await store.write('owner',long);assert.equal(await store.read('owner'),long);assert.ok(m.data.size>10);
  await store.write('owner',JSON.stringify({description:'Mpya'}));
  assert.equal(await store.read('owner'),JSON.stringify({description:'Mpya'}));assert.equal(m.data.size,2);
  await store.remove('owner');assert.equal(m.data.size,0);assert.equal(await store.read('owner'),null);
});
test('legacy single-item drafts survive failed migration and migrate without losing their contents',async()=>{
  const m=memory();m.data.set('owner',long);
  m.failAt(2);await assert.rejects(createEncryptedDraftStore(m.adapter).write('owner',long),/simulated/);
  m.allowWrites();const restarted=createEncryptedDraftStore(m.adapter);
  assert.equal(await restarted.read('owner'),long);assert.equal(m.data.size,1);
  await restarted.write('owner',long);assert.equal(await restarted.read('owner'),long);
});
test('interruption at each staging/root write preserves the previous complete draft after restart',async()=>{
  // One journal, four chunks, one root commit for this payload.
  const updated=JSON.stringify({description:'x'.repeat(3100)});
  for(let fail=1;fail<=6;fail++){
    const m=memory();await createEncryptedDraftStore(m.adapter).write('owner',JSON.stringify({description:'old'}));
    m.failAt(fail);await assert.rejects(createEncryptedDraftStore(m.adapter).write('owner',updated));m.allowWrites();
    const restarted=createEncryptedDraftStore(m.adapter);
    assert.equal(await restarted.read('owner'),JSON.stringify({description:'old'}));assert.equal(m.data.size,2);
  }
});
test('committed saves recover interrupted housekeeping; clearing also retries encrypted remnants',async()=>{
  const m=memory(),store=createEncryptedDraftStore(m.adapter);await store.write('owner',long);
  m.failDelete(true);await store.write('owner',JSON.stringify({description:'new'}));
  assert.ok(m.data.has('owner.journal'));m.failDelete(false);
  const restarted=createEncryptedDraftStore(m.adapter);assert.equal(await restarted.read('owner'),JSON.stringify({description:'new'}));assert.equal(m.data.size,2);
  m.failDelete(true);await assert.rejects(restarted.remove('owner'));
  m.failDelete(false);await restarted.remove('owner');assert.equal(m.data.size,0);
});
test('incomplete storage fails explicitly and owner operations remain isolated and serialised',async()=>{
  const m=memory(),store=createEncryptedDraftStore(m.adapter);
  await Promise.all([store.write('a',long),store.write('b',JSON.stringify({description:'B'})),store.write('a',JSON.stringify({description:'A2'}))]);
  assert.equal(await store.read('a'),JSON.stringify({description:'A2'}));assert.equal(await store.read('b'),JSON.stringify({description:'B'}));
  const root=JSON.parse(m.data.get('a'));m.data.delete(`a.part.${root.active.id}.0`);
  await assert.rejects(store.read('a'),/incomplete/);assert.equal(await store.read('b'),JSON.stringify({description:'B'}));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
function runtime({size=4,actual=4,identity=true}={}){
 const calls=[];
 class OpenAI{constructor(){this.audio={transcriptions:{create:async args=>{calls.push({kind:'provider',args});return{text:' Habari '};}}};}}
 const require=name=>name==='./_generated/server'?{action:x=>({_handler:x.handler})}:name==='./_generated/api'?{internal:{legalHelp:{reserveTranscription:'reserve'}}}:name==='convex/values'?{v:{id:x=>x,union:()=>'',literal:x=>x,boolean:()=>''},ConvexError:class extends Error{}}:name==='openai'?{__esModule:true,default:OpenAI,toFile:async(bytes,name,options)=>({bytes,name,options})}:name.endsWith('/audioDuration')?{recordingDuration:()=>120}:name.endsWith('/meteredAi')?{meteredAi:async(_ctx,args,operation)=>{calls.push({kind:'meter',args});return operation();}}:{};
 const code=ts.transpileModule(fs.readFileSync('convex/intakeAudio.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,module={exports:{}};
 vm.runInNewContext(`(function(require,module,exports){${code}\n})`,{process:{env:{OPENAI_API_KEY:'synthetic-not-a-key'}},Uint8Array})(require,module,module.exports);
 const ctx={auth:{getUserIdentity:async()=>identity?{subject:'synthetic'}:null},runMutation:async(_fn,args)=>{calls.push({kind:'authorize',args});return{storageId:'private-recording',size,name:'voice.wav',type:'audio/wav'};},storage:{get:async id=>{calls.push({kind:'bytes',id});return new Blob([new Uint8Array(actual)]);},getUrl:async()=>{throw Error('Reusable URL must not be generated.');}}};
 return{calls,run:(consent=true)=>module.exports.transcribe._handler(ctx,{requestId:'request-test',attachmentId:'attachment-test',locale:'sw',consent})};
}
test('intake transcription sends owned bytes rather than a reusable URL and preserves metering/language',async()=>{
 const r=runtime();assert.equal(await r.run(),'Habari');assert.equal(r.calls[0].kind,'authorize');assert.equal(r.calls[1].kind,'bytes');const meter=r.calls.find(x=>x.kind==='meter');assert.equal(meter.args.audioDurationSeconds,120);assert.equal(meter.args.model,'gpt-transcribe');const provider=r.calls.find(x=>x.kind==='provider');assert.deepEqual(Array.from(provider.args.languages),['sw','en']);assert.equal(provider.args.language,undefined);assert.equal(provider.args.response_format,'json');assert.equal(provider.args.file.bytes.byteLength,4);
});
test('private transcription refuses missing consent or identity before reading bytes',async()=>{
 const declined=runtime();await assert.rejects(declined.run(false),/consent/);assert.equal(declined.calls.length,0);
 const signedOut=runtime({identity:false});await assert.rejects(signedOut.run(),/Sign in/);assert.equal(signedOut.calls.length,0);
});
test('changed recording size prevents metering and provider processing',async()=>{
 const r=runtime({size:4,actual:5});await assert.rejects(r.run(),/unavailable/);assert.equal(r.calls.some(x=>x.kind==='meter'||x.kind==='provider'),false);
});

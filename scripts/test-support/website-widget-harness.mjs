import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import assert from 'node:assert/strict';
import {loadHandlerModule} from './convex-handler-harness.mjs';
const path='src/components/shared/chatbot/LSFChatbot.tsx';
export function runtime(onSend,options={}){
 const state=[],refs=[],effects=[];let si=0,ri=0,ei=0,disposed=false;
 const f={actions:[],events:[],online:true,available:true,pending:[],lateWrites:0,language:options.language??'english'};
 const react={useState(initial){const i=si++;if(!(i in state))state[i]=typeof initial==='function'?initial():initial;return[state[i],value=>{if(disposed)f.lateWrites++;state[i]=typeof value==='function'?value(state[i]):value;}];},useRef(initial){const i=ri++;return refs[i]??(refs[i]={current:initial});},useMemo:fn=>fn(),useEffect:fn=>{const i=ei++;if(!(i in effects))effects[i]=fn();}};
 const jsx=(type,props)=>({type,props});
 const api={ops:{getSystemStatus:'status'},analytics:{logEvent:'event'},websiteAi:{start:'start',ask:'ask',clear:'clear'}};
 const client=loadHandlerModule('src/lib/websiteAi/client.ts');
 const require=name=>name==='react'?react:name==='react/jsx-runtime'?{jsx,jsxs:jsx}:name==='convex/react'?{useQuery:()=>({isMaintenance:false,websiteAiAvailable:f.available}),useMutation:()=>async args=>{f.events.push(structuredClone(args));},useAction:method=>args=>{f.actions.push({method,args:structuredClone(args)});const value=options.bridge?options.bridge(method,args):method==='start'?{capability:'a'.repeat(64),expiresAt:Date.now()+3600000,consentVersion:'haki-website-ai-v2'}:method==='clear'?{cleared:true}:onSend?.(args)??{status:'complete',reply:'TEST ONLY reply',cited:[]};const pending=Promise.resolve(value);f.pending.push(pending);return pending;}}:name.endsWith('/api')?{api}:name.endsWith('/websiteAi/client')?client:name.endsWith('/websiteAiPolicy')?loadHandlerModule('shared/websiteAiPolicy.ts'):name.endsWith('/useOnlineStatus')?{useOnlineStatus:()=>f.online}:name.endsWith('/useVisitorId')?{useVisitorId:()=> 'anonymous-test'}:{};
 let raw=fs.readFileSync(path,'utf8');const point='  return (\n    <div className={fullPage';assert.ok(raw.includes(point));raw=raw.replace(point,'  return {handleSend,handleQuickAction,setInputText,handleAcceptDisclaimer,sendMessageToAPI,clearConversation,startNewConversation,inputText,messages,isTyping,ended,hasAcceptedDisclaimer};\n'+point);
 const module={exports:{}},code=ts.transpileModule(raw,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}}).outputText;
 const storage=new Map();vm.runInNewContext(`(function(require,module,exports){${code}\n})`,{Date,Audio:class{play(){return Promise.resolve();}},sessionStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value),removeItem:key=>storage.delete(key)}})(require,module,module.exports);
 return{f,render(){si=ri=ei=0;return module.exports.default({language:f.language});},async settle(){await new Promise(setImmediate);await Promise.allSettled(f.pending);await new Promise(setImmediate);},dispose(){disposed=true;effects.forEach(fn=>fn?.());}};
}

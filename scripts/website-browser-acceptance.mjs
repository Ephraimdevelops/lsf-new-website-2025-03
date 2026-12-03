// Local synthetic browser acceptance. Chrome networking is blocked. No real model/backend.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawn} from 'node:child_process';
import {build} from 'esbuild';
const root=process.cwd(),temporary=fs.mkdtempSync(path.join(os.tmpdir(),'haki-browser-acceptance-'));
const startedAt=new Date().toISOString(),results=[];
const convexMock=`import {getFunctionName} from 'convex/server';
globalThis.__guestCalls=[];
export const useQuery=()=>({isMaintenance:false,websiteAiAvailable:true});
export const useMutation=()=>async()=>{};
export const useAction=ref=>async args=>{const name=getFunctionName(ref);globalThis.__guestCalls.push({name,message:args.message});if(name.endsWith(':start'))return{capability:'a'.repeat(64),expiresAt:Date.now()+3600000,consentVersion:'haki-website-ai-v2'};if(name.endsWith(':clear'))return{cleared:true};await new Promise(r=>setTimeout(r,700));const sw=location.search.includes('sw');return{status:'complete',reply:sw?'Hili ni jibu la majaribio.\\n\\nUnaweza kuendelea na swali lingine.':'This is a synthetic test reply.\\n\\nYou can ask a follow-up question.',cited:[]};};`;
await build({entryPoints:['scripts/test-support/website-browser-fixture.tsx'],outfile:path.join(temporary,'bundle.js'),bundle:true,platform:'browser',format:'iife',jsx:'automatic',tsconfig:'tsconfig.app.json',define:{'process.env.NODE_ENV':'"development"'},plugins:[{name:'mock-public-hooks',setup(b){b.onResolve({filter:/^convex\/react$/},()=>({path:'convex',namespace:'synthetic'}));b.onResolve({filter:/LanguageProvider$/},()=>({path:'language',namespace:'synthetic'}));b.onLoad({filter:/.*/,namespace:'synthetic'},args=>({contents:args.path==='convex'?convexMock:`export function useLanguage(){return{locale:location.search.includes('sw')?'sw':'en'}}`,loader:'js',resolveDir:root}));}}]});
const css=fs.readdirSync('dist/assets').find(file=>/^index-.*\.css$/.test(file));if(!css)throw Error('Build website CSS before browser acceptance');
fs.copyFileSync(path.join('dist/assets',css),path.join(temporary,'app.css'));
fs.writeFileSync(path.join(temporary,'fixture.html'),'<meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="app.css"><style>html,body,#root{margin:0;width:100%;height:100%}</style><div id="root"></div><script src="bundle.js"></script>');
const browser=spawn('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--disable-gpu','--no-first-run','--no-default-browser-check','--disable-background-networking','--disable-crash-reporter','--disable-breakpad','--allow-file-access-from-files','--host-resolver-rules=MAP * 0.0.0.0','--user-data-dir='+path.join(temporary,'profile'),'--remote-debugging-pipe'],{stdio:['ignore','ignore','ignore','pipe','pipe']});
let buffer='',next=0;const awaiting=new Map();
browser.stdio[4].on('data',data=>{buffer+=data;let index;while((index=buffer.indexOf('\0'))>=0){const raw=buffer.slice(0,index);buffer=buffer.slice(index+1);if(!raw)continue;const message=JSON.parse(raw),pending=awaiting.get(message.id);if(pending){awaiting.delete(message.id);message.error?pending.reject(Error(message.error.message)):pending.resolve(message.result);}}});
function send(method,params={},sessionId){return new Promise((resolve,reject)=>{const id=++next,timer=setTimeout(()=>{awaiting.delete(id);reject(Error('Browser command timed out'));},10000);awaiting.set(id,{resolve:value=>{clearTimeout(timer);resolve(value);},reject:error=>{clearTimeout(timer);reject(error);}});browser.stdio[3].write(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})})+'\0');});}
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
try{
 await send('Browser.getVersion');const {targetId}=await send('Target.createTarget',{url:'about:blank'}),{sessionId}=await send('Target.attachToTarget',{targetId,flatten:true});
 await send('Page.enable',{},sessionId);
 const evaluate=async expression=>{const response=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},sessionId);if(response.exceptionDetails)throw Error('Synthetic fixture evaluation failed: '+(response.exceptionDetails.exception?.description??response.exceptionDetails.text));return response.result.value;};
 const wait=async expression=>{for(let n=0;n<80;n++){if(await evaluate(expression))return;await pause(50);}throw Error('Expected synthetic UI state missing: '+expression+'; '+await evaluate(`document.body.innerText.slice(0,1000)`));};
 const key=async(key,modifiers=0)=>{await send('Input.dispatchKeyEvent',{type:'keyDown',key,code:key,modifiers,windowsVirtualKeyCode:key==='Tab'?9:key==='Enter'?13:27,...(key==='Enter'?{text:'\r',unmodifiedText:'\r'}:{})},sessionId);await send('Input.dispatchKeyEvent',{type:'keyUp',key,code:key,modifiers},sessionId);};
 const clickText=async text=>{assert.equal(await evaluate(`Boolean([...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(text)}))`),true);await evaluate(`[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===${JSON.stringify(text)}).focus()`);await pause(50);await key('Enter');};
 const typeQuestion=async text=>{await wait(`Boolean(document.querySelector('input:not(:disabled)'))`);await evaluate(`document.querySelector('input').focus()`);await send('Input.insertText',{text},sessionId);await key('Enter');};
 for(const scenario of [{locale:'en',width:320},{locale:'sw',width:375},{locale:'en',width:1024},{locale:'sw',width:1024}]){
  await send('Emulation.setDeviceMetricsOverride',{width:scenario.width,height:812,deviceScaleFactor:1,mobile:scenario.width<600},sessionId);
  await send('Page.navigate',{url:'file://'+temporary+'/fixture.html?route&'+scenario.locale},sessionId);await wait(`Boolean(document.querySelector('[role=alertdialog]'))`);
  const ax=await send('Accessibility.getFullAXTree',{},sessionId);const dialog=ax.nodes.find(node=>node.role?.value==='alertdialog');assert.ok(dialog?.name?.value);assert.ok(dialog?.description?.value);
  assert.equal(await evaluate(`document.querySelector('[role=alertdialog]').lang`),scenario.locale);
  for(let n=0;n<10;n++){await key('Tab',n>5?8:0);assert.equal(await evaluate(`Boolean(document.activeElement?.closest('[role=alertdialog]'))`),true);}
  await clickText(scenario.locale==='sw'?'Nakubali':'I Agree');await wait(`!document.querySelector('[role=alertdialog]')`);
  await typeQuestion(scenario.locale==='sw'?'Habari naitwa Asha':'Hi my name is Asha');await wait(`Boolean(document.querySelector('[role=status]'))`);
  assert.equal(await evaluate(`document.activeElement===document.querySelector('input') && document.querySelector('input').readOnly`),true);
  await wait(`!document.querySelector('[role=status]') && document.querySelector('[role=log]').innerText.includes(${JSON.stringify(scenario.locale==='sw'?'jibu la majaribio':'synthetic test reply')})`);
  await typeQuestion(scenario.locale==='sw'?'nipo kinodnoni':'I am in Kinondoni');await wait(`!document.querySelector('[role=status]') && globalThis.__guestCalls.filter(row=>row.name.endsWith(':ask')).length===2`);
  const semantics=await evaluate(`({logLabel:document.querySelector('[role=log]')?.getAttribute('aria-label'),live:document.querySelector('[role=log]')?.getAttribute('aria-live'),language:document.querySelector('[role=log]')?.closest('[lang]')?.lang,questions:globalThis.__guestCalls.filter(row=>row.name.endsWith(':ask')).length,overflow:document.documentElement.scrollWidth>innerWidth,unnamedVisibleButtons:[...document.querySelectorAll('button')].filter(b=>b.getBoundingClientRect().width&&!b.getAttribute('aria-label')&&!b.textContent.trim()).length})`);
  assert.equal(semantics.language,scenario.locale);assert.equal(semantics.live,'polite');assert.ok(semantics.logLabel);assert.equal(semantics.overflow,false);assert.equal(semantics.unnamedVisibleButtons,0);
  const clearSelector='button[aria-label='+JSON.stringify(scenario.locale==='sw'?'Futa mazungumzo':'Clear conversation')+']';
  await evaluate(`document.querySelector(${JSON.stringify(clearSelector)})?.click()`);
  await wait(`Boolean(document.querySelector('[role=alertdialog]'))`);assert.equal(await evaluate(`document.querySelector('[role=alertdialog]').lang`),scenario.locale);await key('Tab');assert.equal(await evaluate(`Boolean(document.activeElement?.closest('[role=alertdialog]'))`),true);
  await key('Escape');await wait(`!document.querySelector('[role=alertdialog]')`);assert.equal(await evaluate(`globalThis.__guestCalls.filter(row=>row.name.endsWith(':clear')).length`),0);
  results.push({...scenario,...semantics,consentNamedAndDescribed:true,dialogLanguageCorrect:true,tabAndShiftTabContained:true,enterSends:true,typingRetainsComposerFocus:true,escapeCancelsClear:true});
 }
 // Escape from initial consent must not create a session or send a message.
 await send('Page.navigate',{url:'file://'+temporary+'/fixture.html?route&en'},sessionId);await wait(`Boolean(document.querySelector('[role=alertdialog]'))`);await key('Escape');await wait(`!document.querySelector('[role=alertdialog]')`);assert.equal(await evaluate(`globalThis.__guestCalls.length`),0);
 const fingerprint=createHash('sha256').update(fs.readFileSync('src/components/shared/chatbot/LSFChatbot.tsx')).digest('hex');
 const output=`docs/launch/evidence/website-browser-acceptance-${startedAt.replace(/[:.]/g,'-')}.json`;
 fs.writeFileSync(output,JSON.stringify({startedAt,completedAt:new Date().toISOString(),mode:'synthetic_local_network_blocked',backendOrModelCalls:0,sourceSha256:fingerprint,results,escapeDeclinesConsentWithoutProcessing:true,limitations:['Mock replies do not establish real model language quality or hosted multi-turn behaviour.','Accessibility-tree/keyboard checks do not replace VoiceOver/TalkBack or representative-user acceptance.','No physical device or hosted website was tested.']},null,2)+'\n',{flag:'wx'});console.log(output);
 await send('Browser.close');
}catch(error){browser.kill('SIGTERM');throw error;}
finally{browser.kill('SIGTERM');await pause(200);fs.rmSync(temporary,{recursive:true,force:true,maxRetries:5,retryDelay:100});}

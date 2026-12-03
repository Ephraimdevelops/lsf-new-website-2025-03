import type {FunctionArgs,FunctionReturnType} from 'convex/server';
import type {api} from '../../../convex/_generated/api';
export {WEBSITE_AI_CONSENT as WEBSITE_CONSENT} from '../../../shared/websiteAiPolicy';
import {WEBSITE_AI_CONSENT as WEBSITE_CONSENT} from '../../../shared/websiteAiPolicy';
export const WEBSITE_SESSION_KEY='haki-website-ai-session-v1';
export const WEBSITE_CONSENT_KEY='haki-website-ai-consent-v1';
type Session={capability:string;expiresAt:number;consentVersion:typeof WEBSITE_CONSENT};
type StorageLike=Pick<Storage,'getItem'|'setItem'|'removeItem'>;
type Actions={start:(args:FunctionArgs<typeof api.websiteAi.start>)=>Promise<FunctionReturnType<typeof api.websiteAi.start>>;ask:(args:FunctionArgs<typeof api.websiteAi.ask>)=>Promise<FunctionReturnType<typeof api.websiteAi.ask>>;clear:(args:FunctionArgs<typeof api.websiteAi.clear>)=>Promise<FunctionReturnType<typeof api.websiteAi.clear>>};
export type WebsiteClientReply=(FunctionReturnType<typeof api.websiteAi.ask>|{status:'cancelled'|'expired'|'transport_error'|'consent_required'})&{recoveredQuestion?:string;unsentMessage?:string};
export function browserWebsiteStorage():StorageLike|undefined{try{return globalThis.sessionStorage;}catch{return undefined;}}
function read(storage?:StorageLike):Session|null{try{const row=JSON.parse(storage?.getItem(WEBSITE_SESSION_KEY)??'null');return row&&/^[a-f0-9]{64}$/.test(row.capability)&&Number.isFinite(row.expiresAt)&&row.consentVersion===WEBSITE_CONSENT?row:null;}catch{return null;}}
export function hasWebsiteConsent(storage=browserWebsiteStorage()){try{return storage?.getItem(WEBSITE_CONSENT_KEY)===WEBSITE_CONSENT;}catch{return false;}}
export function saveWebsiteConsent(storage=browserWebsiteStorage()){try{storage?.setItem(WEBSITE_CONSENT_KEY,WEBSITE_CONSENT);}catch{/* This tab can still keep explicit consent in memory. */}}
export function removeWebsiteConsent(storage=browserWebsiteStorage()){try{storage?.removeItem(WEBSITE_CONSENT_KEY);}catch{/* No access to browser storage. */}}
/** A guest capability stays inside this coordinator and session storage, never URLs or analytics. */
export class WebsiteChatClient{
 private session:Session|null;
 private cleanupSession:Session|null=null;
 private starting:Promise<Session>|null=null;
 private attempt:{key:string;requestId:string;message:string;locale:'en'|'sw'}|null=null;
 private epoch=0;
 private busy=false;
 private clearing=false;
 private disposed=false;
 constructor(private actions:Actions,private storage:StorageLike|undefined=browserWebsiteStorage(),private makeId=()=>crypto.randomUUID()){this.session=read(storage);}
 activate(){this.disposed=false;}
 dispose(){this.disposed=true;this.epoch++;this.busy=false;}
 get hasSession(){return Boolean(this.session||this.starting);}
 get needsCleanup(){return Boolean(this.cleanupSession);}
 get expiresAt(){return this.session?.expiresAt??null;}
 private drop(keepForCleanup=false){this.cleanupSession=keepForCleanup?this.session:null;this.session=null;this.attempt=null;try{this.storage?.removeItem(WEBSITE_SESSION_KEY);}catch{}removeWebsiteConsent(this.storage);}
 private async ensureSession(locale:'en'|'sw'){
  if(this.session)return this.session;
  if(!this.starting)this.starting=this.actions.start({locale,consentVersion:WEBSITE_CONSENT}).then(row=>{
   if(!/^[a-f0-9]{64}$/.test(row.capability)||!Number.isFinite(row.expiresAt)||row.consentVersion!==WEBSITE_CONSENT)throw new Error('Invalid website session.');
   const session={...row,consentVersion:WEBSITE_CONSENT};
   if(!this.disposed&&!this.clearing){this.session=session;try{this.storage?.setItem(WEBSITE_SESSION_KEY,JSON.stringify(session));}catch{}}
   return session;
  }).finally(()=>{this.starting=null;});
  return this.starting;
 }
 async send(message:string,locale:'en'|'sw',consented:boolean):Promise<WebsiteClientReply>{
  if(!consented)return{status:'consent_required'};
  if(this.disposed)return{status:'cancelled'};
  if(this.cleanupSession)return{status:'expired'};
  if(this.busy||this.clearing)return{status:'busy'};
  const text=message.trim();if(!text||text.length>2000)return{status:'failed'};
  const epoch=this.epoch;this.busy=true;
  try{
   const session=await this.ensureSession(locale);if(this.disposed||epoch!==this.epoch)return{status:'cancelled'};
   const key=JSON.stringify([text,locale]);
   this.attempt??={key,requestId:this.makeId(),message:text,locale};
   const attempt=this.attempt,recovering=attempt.key!==key;
   const result=await this.actions.ask({capability:session.capability,requestId:attempt.requestId,message:attempt.message,locale:attempt.locale,consentVersion:WEBSITE_CONSENT});
   if(this.disposed||epoch!==this.epoch)return{status:'cancelled'};
   if(result.status==='complete'||result.status==='failed')this.attempt=null;
   if(result.status==='complete'&&result.ended)this.drop();
   return recovering?{...result,recoveredQuestion:attempt.message,unsentMessage:text}:result;
  }catch(error){
   if(this.disposed||epoch!==this.epoch)return{status:'cancelled'};
   const code=(error as {data?:{code?:unknown}})?.data?.code;
   if(code==='WEBSITE_SESSION_ENDED'){this.drop(true);return{status:'expired'};}
   return{status:'transport_error'};
  }finally{if(epoch===this.epoch)this.busy=false;}
 }
 async clear():Promise<{status:'cleared'|'transport_error'}>{
  if(this.clearing)return{status:'transport_error'};
  this.clearing=true;this.epoch++;this.busy=false;
  try{
   const cleanupOnly=Boolean(this.cleanupSession)&&!this.session;
   let session=this.session??this.cleanupSession;
   if(!session&&this.starting){try{session=await this.starting;}catch{/* No message was sent if start did not return a capability. */}}
   if(session){if(cleanupOnly)this.cleanupSession=session;else this.session=session;try{this.storage?.setItem(WEBSITE_SESSION_KEY,JSON.stringify(session));}catch{}await this.actions.clear({capability:session.capability});}
   this.drop();return{status:'cleared'};
  }catch{return{status:'transport_error'};}
  finally{this.clearing=false;}
 }
}

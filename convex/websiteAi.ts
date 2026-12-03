"use node";
import {createHash,randomBytes} from 'node:crypto';
import OpenAI from 'openai';
import {v} from 'convex/values';
import {action} from './_generated/server';
import {internal} from './_generated/api';
import {normalizeText} from './lib/security';
import {websiteSessionConfig,WEBSITE_AI_CONSENT} from './lib/websiteSession';
import {websiteBoundaryReply} from "./lib/websiteBoundary";
import {asksToForget} from './lib/conversationState';
import {meteredAi} from './lib/meteredAi';
import {makeSocialTools} from './lib/socialPublicTools';
import {runSocialConversation,socialConversationMessages,SOCIAL_RESPONSE_FORMAT} from './lib/socialConversation';
function hashWebsiteCapability(capability:string){if(!/^[a-f0-9]{64}$/.test(capability))throw new Error('Website conversation is unavailable.');return createHash('sha256').update(capability).digest('hex');}
const locale=v.union(v.literal('en'),v.literal('sw'));
type WebsiteReply={status:'complete';reply:string;ended?:boolean;cited:Array<{id:string;kind:string;title:string;url?:string;phone?:string;revision?:string}>}|{status:'pending'|'busy'|'failed'};
export const start=action({args:{consentVersion:v.literal(WEBSITE_AI_CONSENT),locale},handler:async(ctx,args):Promise<{capability:string;expiresAt:number;consentVersion:string}>=>{
 websiteSessionConfig();
 const capability=randomBytes(32).toString('hex');
 const session=await ctx.runMutation(internal.websiteSessions.create,{capabilityHash:hashWebsiteCapability(capability),locale:args.locale,consentVersion:args.consentVersion});
 return{capability,...session};
}});
export const ask=action({args:{capability:v.string(),requestId:v.string(),message:v.string(),locale,consentVersion:v.literal(WEBSITE_AI_CONSENT)},handler:async(ctx,args):Promise<WebsiteReply>=>{
 websiteSessionConfig();
 const capabilityHash=hashWebsiteCapability(args.capability),question=normalizeText(args.message,'Message',2000);
 const payloadHash=createHash('sha256').update(JSON.stringify([question,args.locale,args.consentVersion])).digest('hex');
 const claimed=await ctx.runMutation(internal.websiteSessions.claim,{capabilityHash,requestId:args.requestId,payloadHash,question,locale:args.locale});
 if(claimed.status!=='claimed')return claimed;
 const turnId=claimed.turnId;
 try{
  const boundary=websiteBoundaryReply(question,args.locale);
  if(boundary){
   if(boundary.end){await ctx.runMutation(internal.websiteSessions.clear,{capabilityHash});return{status:'complete',reply:boundary.reply,cited:[],ended:true};}
   return await ctx.runMutation(internal.websiteSessions.finish,{turnId,reply:boundary.reply,locale:args.locale,legal:false,references:[],cited:[]});
  }
  if(asksToForget(question)){
   await ctx.runMutation(internal.websiteSessions.forgetMemory,{turnId});
   return await ctx.runMutation(internal.websiteSessions.finish,{turnId,reply:args.locale==='sw'?'Nimefuta kumbukumbu za mazungumzo haya. Unaweza kuanza swali jipya.':'I’ve cleared this conversation’s memory. You can start a new question.',locale:args.locale,legal:false,references:[],cited:[]});
  }
  await ctx.runMutation(internal.aiCorrections.captureFeedback,{websiteTurnId:turnId});
  const [context,prompt,corrections]=await Promise.all([ctx.runQuery(internal.websiteSessions.context,{turnId}),ctx.runQuery(internal.sara.getApprovedPromptInternal,{}),ctx.runQuery(internal.aiCorrections.getState,{websiteTurnId:turnId})]);
  const {messages,locale:replyLocale,brief}=socialConversationMessages(context.question,context.history,prompt?.prompt,context.facts,undefined,{locale:context.locale,corrections});
  messages.push({role:'system',content:'This is a temporary public website chat. You cannot access private case records, profiles, documents or social conversations, send referrals, submit requests or book appointments. Direct private actions to the signed-in Haki Yangu app. A request for a human has NOT been delivered to staff: explain how to use Find Help or the app support request. Do not claim a handover, connection or saved permanent profile. Session memory expires; it is not linked to a person’s other channels.'});
  const ai=new OpenAI({apiKey:process.env.OPENAI_API_KEY,timeout:20000,maxRetries:0}),model=process.env.SAADA_CHAT_MODEL||'gpt-4o';
  const result=await runSocialConversation({messages,locale:replyLocale,brief,
   create:(turns,tools,remainingMs)=>meteredAi(ctx,{websiteTurnId:turnId,feature:'website_reply',model,input:{messages:turns,tools},maxOutputTokens:900},()=>ai.chat.completions.create({model,messages:turns,max_completion_tokens:900,response_format:SOCIAL_RESPONSE_FORMAT,store:false,...(tools.length?{tools,tool_choice:'auto' as const}:{})},{timeout:Math.min(20000,remainingMs)})),
   execute:makeSocialTools(ctx,{ai,locale:replyLocale,websiteTurnId:turnId,fixtureHistory:context.history,currentQuestion:context.question,excludedIds:corrections.excludedIds})
  });
  const unsupported=result.missingEvidence,unsolicitedHandoff=result.kind==='handoff'||result.escalate;
  const deliveredReply=unsupported?(replyLocale==='sw'?'Sijaweza kuthibitisha kanuni hiyo ya kisheria. Ninaweza kukusaidia kupanga maelezo ya kilichotokea au kuandaa maswali tunapoihakiki.':'I couldn’t verify that legal rule. I can help you organise the facts or prepare questions while we check it.'):unsolicitedHandoff?(replyLocale==='sw'?'Sijawasiliana na mhudumu. Ninaweza kuendelea kukusaidia hapa; ni sehemu gani ungependa nieleze vizuri?':'I haven’t contacted a staff member. I can keep helping here; which part would you like me to explain?'):result.reply;
  return await ctx.runMutation(internal.websiteSessions.finish,{turnId,reply:deliveredReply,locale:replyLocale,legal:unsupported||unsolicitedHandoff?false:result.legal||result.kind==='legal',references:unsupported||unsolicitedHandoff?[]:result.evidenceReferences,cited:unsupported||unsolicitedHandoff?[]:result.cited.slice(0,10)});
 }catch{
  await ctx.runMutation(internal.websiteSessions.fail,{turnId});return{status:'failed' as const};
 }
}});
export const clear=action({args:{capability:v.string()},handler:async(ctx,args):Promise<{cleared:boolean}>=>ctx.runMutation(internal.websiteSessions.clear,{capabilityHash:hashWebsiteCapability(args.capability)})});

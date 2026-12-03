import {internal} from "./_generated/api";
import {internalMutation,internalQuery} from './_generated/server';
import type {MutationCtx} from './_generated/server';
import type {Doc} from './_generated/dataModel';
import {ConvexError,v} from 'convex/values';
import {websiteSessionConfig,requireWebsiteTurn,WEBSITE_AI_CONSENT} from './lib/websiteSession';
import {enforceRateLimit} from './lib/rateLimits';
import {answerEvidenceDelivery,answerEvidenceChangedReply} from './lib/answerEvidenceDelivery';
import {recordShownReferences} from './lib/aiCorrections';
import {groundedFact,asksToForget} from './lib/conversationState';
const reference=v.object({id:v.string(),kind:v.string(),phone:v.optional(v.string()),revision:v.optional(v.string())});
const cited=v.object({id:v.string(),kind:v.string(),title:v.string(),url:v.optional(v.string()),phone:v.optional(v.string()),revision:v.optional(v.string())});
async function active(ctx:MutationCtx,hash:string){
 websiteSessionConfig();
 const session=await ctx.db.query('website_ai_sessions').withIndex('by_capability',q=>q.eq('capabilityHash',hash)).unique();
 if(!session||session.revoked||session.expiresAt<=Date.now()||session.consentVersion!==WEBSITE_AI_CONSENT)throw new ConvexError({code:'WEBSITE_SESSION_ENDED',message:'Website conversation is unavailable. Start a new conversation.'});
 const config=await ctx.db.query('sara_config').withIndex('by_key',q=>q.eq('key','system_status')).unique();if(config?.value==='maintenance')throw new Error('Haki Yangu AI is temporarily paused.');
 return session;
}
export const create=internalMutation({args:{capabilityHash:v.string(),locale:v.union(v.literal('en'),v.literal('sw')),consentVersion:v.literal('haki-website-ai-v2')},handler:async(ctx,args)=>{
 const config=websiteSessionConfig();if(args.consentVersion!==WEBSITE_AI_CONSENT)throw new Error('Current AI consent is required.');if(!/^[a-f0-9]{64}$/.test(args.capabilityHash))throw new Error('Invalid conversation capability.');
 const status=await ctx.db.query('sara_config').withIndex('by_key',q=>q.eq('key','system_status')).unique();if(status?.value==='maintenance')throw new Error('Haki Yangu AI is temporarily paused.');
 await enforceRateLimit(ctx,'website-ai:start-minute',20,60000);await enforceRateLimit(ctx,'website-ai:start-day',100,86400000);
 if(await ctx.db.query('website_ai_sessions').withIndex('by_capability',q=>q.eq('capabilityHash',args.capabilityHash)).unique())throw new Error('Conversation capability already exists.');
 const now=Date.now();await ctx.db.insert('website_ai_sessions',{...args,createdAt:now,expiresAt:now+config.retentionMs,revoked:false,turnCount:0,facts:{}});
 return{expiresAt:now+config.retentionMs,consentVersion:WEBSITE_AI_CONSENT};
}});
export const claim=internalMutation({args:{capabilityHash:v.string(),requestId:v.string(),payloadHash:v.string(),question:v.string(),locale:v.union(v.literal('en'),v.literal('sw'))},handler:async(ctx,args)=>{
 const session=await active(ctx,args.capabilityHash);
 if(!/^[A-Za-z0-9_-]{8,100}$/.test(args.requestId)||!/^[a-f0-9]{64}$/.test(args.payloadHash)||!args.question.trim()||args.question.length>2000)throw new Error('Invalid website question.');
 const prior=await ctx.db.query('website_ai_turns').withIndex('by_session_request',q=>q.eq('sessionId',session._id).eq('requestId',args.requestId)).unique();
 if(prior){
  if(prior.payloadHash!==args.payloadHash)throw new Error('The retry must match the original question.');
  if(prior.status==='complete'){
   const evidence=await answerEvidenceDelivery(ctx,{scope:'website:'+session._id,references:prior.references??[],requireLegal:prior.legal});
   return{status:'complete' as const,reply:evidence.blocked?answerEvidenceChangedReply(prior.locale,evidence.reason):prior.answer??'',cited:evidence.blocked?[]:prior.cited??[]};
  }
  if(prior.status==='processing'&&Date.now()-prior.createdAt<90000)return{status:'pending' as const};
  if(prior.status==='processing'){await ctx.db.patch(prior._id,{status:'failed'});if(session.activeTurnId===prior._id)await ctx.db.patch(session._id,{activeTurnId:undefined});}
  return{status:'failed' as const};
 }
 if(session.activeTurnId){const busy=await ctx.db.get(session.activeTurnId);if(busy?.status==='processing'&&Date.now()-busy.createdAt<90000)return{status:'busy' as const};if(busy?.status==='processing')await ctx.db.patch(busy._id,{status:'failed'});}
 if(session.turnCount>=20)throw new Error('This conversation has reached its message limit. Start a new conversation.');
 await enforceRateLimit(ctx,'website-ai:minute',20,60000);await enforceRateLimit(ctx,'website-ai:day',100,86400000);
 const turnId=await ctx.db.insert('website_ai_turns',{sessionId:session._id,requestId:args.requestId,payloadHash:args.payloadHash,question:args.question,locale:args.locale,status:'processing',createdAt:Date.now()});
 await ctx.db.patch(session._id,{activeTurnId:turnId,turnCount:session.turnCount+1});
 return{status:'claimed' as const,turnId};
}});
export const context=internalQuery({args:{turnId:v.id('website_ai_turns')},handler:async(ctx,args)=>{
 const {session,turn}=await requireWebsiteTurn(ctx,args.turnId);
 const rows=await ctx.db.query('website_ai_turns').withIndex('by_session',q=>q.eq('sessionId',session._id)).order('desc').take(20);
 const history=rows.filter(row=>row._id!==turn._id&&row.status==='complete').slice(0,10).reverse().map(row=>({question:row.question,answer:row.answer}));
 return{question:turn.question,history,facts:session.facts,locale:session.locale};
}});
export const finish=internalMutation({args:{turnId:v.id('website_ai_turns'),reply:v.string(),locale:v.union(v.literal('en'),v.literal('sw')),legal:v.boolean(),references:v.array(reference),cited:v.array(cited)},handler:async(ctx,args)=>{
 const {turn,session}=await requireWebsiteTurn(ctx,args.turnId);
 if(!args.reply.trim()||args.reply.length>1800||args.references.length>30||args.cited.length>10)throw new Error('Website answer exceeds its delivery bounds.');
 if(args.cited.some(ref=>!args.references.some(evidence=>evidence.id===ref.id&&evidence.kind===ref.kind)))throw new Error('Website citations lack matching retrieved evidence.');
 const scope='website:'+session._id,evidence=await answerEvidenceDelivery(ctx,{scope,references:args.references,requireLegal:args.legal});
 const reply=evidence.blocked?answerEvidenceChangedReply(args.locale,evidence.reason):args.reply,visible=evidence.blocked?[]:args.cited;
 await ctx.db.patch(turn._id,{status:'complete',answer:reply,locale:args.locale,legal:evidence.blocked?false:args.legal,references:evidence.blocked?[]:args.references,cited:visible});
 await ctx.db.patch(session._id,{activeTurnId:undefined,locale:args.locale});
 await recordShownReferences(ctx,scope,visible,String(turn._id));
 return{status:'complete' as const,reply,cited:visible};
}});
export const fail=internalMutation({args:{turnId:v.id('website_ai_turns')},handler:async(ctx,args)=>{
 const turn=await ctx.db.get(args.turnId);if(!turn||turn.status!=='processing')return;
 await ctx.db.patch(turn._id,{status:'failed'});const session=await ctx.db.get(turn.sessionId);if(session?.activeTurnId===turn._id)await ctx.db.patch(session._id,{activeTurnId:undefined});
}});
export const remember=internalMutation({args:{turnId:v.id('website_ai_turns'),field:v.string(),value:v.string()},handler:async(ctx,args)=>{
 const {turn,session}=await requireWebsiteTurn(ctx,args.turnId),fact=groundedFact(args.field,args.value,turn.question);
 await ctx.db.patch(session._id,{facts:{...session.facts,[fact.field]:fact.value}});return{remembered:true,scope:'This temporary website conversation only.',...fact};
}});
export const forgetMemory=internalMutation({args:{turnId:v.id('website_ai_turns')},handler:async(ctx,args)=>{
 const {turn,session}=await requireWebsiteTurn(ctx,args.turnId);if(!asksToForget(turn.question))throw new Error('An explicit forget request is required.');
 const rows=await ctx.db.query('website_ai_turns').withIndex('by_session',q=>q.eq('sessionId',session._id)).collect();for(const row of rows)if(row._id!==turn._id)await ctx.db.patch(row._id,{status:'failed',question:'[Conversation memory cleared]',answer:undefined,references:undefined,cited:undefined,legal:undefined});
 await ctx.db.patch(turn._id,{question:'[Conversation memory cleared]'});await ctx.db.patch(session._id,{facts:{}});return{forgotten:true,scope:'This website conversation only.'};
}});
async function erase(ctx:MutationCtx,session:Doc<'website_ai_sessions'>){
 const turns=await ctx.db.query('website_ai_turns').withIndex('by_session',q=>q.eq('sessionId',session._id)).collect();for(const row of turns)await ctx.db.delete(row._id);
 const scope='website:'+session._id;for(const table of ['ai_reference_exposures','ai_information_reports'] as const){const rows=await ctx.db.query(table).withIndex('by_scope',q=>q.eq('scope',scope)).collect();for(const row of rows)await ctx.db.delete(row._id);}
 await ctx.db.patch(session._id,{revoked:true,activeTurnId:undefined,facts:{}});
}
export const clear=internalMutation({args:{capabilityHash:v.string()},handler:async(ctx,args)=>{
 // Cleanup remains possible while AI is disabled or over budget.
 const session=await ctx.db.query('website_ai_sessions').withIndex('by_capability',q=>q.eq('capabilityHash',args.capabilityHash)).unique();if(session)await erase(ctx,session);return{cleared:true};
}});
export const purge=internalMutation({args:{},handler:async(ctx):Promise<{removed:number}>=>{
 const rows=await ctx.db.query('website_ai_sessions').withIndex('by_expiry',q=>q.lte('expiresAt',Date.now())).take(5);for(const session of rows){await erase(ctx,session);await ctx.db.delete(session._id);}if(rows.length===5)await ctx.scheduler.runAfter(0,internal.websiteSessions.purge,{});return{removed:rows.length};
}});

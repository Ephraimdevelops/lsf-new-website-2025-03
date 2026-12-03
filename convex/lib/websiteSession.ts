import type {Id} from '../_generated/dataModel';
import type {MutationCtx,QueryCtx} from '../_generated/server';
import {monthlyLimitMicroUsd} from './aiPricing';
import {WEBSITE_AI_CONSENT,WEBSITE_AI_RETENTION_MINUTES,WEBSITE_AI_GUEST_LIMIT_MICRO_USD} from '../../shared/websiteAiPolicy';
export {WEBSITE_AI_CONSENT};
export function websiteSessionConfig(){
 if(process.env.WEBSITE_AI_ENABLED!=='true')throw new Error('Website AI is not enabled.');
 const minutes=Number(process.env.WEBSITE_AI_RETENTION_MINUTES);
 if(minutes!==WEBSITE_AI_RETENTION_MINUTES)throw new Error('The approved 60-minute website conversation lifetime is required.');
 const limit=monthlyLimitMicroUsd(process.env.SAADA_MONTHLY_BUDGET_USD);
 if(limit===null||limit<=0)throw new Error('Website AI requires an enforcing spending limit.');
 const guestLimitMicroUsd=monthlyLimitMicroUsd(process.env.WEBSITE_AI_MONTHLY_BUDGET_USD);
 if(guestLimitMicroUsd===null||guestLimitMicroUsd<=0||guestLimitMicroUsd>WEBSITE_AI_GUEST_LIMIT_MICRO_USD||guestLimitMicroUsd>=limit)throw new Error('An approved guest allowance up to $1 and below the shared budget is required.');
 return{retentionMs:minutes*60*1000,guestLimitMicroUsd};
}
export async function requireWebsiteTurn(ctx:Pick<QueryCtx|MutationCtx,'db'>,turnId:Id<'website_ai_turns'>){
 websiteSessionConfig();
 const turn=await ctx.db.get(turnId),session=turn?await ctx.db.get(turn.sessionId):null;
 if(!turn||!session||session.revoked||session.expiresAt<=Date.now()||session.consentVersion!==WEBSITE_AI_CONSENT||turn.status!=='processing'||session.activeTurnId!==turn._id)throw new Error('Website conversation is unavailable.');
 const config=await ctx.db.query('sara_config').withIndex('by_key',q=>q.eq('key','system_status')).unique();
 if(config?.value==='maintenance')throw new Error('Haki Yangu AI is temporarily paused.');
 return{turn,session};
}

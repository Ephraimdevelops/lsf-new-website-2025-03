import {action} from './_generated/server';
import {v} from 'convex/values';
/** Cached-client compatibility only: no forwarding, model call, storage or message echo. */
export const sendMessage=action({args:{message:v.string(),threadId:v.optional(v.string()),language:v.union(v.literal('swahili'),v.literal('english'))},handler:async(_ctx,args)=>({
 retired:true,
 message:args.language==='swahili'?'Tafadhali pakia ukurasa huu upya ili kutumia Haki Yangu AI iliyosasishwa. Unaweza pia kutumia Tafuta Msaada.':'Please refresh this page to use the updated Haki Yangu AI. You can also use Find Help.',
})});

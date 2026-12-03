"use node";
import {metaMessagingHost} from './lib/metaMessaging';
import {internalAction,type ActionCtx} from './_generated/server';
import type {Id} from './_generated/dataModel';
import {v} from 'convex/values';
import {api,internal} from './_generated/api';
import OpenAI from 'openai';
import {meteredAi} from './lib/meteredAi';
import {makeSocialTools} from './lib/socialPublicTools';
import {replyEscalation} from './lib/socialTriage';
import {SOCIAL_PROMPT_VERSION,runSocialConversation,socialConversationMessages,SOCIAL_RESPONSE_FORMAT} from './lib/socialConversation';

export const draft=internalAction({args:{id:v.id('social_messages')},handler:async(ctx,{id})=>{
 try{
  const row=await ctx.runQuery(internal.socialMessaging.get,{id});
  if(row?.status!=='drafting'||(!row.consentConfirmedBy&&!await ctx.runQuery(internal.socialMessaging.hasConsent,{id})))return;
  await showTyping(ctx,id);
  await ctx.runMutation(internal.aiCorrections.captureFeedback,{socialMessageId:id});
  const [history,approvedPrompt,memory,corrections]=await Promise.all([ctx.runQuery(internal.socialMessaging.history,{id}),ctx.runQuery(internal.sara.getApprovedPromptInternal,{}),ctx.runQuery(internal.conversationMemory.socialInternal,{id}),ctx.runQuery(internal.aiCorrections.getState,{socialMessageId:id})]);
  const {messages,locale,brief}=socialConversationMessages(row.transcribedText??row.text,history,approvedPrompt?.prompt,memory?.facts,row.transcribedText?row.transcriptionLocale:undefined,{locale:row.replyLocale,brief:row.briefReply,corrections});
  const ai=new OpenAI({apiKey:process.env.OPENAI_API_KEY,timeout:20000,maxRetries:0});
  const model=process.env.SAADA_CHAT_MODEL||'gpt-4o';
  const fallbackModel='gpt-4o-mini';
  const result=await runSocialConversation({messages,locale,brief,
   create:async(turns,tools,remainingMs)=>{
    const callWith=(m:string)=>meteredAi(ctx,{socialMessageId:id,feature:'social_draft',model:m,input:{messages:turns,tools},maxOutputTokens:1200},()=>ai.chat.completions.create({model:m,messages:turns,max_completion_tokens:1200,response_format:SOCIAL_RESPONSE_FORMAT,store:false,...(tools.length?{tools,tool_choice:'auto' as const}:{})},{timeout:Math.min(25000,remainingMs)}));
    try{
     return await callWith(model);
    }catch(err){
     const st=typeof err==='object'&&err!==null&&'status' in err?Number(err.status):0;
     if(st===429&&model!==fallbackModel&&remainingMs>4000){
      return await callWith(fallbackModel);
     }
     throw err;
    }
   },
   execute:makeSocialTools(ctx,{ai,locale,id,excludedIds:corrections?.excludedIds??[]})
  });
  const escalation=replyEscalation(result,{legal:result.legal,directory:result.directory,priorReplies:history.filter(x=>x.answer).length,consecutiveClarifications:(()=>{let count=0;for(const turn of [...history].reverse()){if(!turn.answer)continue;if(turn.kind!=='clarification')break;count++;}return count;})()});
  const urls=result.cited.filter(x=>x.url&&/^https?:\/\//.test(x.url)).slice(0,2);
  // Keep replies conversational without appending a noisy Source/Chanzo footer;
  // validated references and URLs are still recorded on the message for audit.
  if(result.reply.length>1700)throw new Error('Social answer exceeds delivery budget');
  await ctx.runMutation(internal.socialMessaging.finishDraft,{id,text:result.reply,kind:result.kind,...(escalation?{escalate:escalation}:{}),tools:result.usedTools,sources:urls.map(x=>x.url!),promptVersion:SOCIAL_PROMPT_VERSION,evidenceReferences:result.evidenceReferences,references:result.cited.map(x=>({id:x.id,title:x.title,kind:x.kind,...(x.url?{url:x.url}:{}),...(x.phone?{phone:x.phone}:{}),...(x.revision?{revision:x.revision}:{})}))});
 }catch(error){
  // Operational category only: never store provider bodies, credentials or DM text.
  const message=error instanceof Error?error.message:'';
  const status=typeof error==='object'&&error!==null&&'status' in error?Number(error.status):0;
  const code=status===429?'provider_rate_limit':status===401?'provider_auth':status>=400?'provider_error':/timeout|timed out/i.test(message)?'timeout':/delivery budget/i.test(message)?'answer_too_long':/budget|limit.*cost|spend/i.test(message)?'budget':/JSON|Unexpected token|Unterminated/i.test(message)?'response_format':/tool limit|Too many social tools/i.test(message)?'tool_limit':/Invalid social answer/i.test(message)?'invalid_answer_'+(/Invalid social answer: ([a-z_]+)/i.exec(message)?.[1]??'unknown'):'processing_error';
  await ctx.runMutation(internal.socialMessaging.finishDraft,{id,escalate:'processing_'+code});
 }
}});
export const send=internalAction({args:{id:v.id('social_messages')},handler:async(ctx,{id})=>{
 if(process.env.META_MESSAGING_ENABLED!=='true')return;
 const row=await ctx.runMutation(internal.socialMessaging.claimSend,{id});if(!row)return;
 let outboundId:string|undefined;
 try{
  const version=process.env.META_GRAPH_VERSION;if(!version||!/^v\d+\.\d+$/.test(version))throw new Error('Missing Graph version');
  const instagram=row.channel==='instagram'?await ctx.runQuery(internal.metaInstagram.credentials,{}):null;
  const token=row.channel==='whatsapp'?process.env.META_WHATSAPP_TOKEN:row.channel==='instagram'?(instagram?.token??process.env.META_INSTAGRAM_TOKEN):process.env.META_PAGE_TOKEN;
  const expected=row.channel==='whatsapp'?process.env.META_WHATSAPP_PHONE_ID:row.channel==='instagram'?(instagram?.accountId??process.env.META_INSTAGRAM_ID):process.env.META_PAGE_ID;
  if(!token||expected!==row.account)throw new Error('Channel not configured');
  const payload=row.channel==='whatsapp'?{messaging_product:'whatsapp',to:row.sender,type:'text',text:{body:row.approvedText}}:{recipient:{id:row.sender},message:{text:row.approvedText},...(row.channel==='messenger'?{messaging_type:'RESPONSE'}:{})};
  const host=metaMessagingHost(row.channel,instagram?.authMode??process.env.META_INSTAGRAM_AUTH_MODE);
  const response=await fetch(`https://${host}/${version}/${row.account}/messages`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
  const body=await response.json();if(response.ok)outboundId=body.messages?.[0]?.id??body.message_id;
 }catch{/* Never log message bodies or credentials. An uncertain send must not be replayed. */}
 await ctx.runMutation(internal.socialMessaging.finishSend,{id,...(outboundId?{outboundId}:{})});
}});

// Native activity indications, never artificial waiting or simulated streamed words.
// WhatsApp also marks the triggering message read and expires its indicator itself.
// Official Meta collection: https://www.postman.com/meta/whatsapp-business-platform/request/lhf0duq/send-typing-indicator-and-read-receipt
async function showTyping(ctx:ActionCtx,id:Id<'social_messages'>){
 if(process.env.META_MESSAGING_ENABLED!=='true')return;
 try{
  const row=await ctx.runMutation(internal.socialMessaging.claimTyping,{id});if(!row)return;
  const version=process.env.META_GRAPH_VERSION;if(!version||!/^v\d+\.\d+$/.test(version))return;
  const whatsapp=row.channel==='whatsapp';
  const token=whatsapp?process.env.META_WHATSAPP_TOKEN:process.env.META_PAGE_TOKEN;
  const account=whatsapp?process.env.META_WHATSAPP_PHONE_ID:process.env.META_PAGE_ID;
  if(!token||account!==row.account)return;
  const payload=whatsapp?{messaging_product:'whatsapp',status:'read',message_id:row.eventId,typing_indicator:{type:'text'}}:{recipient:{id:row.sender},sender_action:'typing_on'};
  await fetch(`https://graph.facebook.com/${version}/${account}/messages`,{method:'POST',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:JSON.stringify(payload),signal:AbortSignal.timeout(2000)});
 }catch{/* Activity indication failure must never prevent an answer. */}
}

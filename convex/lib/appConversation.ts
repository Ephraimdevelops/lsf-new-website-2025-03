import { CONVERSATION_KINDS, conversationEvidenceChecks, type ConversationAnswer } from './conversationContract';
import {formatHakiReply} from './saadaVoice';
export function validatedAppReply(raw:string,options:{sources:ReadonlyArray<{id:string;kind:string}>;needsLegal:boolean;question:string;brief?:boolean;personalEvidence?:boolean;requiresReportEvidence?:boolean;reportSourceIds?:string[]}):string|null{
 let answer:ConversationAnswer;
 try{answer=JSON.parse(raw);}catch{return null;}
 const sources=new Map(options.sources.map(source=>[source.id,source]));
 if(typeof answer?.reply!=='string'||!answer.reply.trim()||answer.reply.length>12000||!CONVERSATION_KINDS.includes(answer.kind as typeof CONVERSATION_KINDS[number])||typeof answer.escalate!=='boolean'||!Array.isArray(answer.sourceIds)||answer.sourceIds.some(id=>typeof id!=='string'||!sources.has(id)))return null;
 if(/::(?:PARALEGAL|SERVICE|ACTION)_CARD/i.test(answer.reply))return null;
 if(/\b(?:I(?:['’]ve| have)? (?:sent|submitted|booked|assigned)|nime(?:tuma|wasilisha|panga miadi))\b/i.test(answer.reply))return null;
 const cited=answer.sourceIds.map(id=>sources.get(id)!);
 if((answer.kind==='information'||answer.kind==='directory')&&!cited.length&&!options.personalEvidence)return null;
 if(options.requiresReportEvidence&&answer.kind==='information'&&!answer.sourceIds.some(id=>options.reportSourceIds?.includes(id)))return null;
 const directions=/\b(?:nafikaje|nifikaje|nitafikaje|nafika|nawezaje kufika|ninafikaje|directions|how (?:do i|can i|to) get|which bus)\b/i.test(options.question);
 if(conversationEvidenceChecks(answer,cited,options.needsLegal,directions).missingEvidence)return null;
 if(options.brief&&answer.reply.trim().split(/\s+/).length>65)return null;
 // Model-owned links/footers are not authoritative; source cards/links are server-owned.
 const reply=answer.reply.replace(/(?:^|\s)(?:chanzo|vyanzo|sources?)\s*:[\s\S]*$/i,'').replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g,'$1').replace(/https?:\/\/\S+/g,'').replace(/\*\*/g,'').trim();
 return reply?formatHakiReply(reply):null;
}

export function appReplyRepairInstruction(raw:string,sources:ReadonlyArray<{id:string;kind:string}>):string|undefined{
 let answer:ConversationAnswer;try{answer=JSON.parse(raw);}catch{return undefined;}
 if(typeof answer?.reply!=='string'||!Array.isArray(answer.sourceIds)||/::(?:PARALEGAL|SERVICE|ACTION)_CARD/i.test(answer.reply)||/\b(?:I(?:['’]ve| have)? (?:sent|submitted|booked|assigned)|nime(?:tuma|wasilisha|panga miadi))\b/i.test(answer.reply))return undefined;
 return 'The answer was not accepted. Answer the latest question using its existing conversation context, not a new generic template. If the person asks for only a phone number or a simpler answer, give only that supported detail in one or two sentences. Return the required JSON. Source IDs available THIS TURN: '+JSON.stringify(sources)+'. If you need an earlier contact, call find_paralegals/find_services again with the already stated location; never switch to a different office without explaining the gap. Published directory contacts use kind information and their published sourceIds, not kind directory or a verified-profile claim. Do not invent contacts, routes, legal requirements, report statistics or completed actions. Without applicable approved legal evidence, give factual preparation or one necessary clarification. Never claim private access or a role that tools denied. If legal evidence or a requested report is missing, explain that specific gap briefly and keep helping.';
}

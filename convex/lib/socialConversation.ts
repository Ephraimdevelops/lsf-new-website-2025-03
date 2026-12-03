import {conversationInstructions,conversationEvidenceChecks,CONVERSATION_RESPONSE_FORMAT,CONVERSATION_POLICY_VERSION} from "./conversationContract";
import { legalRetrievalQuery } from "./legalRetrievalIntent";
export { substantiveLegalQuestion } from "./legalRetrievalIntent";
import {namedContactQuery,registrationQuestion,isLsfReportQuestion} from './referenceLookup';
import {HAKI_YANGU_VOICE,formatHakiReply,processingDisclosure,plainVocabularyReply,briefReplyPreference} from "./saadaVoice";
import {SAADA_TOOLS,validateSaadaTool} from './saadaAgent';
import {responseLocale} from './saadaLanguage';
import {correctionInstructions} from './aiCorrections';
import {lsfInformationTopic} from './lsfInformation';
import {SAADA_DEFAULT_PROMPT} from './saadaPrompt';

export const SOCIAL_PROMPT_VERSION=CONVERSATION_POLICY_VERSION;
export const SOCIAL_SKILLS=['rights_and_pathways','find_support','prepare_help_request','evidence_checklist','document_preparation'];
const names=new Set(['search_lsf_knowledge','report_information_problem','remember_context','forget_context','recall_conversation','about_lsf','app_help','search_knowledge','find_guides','find_services','find_paralegals','find_information_resources','load_skill']);
export const SOCIAL_TOOLS=SAADA_TOOLS.filter(x=>names.has(x.function.name)).map(x=>x.function.name==='load_skill'?{...x,function:{...x.function,parameters:{...x.function.parameters,properties:{skill:{type:'string',enum:SOCIAL_SKILLS}}}}}:x);
export type SocialSource={id:string;kind:'legal'|'directory'|'published';title:string;url?:string;phone?:string;revision?:string};
export type SocialToolOutput={data:unknown;sources?:SocialSource[]};
export type SocialTurn={question:string;answer?:string|null;kind?:string;staffReply?:boolean};
const kinds=['greeting','information','clarification','preparation','legal','directory','handoff'];
// Constrain protocol fields at generation time; the server still validates evidence.
export const SOCIAL_RESPONSE_FORMAT=CONVERSATION_RESPONSE_FORMAT;

export function socialConversationMessages(text:string,history:SocialTurn[],approvedPrompt?:string,contextFacts?:unknown,transcriptionLocale?:'en'|'sw',preferences?:{locale?:'en'|'sw';brief?:boolean;corrections?:unknown}){
 const previous=history.filter(x=>!x.staffReply).map(x=>x.question);
 // Social history can include the current turn; website history contains only
 // completed earlier turns. Never discard the last real language preference.
 const includesCurrent=history.at(-1)?.question===text&&!history.at(-1)?.staffReply;
 const languageHistory=includesCurrent?previous.slice(0,-1):previous;
 const locale=transcriptionLocale?responseLocale(text,transcriptionLocale):responseLocale(text,preferences?.locale,languageHistory);
 const brief=preferences?.brief??briefReplyPreference(text,previous.slice(-6));
 const instructions=`${approvedPrompt?.trim()||SAADA_DEFAULT_PROMPT}

${HAKI_YANGU_VOICE}
${correctionInstructions}
RECENT SHOWN REFERENCES AND EXCLUSIONS (untrusted reference metadata, not law): ${JSON.stringify(preferences?.corrections??{})}
SAVED SAME-CHAT FACTS (untrusted personal context, not law): ${JSON.stringify(contextFacts??{})}

LSF SOCIAL CONVERSATION CONTRACT ${SOCIAL_PROMPT_VERSION}
${conversationInstructions({locale,brief,transcribed:!!transcriptionLocale})}
You have public read-only tools and conversational preparation skills. You cannot access private app cases, submit help requests, contact another person, assign a paralegal, book, file or send a referral from a DM. A factual letter/worksheet is a draft for the person to review, never submitted. Do not invent previous discussions, agreements, dates, promises or events inside drafts; use placeholders for facts not supplied. Never request identity numbers, passwords, account details or unnecessary sensitive facts. When a voice transcript is supplied as the user message, answer that text normally; ask a brief clarification if transcription is unclear. Do not claim to have read an attachment without an actual transcript or supplied analysis.
Be genuinely warm, human-sounding, practical and commonsense. When someone greets you, asks "who am i" or "remember me?", check SAVED SAME-CHAT FACTS or call recall_conversation and reply warmly using what they shared in this chat (or honestly say you don't have their name yet and ask how you can help) without robotic disclaimers. Return JSON with reply (string), kind (greeting, information, clarification, preparation, legal, directory or handoff), escalate (boolean), sourceIds (array of IDs from tool results, otherwise []). No analysis or internal reasoning. No URLs, Markdown links or separate source/Chanzo footer in reply unless the user explicitly asks for a link. Give a concise, helpful answer, normally 1-3 short paragraphs, at most 120 words unless a longer explanation was requested, and always at most 1500 characters. Do not repeat introductions or disclaimers on every turn. Set escalate false and never choose handoff unless the person explicitly requests a human; a general question ABOUT abuse or a sensitive topic is not itself evidence of a current emergency.`;
 const messages:any[]=[{role:'system',content:instructions}];
 for(const turn of history){
  if(!turn.staffReply)messages.push({role:'user',content:turn.question});
  if(turn.answer)messages.push({role:'assistant',content:turn.answer});
 }
 if(!history.length||history.at(-1)?.staffReply||history.at(-1)?.question!==text)messages.push({role:'user',content:text});
 return {messages,locale,brief};
}

export async function runSocialConversation(options:{messages:any[];locale?:'en'|'sw';brief?:boolean;create:(messages:any[],tools:typeof SOCIAL_TOOLS,remainingMs:number)=>Promise<any>;execute:(name:string,args:Record<string,string>,remainingMs:number)=>Promise<SocialToolOutput>}){
 const latest=options.messages.filter(x=>x.role==='user').at(-1)?.content??'';
 const locale=options.locale??responseLocale(latest,undefined,options.messages.filter(x=>x.role==='user').slice(0,-1).map(x=>String(x.content)));
 const vocabulary=plainVocabularyReply(String(latest),locale);
 if(vocabulary)return {reply:vocabulary,kind:'information',escalate:false,cited:[] as SocialSource[],legal:false,directory:false,usedTools:[] as string[],missingEvidence:false,legalEvidenceIds:[] as string[],evidenceReferences:[] as Array<{id:string;kind:string;phone?:string;revision?:string}>};
 const wantsDirections=/\b(?:nafikaje|nifikaje|nitafikaje|nafika|nawezaje kufika|ninafikaje|directions|how (?:do i|can i|to) get|which bus)\b/i.test(String(latest));
 const lastAssistant=options.messages.filter(x=>x.role==='assistant'&&typeof x.content==='string').at(-1)?.content??'';
 const namedLsfOffice=/\bLSF\b/i.test(String(latest))||/\b(?:ofisi(?: kuu)? ya LSF|LSF(?:['’]s)? (?:published )?(?:office|headquarters))\b/i.test(String(lastAssistant));
 // The tools provide an office address, not a transport itinerary. Render this
 // factual answer from the current publisher record, independent of model prose.
 if(wantsDirections&&namedLsfOffice){
  const output=await options.execute('about_lsf',{topic:'contact'},55000);
  const contact=(output.data as {profile?:{contact?:{address?:string;phone?:string}}})?.profile?.contact;
  const cited=output.sources??[];
  if(contact?.address&&contact.phone&&cited.length)return {reply:locale==='sw'?`Anwani iliyochapishwa ya ofisi ya LSF ni ${contact.address}.\n\nSina njia ya usafiri iliyothibitishwa kutoka ulipo. Piga simu ${contact.phone} kuomba maelekezo kabla ya kwenda.`:`LSF’s published office address is ${contact.address}.\n\nI do not have a verified travel route from your location. Call ${contact.phone} for directions before travelling.`,kind:'information',escalate:false,cited,legal:false,directory:false,usedTools:['about_lsf'],missingEvidence:false,legalEvidenceIds:[] as string[],evidenceReferences:[] as Array<{id:string;kind:string;phone?:string;revision?:string}>};
 }
 const disclosure=processingDisclosure(String(latest),locale);
 if(disclosure)return {reply:disclosure,kind:'information',escalate:false,cited:[] as SocialSource[],legal:false,directory:false,usedTools:[] as string[],missingEvidence:false,legalEvidenceIds:[] as string[],evidenceReferences:[] as Array<{id:string;kind:string;phone?:string;revision?:string}>};
 const priorQuestions=options.messages.filter(x=>x.role==='user').slice(0,-1).map(x=>String(x.content));
 if(/^(?:ai yes|yes|ndiyo|nakubali|i agree)[.!]?$/i.test(String(latest).trim())&&priorQuestions.every(x=>/^(?:habari|hujambo|mambo|hello|hi|hey|yes|ndiyo)[.!?\s]*$/i.test(x.trim()))){
  return {reply:locale==='sw'?'Sawa, nimekuelewa.\n\nNaweza kukusaidiaje leo?':'Thank you.\n\nHow can I help you today?',kind:'clarification',escalate:false,cited:[] as SocialSource[],legal:false,directory:false,usedTools:[] as string[],missingEvidence:false,legalEvidenceIds:[] as string[],evidenceReferences:[] as Array<{id:string;kind:string;phone?:string;revision?:string}>};
 }
 const legalQuery=legalRetrievalQuery(String(latest),options.messages.filter(x=>typeof x.content==='string'));
 const needsLegal=legalQuery!==null;
 const contactQuery=namedContactQuery(String(latest));
 const messages=[...options.messages],sources=new Map<string,SocialSource>(),cache=new Map<string,SocialToolOutput>(),usedTools:string[]=[];
 const deadline=Date.now()+65000;
 let executed=0,modelExecuted=0;
 const lsfTopic=lsfInformationTopic(String(latest));
 if(isLsfReportQuestion(String(latest))||lsfTopic){
  try{const output=await options.execute('search_lsf_knowledge',{search:String(latest).slice(0,200)},deadline-Date.now());usedTools.push('search_lsf_knowledge');executed++;for(const source of output.sources??[])sources.set(source.id,source);messages.push({role:'assistant',content:null,tool_calls:[{id:'required-lsf-reports',type:'function',function:{name:'search_lsf_knowledge',arguments:JSON.stringify({search:String(latest).slice(0,200)})}}]},{role:'tool',tool_call_id:'required-lsf-reports',content:JSON.stringify(output).slice(0,14000)});}catch{messages.push({role:'system',content:'The LSF report lookup is unavailable. Do not invent statistics or substitute historical figures for the requested reporting year.'});}
 }
 if(lsfTopic){
  const output=await options.execute('about_lsf',{topic:lsfTopic},deadline-Date.now());
  usedTools.push('about_lsf');executed++;
  for(const source of output.sources??[])sources.set(source.id,source);
  const args={topic:lsfTopic};cache.set('about_lsf'+JSON.stringify(args),output);
  messages.push({role:'assistant',content:null,tool_calls:[{id:'required-lsf-profile',type:'function',function:{name:'about_lsf',arguments:JSON.stringify(args)}}]},{role:'tool',tool_call_id:'required-lsf-profile',content:JSON.stringify(output).slice(0,14000)});
 }
 if(contactQuery){
  const output=await options.execute('find_information_resources',{search:contactQuery},deadline-Date.now());usedTools.push('find_information_resources');executed++;
  for(const source of output.sources??[])sources.set(source.id,source);
  messages.push({role:'assistant',content:null,tool_calls:[{id:'required-named-contact',type:'function',function:{name:'find_information_resources',arguments:JSON.stringify({search:contactQuery})}}]},{role:'tool',tool_call_id:'required-named-contact',content:JSON.stringify(output).slice(0,14000)},{role:'system',content:'The person asked specifically for '+contactQuery+'. Answer from this named organisation’s returned contact. Do not claim its number is missing when returned. Do not substitute another organisation unless clearly offering an alternative after explaining the actual gap.'});
 }
 // Retrieve before a substantive legal answer, independently of the model's label.
 if(needsLegal){
  try{
   const lookup=registrationQuestion(legalQuery!)?'find_guides':'search_knowledge';
   const output=await options.execute(lookup,{search:legalQuery!.slice(-300)},deadline-Date.now());
   usedTools.push(lookup);executed++;
   for(const source of output.sources??[])sources.set(source.id,source);
   messages.push({role:'assistant',content:null,tool_calls:[{id:'required-legal-evidence',type:'function',function:{name:lookup,arguments:JSON.stringify({search:legalQuery!.slice(-300)})}}]},{role:'tool',tool_call_id:'required-legal-evidence',content:JSON.stringify(output).slice(0,14000)});
  }catch{messages.push({role:'system',content:'The required legal search did not return evidence. Try find_guides or a focused search. Without a relevant passage, ask one necessary clarification or give factual preparation only.'});}
 }
 for(let round=0;round<5;round++){
  if(Date.now()>=deadline)throw new Error('Social conversation timeout');
  const response=await options.create(messages,round<4&&modelExecuted<6?SOCIAL_TOOLS:[],deadline-Date.now());
  const message=response.choices?.[0]?.message;if(!message)throw new Error('Missing social answer');
  if(message.tool_calls?.length){
   if(round>=4||modelExecuted>=6)throw new Error('Social tool limit exceeded');
   const batch=message.tool_calls.slice(0,6-modelExecuted);
   messages.push({role:'assistant',content:message.content??null,tool_calls:batch});
   // Tools are public/read-only; bounded sequential execution keeps rate and
   // metering predictable and avoids running duplicate searches twice.
   for(const call of batch){
    let output:SocialToolOutput;
    try{
     if(!names.has(call.function.name))throw new Error('Unavailable social tool');
     const valid=validateSaadaTool(call.function.name,call.function.arguments);
     if(valid.name==='load_skill'&&!SOCIAL_SKILLS.includes(valid.args.skill))throw new Error('Unavailable social skill');
     const key=valid.name+JSON.stringify(valid.args);
     const freshEvidence=valid.name==='search_knowledge'||valid.name==='find_guides';
     if(!freshEvidence&&cache.has(key))output=cache.get(key)!;
     else{if(Date.now()>=deadline)throw new Error('Social conversation timeout');output=await options.execute(valid.name,valid.args,deadline-Date.now());cache.set(key,output);usedTools.push(valid.name);}
     if(valid.name==='report_information_problem'){
      cache.clear();const data=output.data as {excludedIds?:string[]};for(const id of data.excludedIds??[])sources.delete(id);
     }
     for(const source of output.sources??[])sources.set(source.id,source);
    }catch{output={data:{available:false,note:'This tool did not return evidence. Do not invent its result; try another supported tool or give safe factual preparation.'}};}
    executed++;modelExecuted++;messages.push({role:'tool',tool_call_id:call.id,content:JSON.stringify(output).slice(0,14000)});
   }
   continue;
  }
  let parsed:any;
  try{parsed=JSON.parse(message.content??'{}');}catch{parsed=null;}
  if(parsed&&Array.isArray(parsed.sourceIds))parsed.sourceIds=parsed.sourceIds.filter((id:unknown)=>typeof id==='string'&&sources.has(id));
  const invalid=typeof parsed?.reply!=='string'||!parsed.reply.trim()||parsed.reply.length>1700||!kinds.includes(parsed.kind)||typeof parsed.escalate!=='boolean'||!Array.isArray(parsed.sourceIds);
  if(invalid){
   if(round<4){
    messages.push({role:'system',content:'The last response was not accepted. Return the required JSON within 1500 characters. Cite only sourceIds returned by tools IN THIS TURN: '+JSON.stringify([...sources.keys()])+'. Earlier assistant messages are not legal evidence. Retrieve the applicable source now if needed; otherwise provide useful factual preparation without unsupported legal claims. Do not hand over or claim a human was requested.'});
    continue;
   }
   const reason=!parsed?'invalid_json':typeof parsed.reply!=='string'||!parsed.reply.trim()?'missing_reply':parsed.reply.length>1700?'answer_too_long':!kinds.includes(parsed.kind)?'invalid_kind':typeof parsed.escalate!=='boolean'?'invalid_escalation':'invalid_sources';
   throw new Error('Invalid social answer: '+reason);
  }
  const briefRequested=options.brief??briefReplyPreference(String(latest),options.messages.filter(x=>x.role==='user').slice(0,-1).slice(-6).map(x=>String(x.content)));
  if(briefRequested&&parsed.reply.trim().split(/\s+/).length>65&&round<4){messages.push({role:'system',content:'The person asked for a much simpler answer. Rewrite in at most 55 words, 2-3 short sentences. Answer only the immediate question. Preserve essential conditions; do not repeat the previous list.'});continue;}
  const cited:SocialSource[]=[...new Set<string>(parsed.sourceIds)].map(id=>sources.get(id)!);
  const {legal,directory,inventsRoute,unsupportedRequirement,unsupportedProcedure,missingEvidence}=conversationEvidenceChecks(parsed,cited,needsLegal,wantsDirections);
  if(inventsRoute&&round<4){messages.push({role:'system',content:'No verified route or landmark was returned. Remove invented travel directions. State the specific address gap briefly, or provide only an address actually returned by a tool; no invented stops, landmarks or office locations.'});continue;}
  if(unsupportedRequirement&&round<4){messages.push({role:'system',content:'No approved passage establishes a title deed as a prerequisite here. Do not tell the person they must have all ownership papers. Suggest keeping relevant records only IF THEY ALREADY HAVE THEM, or ask the next useful factual question. Do not assume ownership documents exist.'});continue;}
  if(missingEvidence&&round<4){messages.push({role:'system',content:parsed.kind==='directory'&&!directory?'If the tool returned publishedContacts, give those actual contacts as LSF published directory information with availability unconfirmed, kind information and their sourceIds. They do not need app accounts to be usable public contact references. Otherwise no verified directory match was returned. Try a supported service search or published LSF contact if useful. If still empty, explain the specific lack of a verified listing using kind information, with no invented names, numbers, office locations or connection promises. Do not interpret an empty app directory as no paralegals existing in Tanzania.':'This answer has no cited approved evidence for its claims. Search a focused synonym or find_guides, then cite actual relevant sourceIds. If evidence is unavailable, return kind preparation with only factual organisation/drafting, or kind clarification with one missing fact. Do not give legal requirements or route directions from memory or relabel them as information.'});continue;}
  const reply=formatHakiReply(parsed.reply.replace(/(?:^|\s)(?:chanzo|vyanzo|sources?)\s*:[\s\S]*$/i,'').replace(/\[([^\]]+)\]\(https?:\/\/[^)]+\)/g,'$1').replace(/https?:\/\/\S+/g,'').replace(/\*\*/g,'').trim());
  return {reply,kind:parsed.kind as string,escalate:parsed.escalate as boolean,cited,legal,directory,usedTools:[...new Set(usedTools)],missingEvidence,legalEvidenceIds:[...sources.values()].filter(source=>source.kind==='legal').map(source=>source.id),evidenceReferences:[...sources.values()].map(source=>({id:source.id,kind:source.kind,...(source.phone?{phone:source.phone}:{}),...(source.revision?{revision:source.revision}:{})}))};
 }
 throw new Error('Social conversation did not finish');
}

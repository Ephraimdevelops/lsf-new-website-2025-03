import {answerEvidenceChangedReply} from "./answerEvidenceDelivery";
import {formatHakiReply} from "./saadaVoice";
export function socialTriage(text:string):'human_request'|'urgent_safety'|'not_helped'|'sensitive_case'|null {
 const t=text.toLowerCase().trim();
 // A general rights/definition question about a topic is not a disclosure that
 // the sender is currently in danger. Direct danger/disclosure cues still win.
 const informationQuestion=/^(what (?:is|are|does)|how (?:does|do)|explain|define|tell me about|ni nini|nini maana|eleza|nieleze|naomba (?:maelezo|kujua))\b/.test(t);
 const personalDisclosure=/\b(i am|i was|i have|my child|my partner|my husband|my wife|my daughter|my son|being attacked|being beaten|nime|nina|mimi|mtoto wangu|mume wangu|mke wangu|ananipiga|ananibaka)\b/.test(t)||/\b(?:nime|nili|ana)[a-z]*(?:pig|bak|nyanyas)[a-z]*/.test(t);
 const informationalOnly=informationQuestion&&!personalDisclosure;
 const wantsAI=/\b(?:do not|don.t|dont|not) (?:want|need) (?:a )?(?:human|person)|\b(?:sitaki|sihitaji) (?:mtu|mhudumu|binadamu)\b/.test(t);
 if(/^(human(?: agent)?|real person|mtu|mhudumu|binadamu)[.!]?$/.test(t))return 'human_request';
 if(!wantsAI&&/\b(stop ai|no ai|sitaki ai|(?:want|need|prefer|request|connect me with|transfer me to|speak with|talk with) (?:a |an |the )?(?:human(?: agent)?|real person|lsf staff|staff member)|talk to (a |someone |an )?(person|human|agent)|speak to (a |someone |an )?(person|human|agent)|ongea na mtu|kuongea na mtu|kuzungumza na mtu|nataka (?:mtu|mhudumu|binadamu)|(?:talk|speak|connect me) to (?:lsf|an? lsf|a staff)|(?:ongea|kuongea|kuzungumza) na (?:mhudumu|binadamu))\b/.test(t))return 'human_request';
 if(!informationalOnly&&/\b(suicid\w*|kill myself|want to die|end my life|hurt myself|self.harm|immediate danger|(?:i am|we are) in danger|(?:niko|tuko) (?:kwenye |katika )?hatari|nijiue|kumaliza maisha|being attacked|being beaten|raped?|kujiua|nataka kufa|hatari ya sasa|anani(piga|baka)|ubakaji|mtoto.*(ukatili|unyanyasaji))\b/.test(t))return 'urgent_safety';
 if(/\b(not helpful|not helping|didn.t help|hasn.t helped|still not helped|you (are wrong|don.t understand)|stop repeating|no help|haisaidii|hujanisaidia|hamjanisaidia|hunisaidii|sijasaidiwa|sio msaada|si msaada)\b/.test(t))return 'not_helped';
 if(!informationalOnly&&/\b(domestic violence|sexual abuse|child abuse|unyanyasaji wa kijinsia|ukatili wa nyumbani)\b/.test(t))return 'sensitive_case';
 if(/\b(passport|bank account)\s*(number|no\.?)?\s*[:=]\s*[a-z0-9]{6,}/i.test(t))return 'sensitive_case';
 return null;
}
export function socialLocale(text:string){return /\b(habari|msaada|nataka|nina|sheria|ndiyo|mtu|haki|sijasaidiwa|nini|nani|wapi|ofisi|historia|ilianzishwa|inafanya|kazi|mawasiliano)\b/i.test(text)?'sw':'en';}
export function handoffReply(locale:string){return locale==='sw'?'Ujumbe wako uko kwenye kikasha cha timu ya LSF. Watakujibu wakipatikana.':'Your message is in LSF’s support inbox. The team will reply when available.';}
function legacyConsentReply(locale:string){return locale==='sw'?'Mimi ni Haki Yangu AI, msaidizi wa LSF. Naweza kusaidia kwa taarifa na kutafuta huduma. Kwa majibu ya AI, ujumbe wa mazungumzo haya utachakatwa na OpenAI. Usiweke taarifa binafsi zisizohitajika. Ukiidhinisha, jibu AI YES; ukiitaka timu ya LSF, andika MTU.':'I’m Haki Yangu AI, LSF’s automated assistant. I can help with information and finding support. For AI answers, this conversation’s messages will be processed by OpenAI. Avoid unnecessary personal details. Reply AI YES to agree, or HUMAN for the LSF team.';}
function previousConsentReply(locale:string){return formatHakiReply(legacyConsentReply(locale).replace('Ukiidhinisha, jibu AI YES;', 'Ukiidhinisha, jibu NDIYO au AI YES;').replace('Reply AI YES to agree', 'Reply YES or AI YES to agree'));}
export function consentReply(locale:string){return formatHakiReply(locale==='sw'
 ? 'Karibu, mimi ni Haki Yangu AI (Saada), msaidizi wa kiotomatiki wa LSF — mimi si wakili. Naweza kukusaidia kuelewa haki zako na kupata msaada. Kwa idhini yako, ujumbe wako utachakatwa na AI na kuhifadhiwa kwa mujibu wa Sera ya Faragha (https://lsftz.org/privacy). Usitume taarifa binafsi zisizohitajika. Jibu NDIYO ili kuendelea, FUTA kusitisha na kuondoa ujumbe wako, au MTU kuongea na timu ya LSF.'
 : 'Hello, I’m Haki Yangu AI (Saada), LSF’s automated assistant — I am not a lawyer. I can help you understand your rights and find support. With your consent, your messages are processed by AI under our Privacy Policy (https://lsftz.org/privacy). Avoid sharing unnecessary personal details. Reply YES to continue, STOP to opt out and clear your messages, or HUMAN for the LSF team.');}
export function isDataDeletionRequest(text:string){return /^(?:stop|futa|ondoa|delete(?:\s+my)?\s+data|futa\s+taarifa(?:\s+zangu)?)[.!]?$/i.test(text.trim());}
export function deletionConfirmationReply(locale:string){return formatHakiReply(locale==='sw'
 ? 'Idhini yako ya AI imesitishwa na maandishi ya mazungumzo yako yaliyohifadhiwa yamefutwa. Unaweza kuandika MTU kuwasiliana na timu ya LSF, au NDIYO baadaye ukitaka kuanza upya.'
 : 'Your AI consent has been withdrawn and your saved chat messages have been cleared. Type HUMAN to reach the LSF team, or YES later if you wish to restart.');}
export function isSocialConsentNotice(text:string){const normalized=text.replace(/\s+/g,' ').trim();return ['en','sw'].some(locale=>[consentReply(locale),previousConsentReply(locale),legacyConsentReply(locale)].some(notice=>normalized.endsWith(notice.replace(/\s+/g,' ').trim())));}
export function acceptsSocialConsent(text:string,latest?:{approvedText?:string;outboundId?:string;sentAt:number},now=Date.now()){
 if(/^ai yes[.!]?$/i.test(text.trim()))return true;
 return /^(yes|ndiyo|nakubali|i agree)[.!]?$/i.test(text.trim())&&!!latest?.outboundId&&now-latest.sentAt>=0&&now-latest.sentAt<24*60*60*1000&&isSocialConsentNotice(latest.approvedText??'');
}
export function replyEscalation(parsed:any, evidence:{legal:boolean;directory:boolean;priorReplies:number;consecutiveClarifications?:number}){
 const kinds=['greeting','information','clarification','preparation','legal','directory','handoff'];
 if(typeof parsed?.reply!=='string'||!parsed.reply.trim()||typeof parsed.escalate!=='boolean'||!kinds.includes(parsed.kind))return 'invalid_ai_response';
 if(parsed.missingEvidence||parsed.kind==='legal'&&!evidence.legal||parsed.kind==='directory'&&!evidence.directory)return 'no_verified_answer';
 return parsed.escalate||parsed.kind==='handoff'?'ai_handoff':undefined;
}

export function aiContinuationReply(locale:string,reason?:string){
 if(reason==='source_evidence_changed'||reason==='reference_evidence_changed')return answerEvidenceChangedReply(locale,reason);
 if(reason==='no_verified_answer')return locale==='sw'?'Sijaweza kuthibitisha taarifa hiyo kwenye vyanzo nilivyonavyo. Sitaki kukupa sheria au mawasiliano yasiyo sahihi.':'I could not verify that detail from the information available to me. I do not want to give you an incorrect rule or contact.';
 return locale==='sw'?'Samahani, jibu langu halikukamilika. Tafadhali tuma tena swali lako la mwisho; bado tunaendelea na mazungumzo haya.':'Sorry, my answer did not finish. Please send your last question again; we are still in the same conversation.';
}

export function socialPriority(reason?:string){return reason==='urgent_safety'||reason==='sensitive_gbv_safehouse'?'urgent':reason==='sensitive_case'||reason==='not_helped'?'priority':'standard';}
export function isSafeHouseOrSensitiveGbv(text:string){
 const t=text.toLowerCase();
 return /\b(safe ?house|nyumba salama|makazi salama|gbv shelter|fleeing abuse|fleeing violence|kimbilia wapi|ninaishi katika hatari|ananipiga|ananibaka|domestic violence|ukatili wa nyumbani|unyanyasaji wa kijinsia)\b/.test(t);
}
export function sensitiveSafeHouseReply(locale:string){return formatHakiReply(locale==='sw'
 ? 'Pole sana kwa unayopitia. Kwa usalama wa waathirika, anwani za Nyumba Salama (Safe Houses) chini ya Wizara ya Maendeleo ya Jamii hazitangazwi hadharani; rufaa hufanyika kwa siri kupitia:\n\n1. Simu ya Dharura ya Taifa (bure saa 24): **116** (C-Sema / Ustawi wa Jamii & Dawati la Jinsia)\n2. Dawati la Jinsia na Watoto (Polisi): **+255 784 365 415** / **+255 787 668 306** au kituo cha polisi kilicho karibu\n3. Simu ya bure ya msaada wa kisheria (WLAC): **0800 780 100**\n4. Afisa Ustawi wa Jamii (*Maendeleo ya Jamii*) katika Halmashauri/Wilaya yako au **One Stop Centre** ya hospitali ya mkoa (kama Mwananyamala/Amana DSM, Mount Meru Arusha, Sekou Toure Mwanza, Tarime, Shinyanga, Iringa, Mnazi Mmoja Zanzibar).\n\nNimepeleka ujumbe wako kwa afisa wa ulinzi (Safeguarding) wa LSF kwa uangalizi wa haraka ili akusaidie kuunganishwa kwa siri.'
 : 'I am very sorry you are going through this. For survivor safety, exact Safe House (*Nyumba Salama*) addresses under the Ministry of Community Development (*Wizara ya Maendeleo ya Jamii*) are never published openly; confidential placement is arranged through:\n\n1. National 24/7 Toll-Free Helpline: **116** (connects directly to Social Welfare & Police Gender Desks)\n2. Police Gender & Children’s Desk (*Dawati la Jinsia*): **+255 784 365 415** / **+255 787 668 306** or your nearest police station\n3. WLAC Toll-Free GBV & Legal Aid Hotline: **0800 780 100**\n4. Your District Social Welfare Officer (*Maendeleo ya Jamii*) or a Regional Referral Hospital **One Stop Centre** (e.g., Mwananyamala/Amana DSM, Mount Meru Arusha, Sekou Toure Mwanza, Tarime, Shinyanga, Iringa, Mnazi Mmoja Zanzibar).\n\nI have also flagged this thread for urgent confidential follow-up by an LSF safeguarding officer.');}

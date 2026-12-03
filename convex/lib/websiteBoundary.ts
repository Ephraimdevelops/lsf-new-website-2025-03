import {socialTriage} from './socialTriage';
export function websiteBoundaryReply(question:string,locale:'en'|'sw'){
 const sw=locale==='sw';
 if(socialTriage(question)==='human_request')return{
  reply:sw?'Unaweza kutumia Tafuta Msaada au kuomba msaada kwenye app ili kuwasiliana na timu ya LSF. Sijatuma mazungumzo haya kwa mhudumu.':'You can use Find Help or request support in the app to contact LSF. I haven’t sent this conversation to a staff member.',
  end:/\b(stop ai|no ai|sitaki ai)\b/i.test(question),
 };
 const privateRequest=/\b(?:check|show|track|open|read|access|update|delete) (?:the )?(?:status of )?my (?:case|request|profile|appointment|documents?)\b|\bstatus of my (?:case|request)\b|\bhali ya (?:kesi yangu|ombi langu)\b|\b(?:angalia|onyesha|fuatilia|fungua|sasisha|soma) (?:hali ya )?(?:kesi yangu|ombi langu|wasifu wangu|nyaraka zangu)\b/i;
 if(privateRequest.test(question))return{reply:sw?'Kwa taarifa zako binafsi, ingia kwenye Haki Yangu kisha ufungue Msaada Wangu. Ninaweza kuendelea kukusaidia kwa maswali ya jumla hapa.':'For your private records, sign in to Haki Yangu and open My Help. I can still help with general questions here.',end:false};
 return null;
}

import { registrationQuestion } from "./referenceLookup";
/** Selects a retrieval path, not a legal diagnosis or authority to share data. */
export function substantiveLegalQuestion(text: string) {
  const privateRead=/\b(?:my cases|my appointments|my documents|saved documents|my tasks|my workload|kesi zangu|miadi yangu|nyaraka zangu|matumizi ya ai|ai spending)\b/i.test(text);
  if (privateRead && !/\b(?:rights|law|sheria|haki|deadline|lazima|must|required)\b/i.test(text)) return false;
  const directory=/\b(?:paralegal|msaidizi|office|ofisi|centre|center|provider|huduma)\b/i.test(text)&&/\b(?:find|where|nearby|nearest|contact|phone|number|connect|tafuta|wapi|karibu|mawasiliano|namba|unganisha)\b/i.test(text);
  if (directory) return false;
  return registrationQuestion(text)
    || /\b(?:contract|mkataba|deadline|kikomo|sheria|law|rights|haki|bail|dhamana|evict(?:ion|ed)?|notice|divorce|talaka|inheritance|urithi|custody|kifungo|fine|faini)\b/i.test(text)&&/\b(?:what|how|which|must|can|should|required|exact|nini|zipi|nifanye|nawezaje|lazima|gani|huandikwa|inapaswa)\b/i.test(text)
    || /\b(?:rent|tenant|tenancy|mpangaji|mshahara|sijalipwa|hajanilipa|not been paid|not paid|unpaid|dismissed|amenifukuza|land dispute|mgogoro wa ardhi|kiwanja|child custody|talaka|mirathi|faragha|taarifa binafsi|picha.*mtandaoni|privacy|personal data|cyber|mazingira|environment|climate|tabianchi|rushwa|corruption|bidhaa feki|consumer|benki|unyanyasaji|dhuluma)\b/i.test(text);
}
export function legalRetrievalQuery(message: string, history: readonly {role:string;content:string}[] = []): string | null {
  if (substantiveLegalQuestion(message)) return message.slice(-600);
  if (!/^(?:what next|and then|what should i do next|what about that|what steps|which steps|na sasa|halafu|nifanye nini|hiyo je|sasa nifanye nini|hatua(?: kama)? zipi|hatua gani|kwa (?:issue|suala) yangu)[.!?\s]*$/i.test(message.trim())) return null;
  // Keep only the recent user issue and location clarifications. Assistant text
  // may identify a location question, but is never copied as legal evidence.
  const recent=history.slice(-12);
  const locationReplies:string[]=[];
  const current=message.trim().toLowerCase();
  for(let index=recent.length-1;index>=0;index--){
    const turn=recent[index];
    if(turn.role!=="user"||turn.content.trim().toLowerCase()===current)continue;
    if(substantiveLegalQuestion(turn.content)){
      return [turn.content.slice(-350),...locationReplies.reverse(),message.slice(0,100)].join("\n").slice(-600);
    }
    const short=turn.content.trim();
    const preceding=recent[index-1];
    const locationPrompt=preceding?.role==="assistant"&&/\b(?:which (?:region|district|ward)|where (?:are you|did)|mainland.*zanzibar|mkoa gani|wilaya gani|kata gani|uko wapi|bara.*zanzibar)\b/i.test(preceding.content);
    const locationReply=short.length<=100&&(/^(?:i (?:am|live|work|stay)(?: in| at)?|i'm(?: in| at)?|niko|nipo|naishi|mkoa|wilaya|kata|tanzania bara|mainland|zanzibar)\b/i.test(short)||locationPrompt);
    if(!locationReply||locationReplies.length>=2)return null;
    locationReplies.push(short);
  }
  return null;
}

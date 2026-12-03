/** Reports carry their calculation version so old metrics keep their historical meaning. */
export const impactMetrics = [
 {key:'uniquePeopleRequested',en:'Unique people asking for help',sw:'Watu tofauti walioomba msaada',unit:'',meaning:'Distinct beneficiaries who submitted a help request in this period.',meaningSw:'Wanufaika tofauti waliowasilisha ombi la msaada katika kipindi hiki.'},
 {key:'requestsSubmitted',en:'Help requests',sw:'Maombi ya msaada',unit:'',meaning:'Requests submitted in this period. Draft requests are excluded.',meaningSw:'Maombi yaliyowasilishwa katika kipindi hiki. Rasimu hazihesabiwi.'},
 {key:'casesCreated',en:'New cases',sw:'Kesi mpya',unit:'',meaning:'Cases created in this period.',meaningSw:'Kesi zilizofunguliwa katika kipindi hiki.'},
 {key:'peopleContactAttempted',en:'People with contact attempted',sw:'Watu waliojaribiwa kuwasiliana nao',unit:'',meaning:'Distinct beneficiaries where a helper recorded an outreach attempt in this period.',meaningSw:'Wanufaika tofauti ambapo mtoa msaada alirekodi jaribio la kuwasiliana nao katika kipindi hiki.'},
 {key:'uniquePeopleReached',en:'Unique people reached',sw:'Watu tofauti waliofikiwa',unit:'',meaning:'Distinct beneficiaries confirmed as reached by a helper in this period.',meaningSw:'Wanufaika tofauti waliothibitishwa kufikiwa na mtoa msaada katika kipindi hiki.'},
 {key:'peopleHelpDelivered',en:'People with legal help delivered',sw:'Watu waliopokea msaada wa kisheria',unit:'',meaning:'Distinct beneficiaries confirmed as receiving legal help in this period.',meaningSw:'Wanufaika tofauti waliothibitishwa kupokea msaada wa kisheria katika kipindi hiki.'},
 {key:'uniquePeopleHelped',en:'Unique people helped',sw:'Watu tofauti waliosaidiwa',unit:'',meaning:'Distinct beneficiaries with confirmed legal help delivered, a resolved outcome, or a delivered referral service in this period.',meaningSw:'Wanufaika tofauti waliopokea msaada wa kisheria, kutatuliwa kesi, au kuhudumiwa kupitia rufaa katika kipindi hiki.'},
 {key:'peopleUnreachable',en:'People unreachable',sw:'Watu ambao hawakupatikana',unit:'',meaning:'Distinct beneficiaries marked unreachable without a subsequent reached or helped record in this period.',meaningSw:'Wanufaika tofauti walioandikwa hawakupatikana bila kurekodiwa kufikiwa baadaye katika kipindi hiki.'},
 {key:'openCases',en:'Open cases',sw:'Kesi zilizo wazi',unit:'',meaning:'All cases still open when this report was made, including older cases.',meaningSw:'Kesi zote zilizo wazi wakati taarifa ilipoandaliwa, pamoja na za zamani.'},
 {key:'resolvedCases',en:'Resolved or closed cases',sw:'Kesi zilizotatuliwa au kufungwa',unit:'',meaning:'Cases created in this period and marked resolved or closed. Closing a case does not prove that the legal issue was resolved.',meaningSw:'Kesi za kipindi hiki zilizoandikwa zimetatuliwa au zimefungwa. Kufunga kesi hakuthibitishi kuwa tatizo la kisheria limetatuliwa.'},
 {key:'helpMessages',en:'Help messages',sw:'Ujumbe wa msaada',unit:'',meaning:'Human messages sent in request, case and direct paralegal chats during this period.',meaningSw:'Ujumbe uliotumwa na watu kwenye maombi, kesi na mazungumzo ya moja kwa moja katika kipindi hiki.'},
 {key:'helpRecorded',en:'Case outcomes recorded',sw:'Matokeo yaliyorekodiwa',unit:'',meaning:'Case outcomes recorded in this period, including unresolved outcomes.',meaningSw:'Matokeo ya kesi yaliyorekodiwa katika kipindi hiki, pamoja na kesi ambazo hazikutatuliwa.'},
 {key:'outcomesResolved',en:'Marked resolved',sw:'Zilizotatuliwa',unit:'',meaning:'Case outcomes recorded as resolved in this period.',meaningSw:'Matokeo ya kesi yaliyoandikwa kuwa yametatuliwa katika kipindi hiki.'},
 {key:'outcomesUnresolved',en:'Closed unresolved',sw:'Zilizofungwa bila kutatuliwa',unit:'',meaning:'Case outcomes recorded as closed unresolved in this period.',meaningSw:'Matokeo ya kesi yaliyoandikwa kuwa zimefungwa bila kutatuliwa katika kipindi hiki.'},
 {key:'requestsWaiting',en:'Awaiting information',sw:'Zinasubiri taarifa',unit:'',meaning:'Requests submitted in this period that were awaiting information at the time of the snapshot.',meaningSw:'Maombi yaliyowasilishwa katika kipindi hiki na yaliyokuwa yanasubiri taarifa wakati wa kuandaa muhtasari.'},
 {key:'referralsSent',en:'Referrals sent',sw:'Rufaa zilizotumwa',unit:'',meaning:'Referrals with a recorded destination notification in this period.',meaningSw:'Rufaa zilizorekodiwa kuwa zimetumwa kwa mpokeaji katika kipindi hiki.'},
 {key:'referralServicesDelivered',en:'Referral services delivered',sw:'Huduma za rufaa zilizotolewa',unit:'',meaning:'Referrals with service delivery recorded in this period. Closed referrals alone are excluded.',meaningSw:'Rufaa ambazo huduma imerekodiwa kuwa ilitolewa katika kipindi hiki. Kufunga rufaa pekee hakuhesabiwi.'},
 {key:'aiCalls',en:'Recorded AI calls',sw:'Matumizi ya AI yaliyorekodiwa',unit:'',meaning:'Settled model calls in this period. A single user question can make several calls.',meaningSw:'Matumizi ya AI yaliyorekodiwa kama yamekamilika katika kipindi hiki. Swali moja linaweza kutumia AI mara kadhaa.'},
 {key:'aiCostUsd',en:'Estimated AI cost',sw:'Gharama ya kadirio ya AI',unit:'USD',meaning:'Estimated provider spend in USD across settled AI calls in this period.',meaningSw:'Kadirio la gharama kwa USD kwa matumizi yote ya AI yaliyokamilika katika kipindi hiki.'},
 {key:'assignmentAcceptanceRate',en:'Case offers accepted',sw:'Ofa za kesi zilizokubaliwa',unit:'%',meaning:'Accepted offers as a share of all case offers made in this period.',meaningSw:'Ofa zilizokubaliwa kati ya ofa zote za kesi katika kipindi hiki.'},
 {key:'averageAssignmentResponseHours',en:'Time to accept a case',sw:'Muda wa kukubali kesi',unit:'h',meaning:'Average hours from offer to acceptance, for accepted offers with a recorded response time.',meaningSw:'Wastani wa saa kutoka ofa hadi kukubaliwa, kwa ofa zenye muda wa jibu uliorekodiwa.'},
 {key:'appointmentsKeptRate',en:'Appointments completed',sw:'Miadi iliyokamilika',unit:'%',meaning:'Completed appointments as a share of all appointments created in this period.',meaningSw:'Miadi iliyokamilika kati ya miadi yote iliyoundwa katika kipindi hiki.'},
 {key:'referralAcceptanceRate',en:'Referrals accepted',sw:'Rufaa zilizokubaliwa',unit:'%',meaning:'Accepted or later-stage referrals as a share of referrals created in this period.',meaningSw:'Rufaa zilizokubaliwa au kufikia hatua inayofuata kati ya rufaa za kipindi hiki.'},
 {key:'averageReferralResponseHours',en:'Time to answer a referral',sw:'Muda wa kujibu rufaa',unit:'h',meaning:'Average hours to the first recorded acceptance, decline, return or escalation.',meaningSw:'Wastani wa saa hadi jibu la kwanza la kukubali, kukataa, kurudisha au kupeleka juu.'},
 {key:'referralCompletionCount',en:'Referrals delivered',sw:'Rufaa zilizohudumiwa',unit:'',meaning:'Referrals with confirmed service delivery in this period.',meaningSw:'Rufaa za kipindi hiki zilizothibitishwa kutoa huduma.'},
 {key:'feedbackAverageRating',en:'Average feedback rating',sw:'Wastani wa alama za maoni',unit:'/5',meaning:'Average recorded feedback score. It describes respondents, not every person served.',meaningSw:'Wastani wa alama zilizorekodiwa. Unaeleza walioleta maoni, si kila mtu aliyepata huduma.'},
 {key:'feedbackCount',en:'Feedback responses',sw:'Majibu ya maoni',unit:'',meaning:'Feedback records submitted in this period.',meaningSw:'Maoni yaliyowasilishwa katika kipindi hiki.'},
] as const;
export const impactOverviewKeys = ["uniquePeopleHelped", "uniquePeopleReached", "requestsSubmitted", "casesCreated", "outcomesResolved", "referralsSent", "helpMessages", "aiCalls"] as const;
export const operationsOverviewKeys = [...impactOverviewKeys, "helpRecorded", "outcomesUnresolved", "requestsWaiting", "referralServicesDelivered", "aiCostUsd"] as const;
export const impactReportingVersion = "2026-12-03.v3";
export type ImpactValues = Partial<Record<typeof impactMetrics[number]['key'],number|null>> & {periodDays?:number};
export type ImpactBreakdownMap = Record<string, number | null>;
export type ImpactBreakdowns = { byGender: ImpactBreakdownMap; byAgeBand: ImpactBreakdownMap; byRegion: ImpactBreakdownMap; byIssue: ImpactBreakdownMap };
export function formatImpactValue(value:unknown,unit='',sw=false){if(value===null)return sw?'Imefichwa kwa faragha':'Hidden for privacy';if(typeof value!=='number'||!Number.isFinite(value))return sw?'Haipatikani':'Not available';if(unit==='USD')return `$${value.toLocaleString(sw?'sw-TZ':'en-TZ',{minimumFractionDigits:2,maximumFractionDigits:2})}`;return `${value.toLocaleString(sw?'sw-TZ':'en-TZ',{maximumFractionDigits:1})}${unit==='h'?(sw?' saa':' hours'):unit}`;}
export function impactPeriod(start:number,end:number,sw=false){const format=(n:number)=>new Date(n).toLocaleDateString(sw?'sw-TZ':'en-TZ',{timeZone:'Africa/Dar_es_Salaam',day:'numeric',month:'short',year:'numeric'});return `${format(start)} – ${format(end)}`;}
export function qualityLabel(flag:string,sw=false){const labels:Record<string,[string,string]>={request_count_below_public_threshold:['Few requests were recorded','Maombi machache yamerekodiwa'],case_count_below_public_threshold:['Few new cases were recorded','Kesi mpya chache zimerekodiwa'],no_feedback_in_period:['No feedback was recorded in this period','Hakuna maoni yaliyorekodiwa katika kipindi hiki']};return labels[flag]?.[sw?1:0]??(sw?'Ukaguzi wa ubora unahitajika':'A data quality check is needed');}
/** External reporting never returns arbitrary fields from the schema's v.any values. */
export function externalImpactValues(values:unknown){const raw=values&&typeof values==='object'?values as Record<string,unknown>:{};const out:Record<string,number|null>={};for(const key of ['periodDays',...impactMetrics.map(x=>x.key)]){const value=raw[key];if(value===null)out[key]=null;else if(typeof value==='number'&&Number.isFinite(value))out[key]=value;}return out;}
function sanitizeBreakdownMap(input: unknown): ImpactBreakdownMap {
 if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
 const out: ImpactBreakdownMap = {};
 for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
  if (typeof k !== 'string' || !k.trim() || k.length > 80) continue;
  if (v === null) out[k] = null;
  else if (typeof v === 'number' && Number.isFinite(v) && v >= 0) out[k] = v;
 }
 return out;
}
export function externalImpactBreakdowns(values: unknown): ImpactBreakdowns {
 const raw = values && typeof values === 'object' ? (values as Record<string, unknown>).breakdowns : null;
 const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
 return {
  byGender: sanitizeBreakdownMap(obj.byGender),
  byAgeBand: sanitizeBreakdownMap(obj.byAgeBand),
  byRegion: sanitizeBreakdownMap(obj.byRegion),
  byIssue: sanitizeBreakdownMap(obj.byIssue),
 };
}
/** Neutralize spreadsheet formula injection and escape RFC 4180 CSV cells. */
export function csvCell(value: unknown): string {
 const raw = value === null || value === undefined ? '' : String(value);
 const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
 return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

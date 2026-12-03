type Locale='sw'|'en';
const issues:Record<string,[string,string]>={employment:['Ajira na mshahara','Employment and pay'],land:['Ardhi na nyumba','Land and housing'],family:['Familia','Family support'],safety:['Usalama na ulinzi','Safety and protection'],consumer:['Bidhaa, huduma na fedha','Services and money']};
export function supportTitle(record:{issueCategory?:string;summary?:string},locale:Locale){
 const summary=record.summary?.replace(/\s+/g,' ').trim();
 if(summary)return summary.length>76?summary.slice(0,73).trimEnd()+'…':summary;
 return issues[record.issueCategory??'']?.[locale==='sw'?0:1]??(locale==='sw'?'Msaada wa kisheria':'Legal support');
}
export const completedSupportCases=new Set(['resolved','closed','closed_unresolved']);
export const completedSupportRequests=new Set(['information_only','withdrawn','closed']);
export function requestStatusCopy(status:string,locale:Locale){
 const values:Record<string,[string,string]>={draft:['Halijatumwa','Not sent'],submitted:['Limetumwa','Sent'],under_review:['LSF inashughulikia','With LSF'],waiting_for_information:['Jibu lako linahitajika','Your reply is needed'],converted_to_case:['Kesi imefunguliwa','Case opened'],information_only:['Mwongozo umetolewa','Guidance provided'],referred:['Limeelekezwa','Referred'],withdrawn:['Limeondolewa','Withdrawn'],closed:['Limefungwa','Closed']};
 return values[status]?.[locale==='sw'?0:1]??(locale==='sw'?'Angalia taarifa':'View update');
}
export function caseStatusCopy(status:string,locale:Locale){
 const values:Record<string,[string,string]>={under_review:['Inashughulikiwa','Being reviewed'],waiting_for_information:['Taarifa zinahitajika','Information needed'],assignment_pending:['Inasubiri msaidizi','Waiting for a helper'],assigned:['Msaidizi amepangiwa','Helper assigned'],appointment_scheduled:['Miadi imepangwa','Appointment arranged'],referred:['Rufaa imetolewa','Referral recorded'],assistance_underway:['Msaada unaendelea','Support in progress'],resolved:['Matokeo yamerekodiwa','Outcome recorded'],closed_unresolved:['Imefungwa bila suluhisho','Closed without resolution'],closed:['Imefungwa','Closed']};
 return values[status]?.[locale==='sw'?0:1]??(locale==='sw'?'Angalia taarifa':'View update');
}
// A converted request stays visible until its actual linked case is available.
export function visibleSupportRequests<T extends {_id:string;status:string}>(requests:T[],cases:Array<{sourceRequestId?:string}>){
 const linked=new Set(cases.map(row=>row.sourceRequestId).filter(Boolean));
 return requests.filter(row=>row.status!=='converted_to_case'||!linked.has(row._id));
}
export function casePrimarySection(status:string):'timeline'|'documents'|'appointments'|'referrals'|'feedback'{
 return status==='appointment_scheduled'?'appointments':status==='referred'?'referrals':completedSupportCases.has(status)?'feedback':'timeline';
}

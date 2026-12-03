export type DocumentRequestAttempt<T extends object>={key:string;args:T&{clientActionId:string}};
// Version changes from live subscriptions must not silently turn an uncertain retry into a new write.
export function documentRequestAttempt<T extends object>(payload:T,previous:DocumentRequestAttempt<T>|null,makeId:()=>string):DocumentRequestAttempt<T>{
 const {expectedVersion:_,expectedCaseVersion:__,...fields}=payload as T&{expectedVersion?:number;expectedCaseVersion?:number};
 const key=JSON.stringify(fields);return previous?.key===key?previous:{key,args:{...payload,clientActionId:makeId()}};
}
export function documentRequestStatus(status:string,current:boolean,sw:boolean,worker=false){
 if(status==='open'&&worker)return current?(sw?'Inasubiri jibu la mnufaika':'Waiting for the person to respond'):(sw?'Ombi la awali — hakiki kama bado linahitajika':'Previous request — check whether it is still needed');
 if(status==='open'&&!current)return sw?'Ombi la awali — hakiki na msaidizi wako':'Previous request — check with your helper';
 const labels:Record<string,[string,string]>={open:['Inasubiri jibu lako','Waiting for your response'],provided:['Hati imetumwa; angalia hali ya ukaguzi wake','Document sent; check its review status'],unavailable:['Hati haipatikani','Document unavailable'],cancelled:['Haihitajiki tena','No longer requested']};
 return labels[status]?.[sw?0:1]??(sw?'Hakiki ombi hili':'Review this request');
}

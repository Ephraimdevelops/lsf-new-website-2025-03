export type CaseNextStep={text:string;responsible:'beneficiary'|'helper'|'together'};
export type NextStepAttempt<T extends string>={fingerprint:string;args:{caseId:T;expectedVersion:number;clientActionId:string;step:CaseNextStep|null}};
/** Keep the original expected version/key after uncertain transport, even if a
 * subscription advances. The server receipt acknowledges without overwriting. */
export function nextStepAttempt<T extends string>(record:{_id:T;version:number},step:CaseNextStep|null,previous:NextStepAttempt<T>|null,makeId:()=>string):NextStepAttempt<T>{
 const normal=step?{text:step.text.trim(),responsible:step.responsible}:null;
 if(normal&&(normal.text.length<5||normal.text.length>600||!['beneficiary','helper','together'].includes(normal.responsible)))throw Error('Write a clear next step.');
 const fingerprint=JSON.stringify([record._id,normal]);
 return previous?.fingerprint===fingerprint?previous:{fingerprint,args:{caseId:record._id,expectedVersion:record.version,clientActionId:makeId(),step:normal}};
}
export function nextStepConflict(error:unknown){return typeof error==='object'&&error!==null&&'data'in error&&typeof error.data==='object'&&error.data!==null&&'code'in error.data&&error.data.code==='CONFLICT';}
export function nextStepWho(who:CaseNextStep['responsible'],sw:boolean,worker=false){if(worker)return who==='beneficiary'?(sw?'Mwombaji':'Person'):who==='helper'?(sw?'Msaidizi':'Helper'):(sw?'Pamoja':'Together');return who==='beneficiary'?(sw?'Wewe':'You'):who==='helper'?(sw?'Msaidizi wako':'Your helper'):(sw?'Wewe na msaidizi':'You and your helper');}
export const activeNextStepStatus=(status:string)=>['assigned','appointment_scheduled','referred','assistance_underway','waiting_for_information','under_review'].includes(status);

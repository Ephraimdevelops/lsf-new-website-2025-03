import type {QueryCtx} from '../_generated/server';
import {referenceDeliveryState,type DeliveryReference} from './referenceDeliveryState';
import {legalEvidenceDelivery,legalEvidenceChangedReply} from './legalEvidenceDelivery';
import {publicReferenceRevision} from './publicReferenceRevision';
import {isCurrentPublicService} from './directoryLifecycle';
import {isParalegalReady} from './paralegalAccess';
import {phoneReferenceKey} from './aiCorrections';
import {PUBLIC_HELP_RESOURCES} from './publicHelpResources';
import {LSF_TOPIC_SOURCES} from './lsfInformation';

export async function answerEvidenceDelivery(ctx:Pick<QueryCtx,'db'>,options:{references:readonly DeliveryReference[];scope:string;requireLegal?:boolean;now?:number}){
 const legal=options.references.filter(ref=>ref.kind==='legal'||/^(?:law|guide):/.test(ref.id));
 const other=options.references.filter(ref=>!legal.includes(ref));
 const result=await legalEvidenceDelivery(ctx,{...options,references:legal});
 const state=await referenceDeliveryState(ctx,other,options.scope);
 const rejected=new Set(state.rejectedIds),now=options.now??Date.now();
 // No fetch, user lookup or model call: external published contacts retain
 // their unconfirmed label. This boundary can enforce reports/suspension only.
 for(const ref of other.slice(0,100)){
  const split=ref.id.indexOf(':'),prefix=ref.id.slice(0,split),raw=ref.id.slice(split+1);
  let valid=!rejected.has(ref.id),revision:string|undefined,currentPhone:string|undefined;
  if(prefix==='service'){
   const id=ctx.db.normalizeId('justice_services',raw),row=id?await ctx.db.get(id):null;
   valid &&= Boolean(row&&isCurrentPublicService(row,now));
   if(row){currentPhone=row.phone;if(ref.revision)revision=await publicReferenceRevision('service',row);}
  }else if(prefix==='paralegal'){
   const id=ctx.db.normalizeId('paralegal_applications',raw),row=id?await ctx.db.get(id):null;
   valid &&= Boolean(row&&!row.syntheticDevelopmentFixture&&isParalegalReady(row));
   if(row){currentPhone=row.phone;if(ref.revision)revision=await publicReferenceRevision('paralegal',row);}
  }else if(prefix==='research'){
   const id=ctx.db.normalizeId('directory_research',raw),row=id?await ctx.db.get(id):null;
   valid &&= Boolean(row&&!row.archived&&row.publicReference&&row.publicReference.reviewDueAt>now);
   if(row?.publicReference){currentPhone=row.publicReference.phone;if(ref.revision)revision=await publicReferenceRevision('research',row.publicReference);}
  }else if(prefix==='lsf-report'){
   const id=ctx.db.normalizeId('documents',raw),row=id?await ctx.db.get(id):null;
   valid &&= Boolean(row&&row.sourceType==='lsf_knowledge'&&row.publicationStatus==='published'&&row.indexingStatus==='ready'&&row.approvalStatus==='approved'&&(row.reviewDueAt??0)>now);
  }else if(prefix==='publisher')valid &&= PUBLIC_HELP_RESOURCES.some(item=>item.id===raw);
  else if(prefix==='lsf')valid &&= Object.prototype.hasOwnProperty.call(LSF_TOPIC_SOURCES,raw);
  else if(prefix==='published-paralegal')valid &&= Boolean(raw)&&process.env.LSF_PUBLIC_PARALEGAL_DIRECTORY_ENABLED==='true';
  else valid=false;
  if(ref.revision&&ref.revision!==revision)valid=false;
  if(ref.phone&&['service','paralegal','research'].includes(prefix)&&phoneReferenceKey(ref.phone)!==phoneReferenceKey(currentPhone))valid=false;
  if(!valid)rejected.add(ref.id);
 }
 const rejectedIds=[...new Set([...result.rejectedIds,...rejected])];
 const blocked=result.blocked||rejectedIds.length>0;
 return {blocked,rejectedIds,reason:blocked?(rejected.size?'reference_evidence_changed':'source_evidence_changed'):undefined};
}
export function answerEvidenceChangedReply(locale:string,reason?:string){
 if(reason!=='reference_evidence_changed')return legalEvidenceChangedReply(locale);
 return locale==='en'
  ? 'I need to recheck those contact or service details before recommending them. You can ask me to find another option; we can continue here.'
  : 'Nahitaji kuhakiki mawasiliano au taarifa za huduma hiyo kabla ya kuipendekeza. Unaweza kuniomba nitafute mbadala; tunaweza kuendelea hapa.';
}

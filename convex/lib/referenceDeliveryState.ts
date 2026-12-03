import type {QueryCtx} from '../_generated/server';
import {phoneReferenceKey} from './aiCorrections';
export type DeliveryReference={id:string;kind:string;phone?:string;revision?:string};
/** Current conversation reports and exact global suspensions, never a global scan. */
export async function referenceDeliveryState(ctx:Pick<QueryCtx,'db'>,references:readonly DeliveryReference[],scope:string){
 const ids=[...new Set(references.map(ref=>ref.id))];
 if(!ids.length)return {rejectedIds:[] as string[]};
 if(!scope||ids.length>100)return {rejectedIds:ids.slice(0,100)};
 const reports=await ctx.db.query('ai_information_reports').withIndex('by_scope',q=>q.eq('scope',scope)).order('desc').take(101);
 if(reports.length>100)return {rejectedIds:ids};
 const excluded=new Set(reports.flatMap(row=>[row.referenceId,...(row.relatedIds??[])]));
 // An old reported contact must not be repeated through another listing that
 // uses the same phone. Read only exposures in this conversation.
 if(excluded.size>200)return {rejectedIds:ids};
 for(const referenceId of references.some(ref=>phoneReferenceKey(ref.phone))?[...excluded]:[]){
  const shown=await ctx.db.query('ai_reference_exposures').withIndex('by_scope_reference',q=>q.eq('scope',scope).eq('referenceId',referenceId)).unique();
  const key=phoneReferenceKey(shown?.phone);if(key)excluded.add(key);
 }
 const rejectedIds:string[]=[];
 for(const id of ids){
  const phoneKeys=[...new Set(references.filter(ref=>ref.id===id).map(ref=>phoneReferenceKey(ref.phone)).filter((key):key is string=>Boolean(key)))];
  let rejected=excluded.has(id)||phoneKeys.some(key=>excluded.has(key));
  const reviews=await ctx.db.query('ai_reference_reviews').withIndex('by_reference',q=>q.eq('referenceId',id)).take(2);
  rejected ||= reviews.length>1||reviews.some(row=>row.suspended);
  for(const key of phoneKeys){
   const byKey=await ctx.db.query('ai_reference_reviews').withIndex('by_reference',q=>q.eq('referenceId',key)).take(2);
   const byPhone=await ctx.db.query('ai_reference_reviews').withIndex('by_phone_suspended',q=>q.eq('phoneKey',key).eq('suspended',true)).first();
   rejected ||= byKey.length>1||byKey.some(row=>row.suspended)||Boolean(byPhone);
  }
  if(rejected)rejectedIds.push(id);
 }
 return {rejectedIds};
}

import { ConvexError, v } from 'convex/values';
import { mutation } from './_generated/server';
import type { MutationCtx } from './_generated/server';
import type { Doc, Id } from './_generated/dataModel';
import { requireCaseAccess, requireCaseWorker, writeAudit } from './lib/hakiYangu';
import { documentRequestAuthorCurrent, documentRequestWorkOpen } from './lib/caseDocumentRequests';
import { normalizeText } from './lib/security';
import { enforceRateLimit } from './lib/rateLimits';
import { createNotification } from './lib/notifications';

async function requireActiveWork(ctx:MutationCtx,record:Doc<'cases'>){
 if(!documentRequestWorkOpen(record)||await ctx.db.query('case_outcomes').withIndex('by_case',q=>q.eq('caseId',record._id)).unique())throw new ConvexError('Document requests can only be answered or added during active assistance.');
}
async function changed(ctx:MutationCtx,caseId:Id<'cases'>,actorId:Id<'users'>,clientActionId:string,metadata:Record<string,unknown>){
 await ctx.db.insert('case_events',{caseId,actorId,clientActionId,type:'document_request_updated',audience:'all',metadata,occurredAt:Date.now()});
 await writeAudit(ctx,actorId,'case.document_request_updated','case',caseId,{changedFieldNames:['documentRequests']});
}
async function replay(ctx:MutationCtx,actorId:Id<'users'>,clientActionId:string,requestId:Id<'case_document_requests'>,operation:string,documentId?:Id<'case_documents'>){
 const prior=await ctx.db.query('case_events').withIndex('by_actor_client',q=>q.eq('actorId',actorId).eq('clientActionId',clientActionId)).unique();
 if(!prior)return false;
 if(prior.type!=='document_request_updated'||prior.metadata?.requestId!==requestId||prior.metadata?.operation!==operation||prior.metadata?.documentId!==documentId)throw new ConvexError('This retry belongs to a different document request action.');
 return true;
}
export const create=mutation({
 args:{caseId:v.id('cases'),expectedCaseVersion:v.number(),clientActionId:v.string(),title:v.string(),reason:v.string()},
 handler:async(ctx,args)=>{
  const {user,caseRecord}=await requireCaseWorker(ctx,args.caseId);
  const clientActionId=normalizeText(args.clientActionId,'Action identity',100),title=normalizeText(args.title,'Document needed',180),reason=normalizeText(args.reason,'Why it is needed',500);
  if(title.length<3||reason.length<5)throw new ConvexError('Explain the document needed and why.');
  const prior=await ctx.db.query('case_document_requests').withIndex('by_requester_client',q=>q.eq('requestedBy',user._id).eq('clientActionId',clientActionId)).unique();
  if(prior){if(prior.caseId!==args.caseId||prior.title!==title||prior.reason!==reason)throw new ConvexError('This retry belongs to a different document request.');return prior._id;}
  if(await ctx.db.query('case_events').withIndex('by_actor_client',q=>q.eq('actorId',user._id).eq('clientActionId',clientActionId)).unique())throw new ConvexError('This action identity is already in use.');
  await requireActiveWork(ctx,caseRecord);
  if(caseRecord.version!==args.expectedCaseVersion)throw new ConvexError({code:'CONFLICT',message:'The case changed. Review it before asking for a document.'});
  const open=await ctx.db.query('case_document_requests').withIndex('by_case_status',q=>q.eq('caseId',args.caseId).eq('status','open')).take(20);
  if(open.length>=20)throw new ConvexError('Review the existing document requests before adding more.');
  await enforceRateLimit(ctx,`document-request:${user._id}`,20,60*60*1000);
  const now=Date.now(),id=await ctx.db.insert('case_document_requests',{caseId:args.caseId,requestedBy:user._id,clientActionId,title,reason,status:'open',version:1,createdAt:now,updatedAt:now});
  await ctx.db.patch(caseRecord._id,{version:caseRecord.version+1,updatedAt:now});
  await changed(ctx,args.caseId,user._id,clientActionId,{requestId:id,operation:'create'});
  await createNotification(ctx,{userId:caseRecord.beneficiaryId,type:'case.updated',titleKey:'notifications.update.title',bodyKey:'notifications.caseUpdated.body',resourceType:'case',resourceId:args.caseId});
  return id;
 }
});
export const respond=mutation({
 args:{requestId:v.id('case_document_requests'),expectedVersion:v.number(),clientActionId:v.string(),response:v.union(v.literal('provided'),v.literal('unavailable')),documentId:v.optional(v.id('case_documents'))},
 handler:async(ctx,args)=>{
  const request=await ctx.db.get(args.requestId);if(!request)throw new ConvexError('Document request not found.');
  const {user,caseRecord}=await requireCaseAccess(ctx,request.caseId);
  if(user._id!==caseRecord.beneficiaryId)throw new ConvexError('Only the beneficiary can answer this document request.');
  const clientActionId=normalizeText(args.clientActionId,'Action identity',100);
  if(args.response==='provided'&&!args.documentId||args.response==='unavailable'&&args.documentId)throw new ConvexError('Choose a document or say it is unavailable.');
  if(await replay(ctx,user._id,clientActionId,request._id,args.response,args.documentId))return request._id;
  await requireActiveWork(ctx,caseRecord);
  if(!await documentRequestAuthorCurrent(ctx,caseRecord,request.requestedBy))throw new ConvexError('This is a previous helper request. Ask your current helper what is needed.');
  if(request.version!==args.expectedVersion||request.status!=='open')throw new ConvexError({code:'CONFLICT',message:'The document request changed. Review its current status.'});
  if(args.documentId){const document=await ctx.db.get(args.documentId);if(!document||document.caseId!==request.caseId||!['pending_review','accepted'].includes(document.status))throw new ConvexError('Choose an available document from this case.');}
  await ctx.db.patch(request._id,{status:args.response,documentId:args.documentId,respondedBy:user._id,version:request.version+1,updatedAt:Date.now()});
  await changed(ctx,request.caseId,user._id,clientActionId,{requestId:request._id,operation:args.response,...(args.documentId?{documentId:args.documentId}:{})});
  await createNotification(ctx,{userId:request.requestedBy,type:'case.updated',titleKey:'notifications.update.title',bodyKey:'notifications.caseUpdated.body',resourceType:'case',resourceId:request.caseId});
  return request._id;
 }
});
export const cancel=mutation({
 args:{requestId:v.id('case_document_requests'),expectedVersion:v.number(),clientActionId:v.string()},
 handler:async(ctx,args)=>{
  const request=await ctx.db.get(args.requestId);if(!request)throw new ConvexError('Document request not found.');
  const {user}=await requireCaseWorker(ctx,request.caseId);
  const clientActionId=normalizeText(args.clientActionId,'Action identity',100);
  if(await replay(ctx,user._id,clientActionId,request._id,'cancel'))return request._id;
  if(request.version!==args.expectedVersion||request.status!=='open')throw new ConvexError({code:'CONFLICT',message:'The document request changed. Review its current status.'});
  await ctx.db.patch(request._id,{status:'cancelled',version:request.version+1,updatedAt:Date.now()});
  await changed(ctx,request.caseId,user._id,clientActionId,{requestId:request._id,operation:'cancel'});
  return request._id;
 }
});

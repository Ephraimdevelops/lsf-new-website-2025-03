import { internalQuery } from './_generated/server';
import type { Doc, Id } from './_generated/dataModel';
import { v } from 'convex/values';
import {routingAffiliation,routingCapacity} from './lib/routineRouting';
import {normaliseRoutingScope} from '../shared/providerRouting';
import {globallySuspendedReferences} from './lib/aiCorrections';
import {isParalegalReady} from './lib/paralegalAccess';

// Maintenance metadata only: never bodies, embeddings, contacts or case data.
export const page = internalQuery({
 args:{table:v.union(v.literal('documents'),v.literal('legal_guides'),v.literal('saada_research_pdfs'),v.literal('directory_research')),cursor:v.optional(v.string())},
 handler:async(ctx,args)=>{
  const result=await ctx.db.query(args.table).paginate({numItems:50,cursor:args.cursor??null});
  const suspended=args.table==='documents'?await globallySuspendedReferences(ctx):new Set<string>();
  const rows=await Promise.all(result.page.map(async record=>{
   const row=record as unknown as Record<string,unknown>;
   const keys=args.table==='documents'?['title','publisher','sourceType','publicationStatus','reportingPeriod','effectiveDate','indexingStatus','approvalStatus','reviewDueAt','sourceUrl','jurisdiction','versionLabel','contentCategory','language','processedAt']
    :args.table==='legal_guides'?['titleEn','titleSw','status','reviewDueAt','jurisdiction']
    :args.table==='saada_research_pdfs'?['title','researchSourceId','archived']:['title','archived'];
   const metadata:Record<string,unknown>=Object.fromEntries([['id',record._id],...keys.filter(k=>row[k]!==undefined).map(k=>[k,row[k]])]);
   metadata.auditProjectionVersion=2;
   if(args.table==='documents'){
    const source=record as Doc<'documents'>;
    const hasChunks=Boolean(await ctx.db.query('embeddings').withIndex('by_documentId',q=>q.eq('documentId',source._id)).first());
    metadata.hasIndexedPassages=hasChunks;metadata.hasReviewer=Boolean(source.reviewedBy);
    metadata.currentApprovedIndexed=source.approvalStatus==='approved'&&source.indexingStatus==='ready'&&(source.reviewDueAt??0)>Date.now()&&hasChunks;
    metadata.currentLegalEvidence=metadata.currentApprovedIndexed===true&&source.sourceType==='legal_reference'&&!suspended.has('law:'+source._id);
    metadata.currentPublishedLsfEvidence=metadata.currentApprovedIndexed===true&&source.sourceType==='lsf_knowledge'&&source.publicationStatus==='published'&&!suspended.has('lsf-report:'+source._id);
   }
   if(args.table==='directory_research'){
    const entry=record as Doc<'directory_research'>;
    metadata.kind=entry.kind;metadata.hasPublicReference=Boolean(entry.publicReference);
    metadata.publicReferenceCurrent=Boolean(entry.publicReference&&(entry.publicReference.reviewDueAt??0)>Date.now());
    metadata.publicReferenceScope=entry.publicReference?.scope??null;
   }
   if(args.table==='saada_research_pdfs'){
    const storageId=(row.indexingStorageId??row.storageId) as Id<'_storage'>;
    const doc=await ctx.db.query('documents').withIndex('by_storageId',q=>q.eq('storageId',storageId)).first();
    metadata.linkedDocumentId=doc?._id??null;metadata.linkedIndexingStatus=doc?.indexingStatus??null;metadata.linkedApprovalStatus=doc?.approvalStatus??null;
    if(row.indexingDerivative)metadata.ocrReviewStatus=(row.indexingDerivative as {reviewStatus:string}).reviewStatus;
   }
   return metadata;
  }));
  return {isDone:result.isDone,cursor:result.continueCursor,rows};
 }
});
// Scoped maintenance projection: no names, phone numbers, identity documents,
// live locations, agreements, application narratives or case details leave it.
export const providerPage=internalQuery({args:{cursor:v.optional(v.string())},handler:async(ctx,args)=>{
 const result=await ctx.db.query('provider_routing_profiles').paginate({numItems:10,cursor:args.cursor??null});const now=Date.now();
 const rows=await Promise.all(result.page.map(async profile=>{
  let scope;try{scope=normaliseRoutingScope(profile.scope);}catch{scope=null;}
  const affiliation=await routingAffiliation(ctx,profile),capacity=await routingCapacity(ctx,profile,undefined,now);
  const reviewed=profile.status==='approved'&&Boolean(profile.reviewedBy)&&(profile.reviewExpiresAt??0)>now;
  const ownerDeclared=profile.availabilityDeclaredBy===profile.userId&&Boolean(profile.availabilityDeclaredAt)&&(profile.availabilityDeclaredAt??Infinity)<=now;
  return{id:profile._id,providerKey:profile.userId,status:profile.status,reviewCurrent:reviewed,scopeValid:Boolean(scope),ownerDeclared,affiliationReady:Boolean(affiliation),canOffer:capacity.canOffer,currentlyOfferable:reviewed&&ownerDeclared&&Boolean(scope)&&Boolean(affiliation)&&capacity.canOffer,organizationAffiliated:Boolean(profile.organizationId),availability:profile.availability,remainingCapacity:capacity.remainingCapacity,regions:scope?.areas.map(area=>area.region)??[],languages:scope?.languages??[],issues:scope?.issues??[]};
 }));
 return{rows,isDone:result.isDone,cursor:result.continueCursor,scope:'Offerability for some declared scope; a specific request still needs current fit, consent and provider acceptance.'};
}});
// Application readiness, not verification decisions. Never returns the email,
// name, identity/certificate URLs, contact numbers, narratives or login identity.
export const professionalPage=internalQuery({args:{cursor:v.optional(v.string())},handler:async(ctx,args)=>{
 const result=await ctx.db.query('paralegal_applications').paginate({numItems:10,cursor:args.cursor??null});
 const rows=await Promise.all(result.page.map(async application=>{
  const email=application.email.toLowerCase();
  const latest=await ctx.db.query('paralegal_applications').withIndex('by_email',q=>q.eq('email',email)).order('desc').first();
  const accounts=await ctx.db.query('users').withIndex('by_email',q=>q.eq('email',email)).take(2);
  const account=accounts.length===1&&!accounts[0].isDeleted?accounts[0]:null;
  let readyContexts=0,profileCount=0;
  if(account){
   if(await routingAffiliation(ctx,{userId:account._id}))readyContexts++;
   const roles=await ctx.db.query('role_assignments').withIndex('by_user_status',q=>q.eq('userId',account._id).eq('status','active')).collect();
   const organizations=[...new Set(roles.filter(row=>row.role==='paralegal'||row.role==='provider_staff').map(row=>row.organizationId).filter(Boolean))];
   for(const raw of organizations){const organizationId=ctx.db.normalizeId('justice_service_organizations',raw!);if(organizationId&&await routingAffiliation(ctx,{userId:account._id,organizationId}))readyContexts++;}
   profileCount=(await ctx.db.query('provider_routing_profiles').withIndex('by_user',q=>q.eq('userId',account._id)).collect()).length;
  }
  const explicitFixture=application.syntheticDevelopmentFixture===true||/^(?:TEST ONLY\b|SYNTHETIC\b|\[QA\])/i.test(application.fullName);
  return{id:application._id,latestApplication:latest?._id===application._id,status:application.status,explicitFixture,possibleTestLabel:/\bQA\b|\bTEST ONLY\b|\bSYNTHETIC\b/i.test(application.fullName),applicationRegion:application.region,hasIdEvidence:Boolean(application.idDocumentStorageId||application.idDocumentUrl),hasCertificate:Boolean(application.certificateStorageId),hasReviewer:Boolean(application.reviewedBy),verified:application.isVerified===true,onboardingComplete:application.onboardingCompleted===true,ethicsAccepted:Boolean(application.ethicsAcceptedAt),conductAccepted:Boolean(application.codeOfConductAcceptedAt),safeguardingCompleted:Boolean(application.safeguardingTrainingCompletedAt),professionalReady:isParalegalReady(application),unambiguousActiveAccount:Boolean(account),ambiguousAccount:accounts.length>1,readyAffiliationContexts:readyContexts,routingProfileCount:profileCount};
 }));
 const now=Date.now(),training=await ctx.db.query('paralegal_training_modules').withIndex('by_status',q=>q.eq('status','approved')).collect();
 const currentTraining=training.filter(module=>module.reviewDueAt>now);
 return{rows,isDone:result.isDone,cursor:result.continueCursor,resources:{currentApprovedTrainingModules:currentTraining.length,currentRequiredTrainingModules:currentTraining.filter(module=>module.required).length,secureUploadConfigurationPresent:Boolean(process.env.CONVEX_SITE_URL&&process.env.PRIVATE_SCANNER_URL?.startsWith('https://')&&(process.env.PRIVATE_SCANNER_TOKEN?.length??0)>=32),uploadRuntimeTested:false}};
}});
export const organizationPage=internalQuery({args:{cursor:v.optional(v.string())},handler:async(ctx,args)=>{
 const result=await ctx.db.query('justice_service_organizations').paginate({numItems:50,cursor:args.cursor??null});
 return{rows:result.page.map(row=>({id:row._id,verificationStatus:row.verificationStatus,referralAgreementStatus:row.referralAgreementStatus,safeguardingReady:row.safeguardingReady,hasSharingAgreementVersion:Boolean(row.dataSharingAgreementVersion?.trim()),hasFocalContact:Boolean(row.focalPersonPhone||row.focalPersonEmail),hasVerifier:Boolean(row.verifiedBy)})),isDone:result.isDone,cursor:result.continueCursor};
}});
// Internal, aggregate session evidence for authorised maintenance. No capability,
// transcript, facts, contact/reference values, account IDs or API key is returned.
export const websiteSessionState=internalQuery({args:{capabilityHash:v.string()},handler:async(ctx,args)=>{
 if(!/^[a-f0-9]{64}$/.test(args.capabilityHash))throw new Error('Invalid session digest');
 const session=await ctx.db.query('website_ai_sessions').withIndex('by_capability',q=>q.eq('capabilityHash',args.capabilityHash)).unique();
 const turns=session?await ctx.db.query('website_ai_turns').withIndex('by_session',q=>q.eq('sessionId',session._id)).collect():[];
 const scope=session?'website:'+session._id:null;
 const reports=scope?await ctx.db.query('ai_information_reports').withIndex('by_scope',q=>q.eq('scope',scope)).collect():[];
 const exposures=scope?await ctx.db.query('ai_reference_exposures').withIndex('by_scope',q=>q.eq('scope',scope)).collect():[];
 const month=new Date().toISOString().slice(0,7);
 const shared=await ctx.db.query('ai_usage_months').withIndex('by_month',q=>q.eq('month',month)).unique();
 const guest=await ctx.db.query('website_ai_spend').withIndex('by_month',q=>q.eq('month',month)).unique();
 const spending=(row:typeof shared|typeof guest)=>row?{committedMicroUsd:row.committedMicroUsd,reservedMicroUsd:row.reservedMicroUsd}:null;
 return{checkedAt:Date.now(),exists:Boolean(session),revoked:session?.revoked??null,createdAt:session?.createdAt??null,expiresAt:session?.expiresAt??null,consentVersion:session?.consentVersion??null,storedTurns:turns.length,savedFactCount:session?Object.keys(session.facts??{}).length:0,reportCount:reports.length,exposureCount:exposures.length,turnStates:turns.map(turn=>({status:turn.status,locale:turn.locale})),spending:{month,shared:spending(shared),guest:spending(guest),unpricedCalls:shared?.unpricedCalls??0}};
}});
export const websiteRetentionState=internalQuery({args:{createdAt:v.array(v.number())},handler:async(ctx,args)=>{
 if(args.createdAt.length>10||args.createdAt.some(value=>!Number.isSafeInteger(value)||value<=0))throw new Error('Use at most ten known test-session creation times.');
 const now=Date.now();
 const knownSessions=await Promise.all(args.createdAt.map(async createdAt=>{
  const matches=await ctx.db.query('website_ai_sessions').filter(q=>q.eq(q.field('createdAt'),createdAt)).take(2);
  return{createdAt,matches:matches.length,revoked:matches[0]?.revoked??null,expiresAt:matches[0]?.expiresAt??null};
 }));
 const expired=await ctx.db.query('website_ai_sessions').withIndex('by_expiry',q=>q.lte('expiresAt',now)).take(101);
 const turns=await ctx.db.query('website_ai_turns').take(1);
 return{checkedAt:now,knownSessions,expiredSessionsObserved:expired.length,expiredCountIsLowerBound:expired.length===101,anyStoredGuestTurns:turns.length>0};
}});
export const uploadDiagnostics=internalQuery({args:{},handler:async ctx=>{
 const rows=await ctx.db.query('managed_uploads').order('desc').take(50);
 return rows.filter(r=>r.purpose==='ai_source').map(r=>({id:r._id,createdAt:r.createdAt,status:r.status,researchSourceId:r.researchSourceId,diagnosticCode:r.diagnosticCode,scannerHttpStatus:r.scannerHttpStatus,scannerVersion:r.scannerVersion,definitionsUpdatedAt:r.definitionsUpdatedAt}));
}});

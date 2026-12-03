import {internalMutation, internalQuery} from './_generated/server';
import {v} from 'convex/values';
import {globallySuspendedReferences} from './lib/aiCorrections';
// Organisation reports are public factual references after independent approval,
// never evidence for a legal rule. Drafts and expired sources cannot be searched.
export const searchApproved=internalQuery({args:{search:v.string()},handler:async(ctx,args)=>{
 if(!args.search.trim()||args.search.length>400)return [];
 const aliases:Record<string,string>={wanufaika:'beneficiaries',wanawake:'women',watoto:'children',watu:'people',wasaidizi:'paralegals',mafunzo:'training',mikoa:'regions',wilaya:'districts',fedha:'financial',bajeti:'budget',mapato:'income',matumizi:'expenditure',historia:'history',takwimu:'statistics',mkakati:'strategy',kazi:'work',inafanya:'empowerment'};
 const stop=new Set(['lsf','legal','services','facility','what','which','when','does','about','please','tell','nini','gani','naomba','kuhusu','mwaka','report','annual','summary','your','that','this','have']);
 const terms=[...new Set(args.search.toLowerCase().split(/[^\p{L}\p{N}]+/u).map(t=>aliases[t]??t).filter(t=>t.length>3&&!stop.has(t)))].slice(0,14);
 const years=[...args.search.matchAll(/\b20\d{2}\b/g)].map(x=>x[0]);
 const query=terms.filter(t=>!/^20\d{2}$/.test(t)).join(' ')||'legal empowerment';
 const excluded=await globallySuspendedReferences(ctx);
 const docs=(await ctx.db.query('documents').withIndex('by_approval_status',q=>q.eq('approvalStatus','approved')).collect()).filter(d=>d.sourceType==='lsf_knowledge'&&d.publicationStatus==='published'&&d.indexingStatus==='ready'&&(d.reviewDueAt??0)>Date.now()&&!excluded.has('lsf-report:'+d._id)&&(!years.length||years.some(y=>(d.reportingPeriod??d.title).includes(y)))).slice(0,60);
 const groups=await Promise.all(docs.map(async document=>({document,chunks:await ctx.db.query('embeddings').withSearchIndex('search_text',q=>q.search('text',query).eq('documentId',document._id)).take(3)})));
 return groups.flatMap(({document,chunks})=>chunks.map(chunk=>({chunk,document,score:terms.filter(t=>chunk.text.toLowerCase().includes(t)).length}))).sort((a,b)=>b.score-a.score||String(b.document.reportingPeriod??'').localeCompare(String(a.document.reportingPeriod??''))).slice(0,5).map(({chunk,document})=>({sourceId:'lsf-report:'+document._id,title:document.title,publisher:document.publisher,reportingPeriod:document.reportingPeriod,edition:document.versionLabel,category:document.contentCategory,url:document.sourceUrl,text:chunk.text.slice(0,2500),evidenceType:'organisation_information' as const,note:'State the report year for every figure. Historical figures are not current totals. Historical phone numbers, office addresses and named staff are dated report information, not verified current directory contacts. Do not add together overlapping annual/narrative/summary reports. Project narrative figures apply only to that project; strategy targets are plans, not achieved results. This report is not legal authority, live availability, eligibility or proof of a referral.'}));
}});

export const approvePublished=internalMutation({
 args:{reviewerId:v.id('users'),note:v.string()},
 handler:async(ctx,args)=>{
  const now=Date.now();
  const docs=(await ctx.db.query('documents').withIndex('by_approval_status',q=>q.eq('approvalStatus','pending')).collect())
   .filter(d=>d.sourceType==='lsf_knowledge'&&d.publicationStatus==='published'&&d.indexingStatus==='ready'&&!(d.curationFlags?.length)&&(d.reviewDueAt??0)>now);
  const approved:string[]=[];
  for(const doc of docs){
   const chunk=await ctx.db.query('embeddings').withIndex('by_documentId',q=>q.eq('documentId',doc._id)).first();
   if(!chunk)continue;
   await ctx.db.patch(doc._id,{approvalStatus:'approved',reviewedBy:args.reviewerId,reviewNote:args.note,lastReviewedAt:now,approvedAt:now});
   await ctx.db.insert('audit_logs',{action:'saada.document_approved',entityType:'document',entityId:doc._id,userId:args.reviewerId,timestamp:now,metadata:{title:doc.title,previousStatus:'pending'}});
   approved.push(doc.title);
  }
  return {approvedCount:approved.length,approved};
 }
});

export const upsertApprovedTextSource=internalMutation({
 args:{
  title:v.string(),
  text:v.string(),
  storageId:v.id('_storage'),
  reportingPeriod:v.string(),
  versionLabel:v.string(),
  contentCategory:v.string(),
  reviewerId:v.id('users'),
 },
 handler:async(ctx,args)=>{
  const existing=(await ctx.db.query('documents').collect())
   .find(d=>d.sourceType==='lsf_knowledge'&&d.title===args.title);
  if(existing){
   if(existing.indexingStatus!=='ready')await ctx.db.patch(existing._id,{approvalStatus:'pending',indexingStatus:'processing'});
   return {documentId:existing._id,needsIndex:existing.indexingStatus!=='ready',generation:existing.indexingGeneration??1};
  }
  const now=Date.now();
  const documentId=await ctx.db.insert('documents',{
   sourceType:'lsf_knowledge',
   publicationStatus:'published',
   reportingPeriod:args.reportingPeriod,
   title:args.title,
   text:args.text,
   storageId:args.storageId,
   type:'text',
   publisher:'Legal Services Facility (LSF)',
   jurisdiction:'national',
   language:'en',
   contentCategory:args.contentCategory,
   versionLabel:args.versionLabel,
   reviewDueAt:1800176400000,
   approvalStatus:'pending',
   indexingStatus:'processing',
   indexingGeneration:1,
   indexingUpdatedAt:now,
   uploadedAt:now,
  });
  return {documentId,needsIndex:true,generation:1};
 }
});

export const upsertApprovedLegalReference=internalMutation({
 args:{
  title:v.string(),
  text:v.string(),
  storageId:v.id('_storage'),
  versionLabel:v.string(),
  contentCategory:v.string(),
  publisher:v.string(),
  type:v.optional(v.string()),
  sourceUrl:v.optional(v.string()),
  forceReplace:v.optional(v.boolean()),
 },
 handler:async(ctx,args)=>{
  const existing=(await ctx.db.query('documents').collect())
   .find(d=>d.sourceType==='legal_reference'&&d.title===args.title);
  if(existing){
   if(!args.forceReplace&&existing.approvalStatus==='approved'&&existing.indexingStatus==='ready'){
    return {documentId:existing._id,needsIndex:false,generation:existing.indexingGeneration??1};
   }
   if(args.forceReplace){
    const oldChunks=await ctx.db.query('embeddings').withIndex('by_documentId',q=>q.eq('documentId',existing._id)).collect();
    for(const c of oldChunks) await ctx.db.delete(c._id);
   }
   await ctx.db.patch(existing._id,{
    text:args.text,
    storageId:args.storageId,
    type:args.type??existing.type,
    sourceUrl:args.sourceUrl??existing.sourceUrl,
    approvalStatus:'pending',
    indexingStatus:'processing',
    indexingGeneration:(existing.indexingGeneration??0)+1,
    indexingUpdatedAt:Date.now(),
    reviewDueAt:1800176400000,
   });
   return {documentId:existing._id,needsIndex:true,generation:(existing.indexingGeneration??0)+1};
  }
  const now=Date.now();
  const documentId=await ctx.db.insert('documents',{
   sourceType:'legal_reference',
   publicationStatus:'published',
   title:args.title,
   text:args.text,
   storageId:args.storageId,
   type:args.type??'text',
   sourceUrl:args.sourceUrl,
   publisher:args.publisher,
   jurisdiction:'tanzania_mainland',
   language:'bilingual',
   contentCategory:args.contentCategory,
   versionLabel:args.versionLabel,
   reviewDueAt:1800176400000,
   approvalStatus:'pending',
   indexingStatus:'processing',
   indexingGeneration:1,
   indexingUpdatedAt:now,
   uploadedAt:now,
  });
  return {documentId,needsIndex:true,generation:1};
 }
});

export const approveLegalReference=internalMutation({
 args:{documentId:v.id('documents'),note:v.optional(v.string())},
 handler:async(ctx,args)=>{
  const now=Date.now();
  await ctx.db.patch(args.documentId,{
   approvalStatus:'approved',
   approvedAt:now,
   lastReviewedAt:now,
   reviewDueAt:1800176400000,
   reviewNote:args.note??'Approved Tanzanian statutory reference for Saada AI RAG.',
  });
 }
});

// Development draft taxonomy maintenance only, through the existing admin API.
// Explicitly reviewed PDF rows are selected below; this is not automatic approval.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { anyApi } from 'convex/server';
import { qaSession } from './test-support/qa-clerk-session.mjs';
import { sourceMetadataFields,sourceMetadataSnapshot,normalizeSourceMetadata } from '../convex/lib/saadaSourceMetadata.ts';

const args=process.argv.slice(2),apply=args[0]==='--apply';if(apply)args.shift();
if(args.length!==2)throw Error('Use [--apply] PRIVATE_REVIEW_PACKET PENDING_PDF_EVIDENCE');
const packet=JSON.parse(fs.readFileSync(args[0],'utf8')),evidence=JSON.parse(fs.readFileSync(args[1],'utf8'));
// Fail closed if a different evidence collection is supplied. Rows were reviewed
// for genre from actual extracted PDF headings, not just the database titles.
if(createHash('sha256').update(fs.readFileSync(args[1])).digest('hex')!=='95ea0d4ce20e2a9349c7a51cf91bbd227c51e81125dbe5b188f9b0655d09fd00')throw Error('Use the explicitly reviewed evidence collection');
// Keep the unreadable item, directory and nonbinding strategic/shelter policy
// material for a distinct review. The two corrected sources are already typed.
const heldRows=new Set([9,12,84,85,86,89,95,107]);
const selected=evidence.records.map((row,index)=>({row,index})).filter(({index})=>!heldRows.has(index));
if(selected.length!==100)throw Error('Unexpected explicitly reviewed selection');
const session=await qaSession('admin'),receipts=[],held=[];
let writes=0;
try{
 let cursor=null;const fresh=[];
 for(let page=0;page<30;page++){
  const result=await session.call('query',anyApi.sara.listDocumentsPage,{status:'pending',paginationOpts:{numItems:20,cursor}});
  fresh.push(...result.page);if(result.isDone){cursor=null;break;}cursor=result.continueCursor;
 }
 if(cursor)throw Error('Incomplete pending traversal');
 const prepared=[];
 for(const {row,index} of selected){
  if(row.copy!=='stored'||row.status!=='pdf_parsed'||row.extractableCharacters<200)throw Error('Insufficient PDF content evidence');
  const originals=packet.documents.filter(item=>item.sourcePdfUrl===row.url&&item.title===row.title);
  if(originals.length!==1)throw Error('Ambiguous original PDF association');
  const original=originals[0],source=fresh.find(item=>item._id===original._id);
  if(!source||source.approvalStatus!=='pending'||source.indexingStatus!=='ready'||source.sourceType!==undefined||sourceMetadataSnapshot(source)!==original.expectedSnapshot)throw Error('Pending source changed since the review export');
  const metadata=Object.fromEntries(sourceMetadataFields.filter(key=>source[key]!==undefined).map(key=>[key,source[key]]));metadata.sourceType='legal_reference';
  try{normalizeSourceMetadata(metadata,Date.now());}catch{held.push({title:source.title,reason:'Existing metadata needs separate correction; no dates or fields were fabricated.'});continue;}
  prepared.push({source,metadata,row,index});
 }
 // All snapshots/metadata are checked before the first mutation. The server
 // rechecks each snapshot transactionally; errors stop the remaining writes.
 for(const {source,metadata,row,index} of prepared){
  if(apply){
   await session.call('mutation',anyApi.sara.updatePendingSourceMetadata,{id:source._id,expectedSnapshot:sourceMetadataSnapshot(source),metadata,reason:`Development metadata maintenance by QA admin, not independent legal approval. Actual stored PDF content inspected for legal-source genre (review row ${index}; SHA256 ${row.sha256}). Classify as law/legal guidance only. Preserve approval=pending, review date, publication state, source text/files, curation flags and unresolved publisher/OCR/amendment/application concerns. No present-day legal correctness certified.`});writes++;
  }
  receipts.push({title:source.title,sourceType:'legal_reference',fieldsChanged:['sourceType'],sourcePdfSha256:row.sha256,approvalStatus:'pending',reviewDateUnchanged:true,curationFlagsUnchanged:true,applied:apply});
 }
 if(apply){
  const after=[];cursor=null;
  do{const page=await session.call('query',anyApi.sara.listDocumentsPage,{status:'pending',paginationOpts:{numItems:20,cursor}});after.push(...page.page);cursor=page.isDone?null:page.continueCursor;if(after.length>300)throw Error('Unexpected verification size');}while(cursor);
  for(const {source,metadata} of prepared){const row=after.find(item=>item._id===source._id);if(!row||row.approvalStatus!=='pending'||sourceMetadataSnapshot(row)!==sourceMetadataSnapshot(metadata)||JSON.stringify(row.curationFlags)!==JSON.stringify(source.curationFlags))throw Error('Post-write verification failed');}
 }
}finally{
 await session.close();
 const checkedAt=new Date().toISOString(),output=`docs/launch/evidence/pending-source-classification-${apply?'applied':'preflight'}-${checkedAt.replace(/[:.]/g,'-')}.json`;
 fs.writeFileSync(output,JSON.stringify({checkedAt,scope:'development pending-source taxonomy only',backendContentWrites:writes,approvalsGranted:0,independentReviewPerformed:false,actorPurpose:'QA administrator maintaining metadata; not legal reviewer',receipts,held,productionChanged:false},null,2)+'\n',{mode:0o600,flag:'wx'});
 console.log(JSON.stringify({output,applied:apply,records:receipts.length,writes,held:held.length,approvalsGranted:0}));
}

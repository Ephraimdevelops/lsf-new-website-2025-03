// Two evidence-backed draft metadata corrections only. QA is the metadata actor,
// never an independent legal reviewer. Defaults to preflight; --apply is explicit.
import fs from 'node:fs';
import { anyApi } from 'convex/server';
import { qaSession } from './test-support/qa-clerk-session.mjs';
import { sourceMetadataFields, sourceMetadataSnapshot, normalizeSourceMetadata } from '../convex/lib/saadaSourceMetadata.ts';

const args = process.argv.slice(2), apply = args[0] === '--apply';
if (apply) args.shift();
if (args.length !== 2) throw Error('Use [--apply] PRIVATE_REVIEW_PACKET SOURCE_IDENTITY_EVIDENCE');
const packet = JSON.parse(fs.readFileSync(args[0],'utf8'));
const evidence = JSON.parse(fs.readFileSync(args[1],'utf8'));
const changes = [
  {
    title: 'Constitution of Zanzibar, English government-hosted copy',
    patch: { sourceType:'legal_reference', title:'Constitution of Zanzibar — English R.E. 2006 (historical copy)', publisher:'Revolutionary Government of Zanzibar; CHRAGG-hosted English copy', versionLabel:'R.E. 2006 English; historical copy, not equivalent to Toleo 2020' },
    reason:'Development metadata correction only by QA admin, not independent legal approval. Downloaded stored and CHRAGG PDFs are byte-identical. Visually inspected page ii header identifies R.E. 2006. Preserve pending status and curation flags; do not treat the recent download URL as a new edition or as equivalent to Kiswahili Toleo 2020. No later-amendment/current-law certification.',
  },
  {
    title:'Labour Laws Amendments Act',
    patch:{ sourceType:'legal_reference', title:'Labour Laws (Amendments) Act, 2025 (Act 4/2025)', versionLabel:'Act 4/2025; Gazette 14 March 2025; legal applicability review pending' },
    reason:'Development metadata correction only by QA admin, not independent legal approval. Stored/OAG PDF bytes match. The 16-page Gazette PDF identifies Act 4/2025 and amendments to Caps 366, 300 and 436. Publication is 14 March 2025. PDF assent date is 4 March; catalogue enactment field differs. Leave effectiveDate unset, preserve pending status/flags/review date, and require independent commencement, application and principal-law reconciliation.',
  },
];
const session = await qaSession('admin');
const receipts=[];
try {
  const fresh=[];let cursor=null;
  do {
    const result=await session.call('query',anyApi.sara.listDocumentsPage,{status:'pending',paginationOpts:{numItems:20,cursor}});
    fresh.push(...result.page);cursor=result.isDone?null:result.continueCursor;
    if(fresh.length>300)throw Error('Unexpected pending queue size');
  } while(cursor);
  const prepared=changes.map(change=>{
    const original=packet.documents.filter(row=>row.title===change.title);
    if(original.length!==1)throw Error('Ambiguous original source');
    const source=fresh.find(row=>row._id===original[0]._id);
    if(!source||source.approvalStatus!=='pending'||source.indexingStatus!=='ready'||source.sourceType!==undefined)throw Error('Source is not the expected unclassified pending edition');
    if(sourceMetadataSnapshot(source)!==original[0].expectedSnapshot)throw Error('Source metadata changed since export');
    const comparison=evidence.comparisons.find(row=>row.title===change.title);
    if(!comparison?.bothPdfCopiesParsed||!comparison.byteIdentical)throw Error('Missing matching publisher PDF evidence');
    const metadata=Object.fromEntries(sourceMetadataFields.filter(key=>source[key]!==undefined).map(key=>[key,source[key]]));
    Object.assign(metadata,change.patch);normalizeSourceMetadata(metadata,Date.now());
    if(metadata.reviewDueAt!==source.reviewDueAt||metadata.effectiveDate!==source.effectiveDate)throw Error('Dates must remain unchanged');
    return{source,change,metadata};
  });
  for(const {source,change,metadata} of prepared){
    if(apply)await session.call('mutation',anyApi.sara.updatePendingSourceMetadata,{id:source._id,expectedSnapshot:sourceMetadataSnapshot(source),metadata,reason:change.reason});
    receipts.push({previousTitle:source.title,title:metadata.title,fieldsChanged:Object.keys(change.patch),reviewDateUnchanged:true,effectiveDateUnchanged:true,approvalStatus:'pending',curationFlagsUnchanged:true,independentLegalApproval:false,applied:apply});
  }
  if(apply){
    // Read back by the renamed titles using the normal paginated review query.
    for(const {source,metadata} of prepared){
      const result=await session.call('query',anyApi.sara.listDocumentsPage,{status:'pending',search:metadata.title,paginationOpts:{numItems:20,cursor:null}});
      const row=result.page.find(item=>item._id===source._id);
      if(!row||sourceMetadataSnapshot(row)!==sourceMetadataSnapshot(metadata)||row.approvalStatus!=='pending'||JSON.stringify(row.curationFlags)!==JSON.stringify(source.curationFlags))throw Error('Post-write metadata verification failed');
    }
  }
} finally { await session.close(); }
const checkedAt=new Date().toISOString();
const output=`docs/launch/evidence/essential-source-metadata-${apply?'applied':'preflight'}-${checkedAt.replace(/[:.]/g,'-')}.json`;
fs.writeFileSync(output,JSON.stringify({checkedAt,scope:'development pending-source metadata only',actorPurpose:'existing QA admin performing metadata maintenance; not a legal reviewer',receipts,backendContentWrites:apply?receipts.length:0,approvalsGranted:0,sourceTextOrFilesChanged:false,reviewerIdentityChanged:false,productionChanged:false},null,2)+'\n',{mode:0o600,flag:'wx'});
console.log(JSON.stringify({output,applied:apply,records:receipts.length,approvalsGranted:0}));

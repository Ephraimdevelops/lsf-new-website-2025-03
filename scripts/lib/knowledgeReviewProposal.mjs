// Proposals only. Classification does not verify a law or grant approval.
export function sourceReviewProposal(source){
 const text=String(source.title??''),base={currentType:source.sourceType??null,currentApproval:source.approvalStatus??'unknown',proposedType:null,backendWriteAllowed:false};
 if(source.approvalStatus==='withdrawn'||source.approvalStatus==='rejected')return{...base,queue:'excluded_history',reason:'Preserve exclusion. Any restoration needs an explicit independent decision.'};
 if(source.sourceType==='lsf_knowledge')return{...base,queue:source.publicationStatus==='draft'?'lsf_draft_hold':source.publicationStatus==='published'?'lsf_published_review':'lsf_publication_unresolved',reason:'Review publication, reporting period and claims independently; never use as legal authority.'};
 if(source.sourceType==='legal_reference')return{...base,queue:'typed_legal_review',reason:'Check the current edition, amendments, jurisdiction and approval evidence.'};
 if(!['approved','pending'].includes(source.approvalStatus))return{...base,queue:'unresolved_legacy',reason:'Approval/provenance is unresolved; do not expose to AI by assigning a type.'};
 if(/\b(?:report|annual|capability|strategy|evaluation|fact sheet)\b/i.test(text))return{...base,queue:'unresolved_legacy',reason:'Possible institutional/historical material. Determine publisher and use explicitly.'};
 const legalGenre=/\b(?:act|constitution|regulations?|rules?|code|ordinance|law|gazette|sheria|katiba|kanuni)\b/i.test(text);
 let publisherOrigin=false;try{const url=new URL(source.sourceUrl);publisherOrigin=url.protocol==='https:'&&(url.hostname.endsWith('.go.tz')||['media.tanzlii.org','tanzlii.org','archive.gazettes.africa'].includes(url.hostname));}catch{}
 if(legalGenre&&publisherOrigin&&source.publisher&&source.versionLabel)return{...base,queue:source.approvalStatus==='approved'?'approved_legacy_law_classification':'pending_legal_classification',proposedType:'legal_reference',reason:'Legal-genre title and recognised repository are classification leads, not proof of authenticity/currentness. Check the document before confirming.'};
 return{...base,queue:'unresolved_legacy',reason:'Insufficient classification evidence; inspect the source and provenance.'};
}

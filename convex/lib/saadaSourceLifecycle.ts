export function requireReadySourceForApproval(source: {
  sourceType?:string;publicationStatus?:string;
  indexingStatus?: string;
  processedAt?: number;
  publisher?: string;
  jurisdiction?: string;
  language?: string;
  contentCategory?: string;
  versionLabel?: string;
  reviewDueAt?: number;
}, hasIndexedChunk: boolean, now: number) {
  if(!['legal_reference','lsf_knowledge'].includes(source.sourceType??''))throw new Error('Choose whether this source is legal guidance or LSF information before approval.');
  if(source.sourceType==='legal_reference'&&!['national','tanzania_mainland','zanzibar'].includes(source.jurisdiction??''))throw new Error('Confirm the applicable legal jurisdiction before approval.');
  if(source.sourceType==='lsf_knowledge'&&source.publicationStatus!=='published')throw new Error('Confirm an authorised published version before approving LSF information for public AI answers. Drafts stay in review.');
  if (source.indexingStatus !== "ready" || !source.processedAt || !hasIndexedChunk) {
    throw new Error("Source indexing must finish with searchable content before approval.");
  }
  if (!source.publisher?.trim() || !source.jurisdiction || !source.language || !source.contentCategory?.trim() || !source.versionLabel?.trim()) {
    throw new Error("Complete source provenance before approval.");
  }
  if (!source.reviewDueAt || source.reviewDueAt <= now) {
    throw new Error("Review due date must be in the future.");
  }
  if (/publisher review pending/i.test(source.publisher)) throw new Error("Confirm the publisher attribution before approval.");
}

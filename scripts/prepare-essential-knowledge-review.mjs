// Read-only development review export. No approvals, metadata edits or model calls.
// Real existing QA authentication is used for inspection, never as a legal reviewer.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { anyApi } from 'convex/server';
import { qaSession } from './test-support/qa-clerk-session.mjs';
import { sourceMetadataSnapshot } from '../convex/lib/saadaSourceMetadata.ts';

const startedAt = new Date().toISOString();
const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'haki-essential-knowledge-'));
fs.chmodSync(directory, 0o700);
const session = await qaSession('admin');
const documents = [], guides = [];
async function traverse(ref, status) {
  const rows = [], seen = new Set();
  let cursor = null;
  for (let page = 0; page < 100; page++) {
    const result = await session.call('query', ref, { status, paginationOpts: { numItems: 20, cursor } });
    if (!Array.isArray(result.page)) throw Error('Invalid review page');
    rows.push(...result.page);
    if (result.isDone) return rows;
    if (typeof result.continueCursor !== 'string' || seen.has(result.continueCursor)) throw Error('Repeated review cursor');
    seen.add(result.continueCursor); cursor = result.continueCursor;
  }
  throw Error('Incomplete review traversal');
}
try {
  for (const status of ['approved', 'pending', 'history']) {
    documents.push(...await traverse(anyApi.sara.listDocumentsPage, status));
    guides.push(...await traverse(anyApi.publications.listLegalGuidesPage, status));
  }
} finally { await session.close(); }
const sourceFields = ['_id','title','sourceType','publicationStatus','reportingPeriod','publisher','jurisdiction','language','contentCategory','versionLabel','effectiveDate','reviewDueAt','approvalStatus','indexingStatus','curationFlags','sourceUrl','sourcePdfUrl','storageUrl','url'];
const guideFields = ['_id','titleEn','titleSw','summaryEn','summarySw','stepsEn','stepsSw','category','jurisdiction','sourceTitle','sourceUrl','publisher','status','reviewDueAt','version','editVersion'];
const packet = {
  startedAt, completedAt: new Date().toISOString(), scope: 'private read-only development review; no independent approval',
  documents: documents.map(row => ({ ...Object.fromEntries(sourceFields.filter(key => row[key] !== undefined).map(key => [key,row[key]])), expectedSnapshot: sourceMetadataSnapshot(row) })),
  guides: guides.map(row => Object.fromEntries(guideFields.filter(key => row[key] !== undefined).map(key => [key,row[key]]))),
};
const filename = path.join(directory, 'source-and-guide-review.json');
fs.writeFileSync(filename, JSON.stringify(packet, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
const evidence = {
  startedAt, completedAt: packet.completedAt, scope: packet.scope,
  documentCount: packet.documents.length, guideCount: packet.guides.length,
  documentTraversalComplete: true, guideTraversalComplete: true,
  backendContentWrites: 0, approvalsGranted: 0,
  privatePacketSha256: createHash('sha256').update(fs.readFileSync(filename)).digest('hex'),
  limitations: ['QA identity is used for authenticated read-only inspection, not legal or publication approval.', 'Stored guide text and metadata do not establish claim-level legal correctness.'],
};
const output = `docs/launch/evidence/essential-knowledge-review-export-${startedAt.replace(/[:.]/g,'-')}.json`;
fs.writeFileSync(output, JSON.stringify(evidence,null,2) + '\n', { mode:0o600,flag:'wx' });
console.log(JSON.stringify({ output, privatePacket: filename, documents: packet.documents.length, guides: packet.guides.length }));

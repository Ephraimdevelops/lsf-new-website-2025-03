import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summarizeMetadata, summarizePublic, validateMetadataPage } from './lib/liveLaunchInventory.mjs';
test('rejects duplicate metadata and incomplete continuation rather than claiming complete inventory', () => {
  const seen = new Set();
  validateMetadataPage({ rows: [{ id: 'one' }], isDone: false, cursor: 'next' }, seen);
  assert.throws(() => validateMetadataPage({ rows: [{ id: 'one' }], isDone: true }, seen));
  assert.throws(() => validateMetadataPage({ rows: [], isDone: false }, new Set()));
});
test('approval alone never becomes current indexed or legally certified evidence', () => {
  const summary = summarizeMetadata('documents', [{ id: 'secret', title: 'Private title', phone: 'private', approvalStatus: 'approved', indexingStatus: 'ready', reviewDueAt: 10 }, { approvalStatus: 'approved', indexingStatus: 'failed', reviewDueAt: 30 }], 20);
  assert.equal(summary.approvedWithFutureReview, 1);
  assert.equal(summary.approvedReadyWithFutureReview, 0);
  assert.equal(summary.legalEligibility, 'not_established_by_metadata');
  assert.doesNotMatch(JSON.stringify(summary), /secret|Private title|private/);
});
test('limited references and public profiles do not assert total publication or assignability', () => {
  assert.equal(summarizePublic(Array.from({length:8}, () => ({kind:'centre'})), 'references').totalPublished, null);
  const summary = summarizePublic([{ fullName: 'Private person', phone: 'sensitive', region: 'Dar es Salaam' }], 'paralegals');
  assert.equal(summary.assignableProviders, null);
  assert.doesNotMatch(JSON.stringify(summary), /Private person|sensitive/);
});
test('guide approval distribution cannot overwrite the audit observation status', () => {
  const report = { status: 'observed', ...summarizeMetadata('legal_guides', [{ status:'pending', reviewDueAt:30 }], 20) };
  assert.equal(report.status, 'observed');
  assert.deepEqual(report.approvalStatuses, {pending:1});
});

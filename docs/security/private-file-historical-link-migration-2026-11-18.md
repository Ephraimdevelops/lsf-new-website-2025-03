# Historical private-file link migration — preparation only

Status: proposed operational procedure; no production/source files copied, rotated, deleted or accessed. Protected delivery is still disabled. This is not a retention-policy approval or evidence that previously issued links were revoked.

## Why a separate migration is required

The new authenticated HTTP path stops minting direct links only when enabled and after all consumers are compatible. Old reusable storage links can remain usable until the underlying old blob is removed. Re-uploading creates a different storage reference; simply changing a database field or hiding a link cannot invalidate an already delivered URL. Vendor reference: https://docs.convex.dev/file-storage/overview and https://docs.convex.dev/file-storage/serve-files.

## Release prerequisites

1. Complete the private knowledge-source/research/archive upload paths and distinguish deliberately public publications/media from private originals. Source inventory is an index of calls, not proof of their reachability or safety.
2. Demonstrate authenticated HTTP identity propagation in the actual development backend, allowed/denied origins, JWT expiry, role/assignment removal and retention boundaries. Exercise current and older supported web/native clients. A disabled feature flag does not protect already issued links.
3. Test iOS and Android preview/playback and cache lifecycle. Decide whether an old app release must be upgraded before protected-only delivery. Do not silently make private files public to support an old client.
4. Obtain institutional retention/hold/erasure decisions, migration ownership and rollback/deletion authorisation. The existing seven-year consent retention calculation is inherited code, not a newly validated legal policy. A hold preserves evidence but does not make it public or grant new reader roles.

## Read-only inventory and reconciliation

Use a scoped internal operator process, not a public client query or console download. Record counts and pseudonymous record/storage identifiers in an encrypted restricted migration register; never log case narratives, contact details, access tokens, full download URLs or original identity filenames. No live inventory has been run in this checkpoint.

Enumerate references in case documents and voice messages, request attachments (including removed associations), personal documents, referral consents, application identity/certificates/CVs, AI source documents and research/archive originals and derivatives. Include managed-upload receipts and deletion/retention jobs. Search for stored legacy URL fields in those records and in exports/imports. Account for every public reference before treating any blob as private-only. Do not delete a blob still used by another record or a deliberately public resource.

For each reference record: resource kind/id, linked storage id, metadata byte size/type, scan receipt purpose/owner/entity/status, access-policy version, current retention/hold state, reference count, migration disposition and reason. Separate external legacy URLs with no owned storage from migratable internal files; they require controlled re-upload and verification, not a blind server fetch. Missing receipts, conflicting ownership, unresolved hold and mixed public/private references require manual reconciliation.

## Recoverable copy and controlled switch

- Pilot synthetic data first, then a small authorised development batch. Read old bytes through internal storage access; checksum with SHA-256 and compare exact length/type after the new copy. Never route copies through public URLs.
- Persist a migration ledger with expected original ids, replacement ids, checksums, all reference updates and a stable idempotency key. Link replacement managed-upload receipts to verified prior evidence under a reviewed migration rule; never fabricate a clean scanner result. A new independent scan may be required.
- Update every reference atomically or under a resumable, version-checked migration. Concurrent edits, new associations and stale expected ids must stop the item rather than overwrite user data. Keep originals intact until validation completes.
- Confirm permissioned download and denied-user access against new references. Confirm no active reader/export/processor still depends on the old id. Aggregate audit results without private content.
- Only after an explicit reviewed deletion gate, remove each superseded old private blob with no remaining live reference and no unresolved preservation requirement. Deletion is the irreversible boundary: a database rollback cannot restore a deleted old storage object or revive its former URL. Retain an appropriately protected recoverable copy according to the approved policy, not a second public URL.
- Verify the previously issued old URL no longer returns the private file in a restricted test; do not publish that URL or put it in test logs. Verify the replacement remains available only through current authenticated resource access.

## Rollback and acceptance evidence

Before deletion, rollback can restore version-matched original references; it must not reset unrelated edits or permission decisions. After deletion, restore bytes to a new protected object and reconcile references/receipts; the old URL should remain invalid. Use the ledger to resume safely, identify orphan replacement copies and stop failed batches. No automatic deletion of originals or orphan files is authorised by this document.

Required evidence: reconciled inventory counts, checksums, reference/receipt consistency, zero unresolved shared-storage conflicts, role/consent/retention denial tests, denied old-URL checks, client compatibility results, recovery rehearsal, named operator/reviewer approval and deletion audit. D05/C10 and related governance controls stay open until this evidence and institutional decisions exist.

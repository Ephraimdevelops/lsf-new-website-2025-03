# Private knowledge-file delivery checkpoint — 18 November 2026

Implemented and verified locally. No hosted backend activation, production promotion, file rotation or record migration.

## Behaviour

AI source PDF list/detail/history projections now use authenticated resource references when protected delivery is enabled. Both the web resource manager and native source-review detail use the protected open control, including previous source versions. Admin/staff review access remains separate from approval for use in AI answers: rejected, withdrawn, pending or historical PDFs remain available to authorised reviewers, without making them eligible for retrieval.

Research original and OCR-review copy projections use separate references. The original and machine transcription cannot be substituted through a client-selected storage id. Admin/staff authority and a clean, purpose-bound AI-source upload receipt are checked at each download. A derivative must still be linked as a derivative on that research record. Archived originals remain reviewable by these roles; archiving does not delete evidence or make it public. A missing, rejected or incorrectly scoped scan receipt refuses delivery. Legacy files without valid receipts require reconciliation before activation; no clean scan is fabricated.

Existing limits remain distinct: research originals up to 50 MiB, AI indexing sources and research indexing copies up to 15 MiB, other private downloads up to 20 MiB. The shared client and HTTP server apply the same kind-specific bounds. Native source PDF review covers the 15 MiB source category; there is no new native archive-original viewer in this checkpoint. A larger archive would require an explicit native cache/viewer capacity decision rather than a silent limit increase.

Source ingestion now reads bytes through backend storage after reviewer role and owned-clean-upload authorisation. It checks non-empty PDF type, the 15 MiB cap and actual byte length before extraction and indexing. It no longer creates or fetches a reusable storage link. Upload receipts verify stored PDF metadata directly instead of generating a URL to check existence. Embedding model, metering, index recovery, source provenance, independent approval and retrieval eligibility remain unchanged.

Web archive-to-index preparation understands authenticated downloads, retaining the legacy path only while the feature is disabled. Account changes and unmount abort the download/transfer and prevent late results from updating the new screen or initiating the next linking/indexing step. The source transfer helper removes its abort listener on completion and ignores late progress/results after cancellation. A backend action already legitimately issued before cancellation may finish; cancellation does not undo an accepted server operation or erase an uploaded file. Existing receipt/recovery controls remain necessary.

## Evidence

- Permission-free regression suite: 894/894 passed. Seven listener-dependent private scanner tests remain explicitly excluded; their prior evidence is separately dated.
- Four new source gateway/projection tests verify current role denial, clean receipt/purpose/type checks, exact document/original/derivative links, historical review projection and separate size boundaries.
- Three new tests exercise the actual ingestion action with isolated PDF/index/provider dependencies: authorisation precedes byte access, no public URL/fetch is used, and malformed/type/size/changed bytes stop before parsing/indexing. The successful data-flow test uses an already indexed claim and makes no paid provider call; it does not certify real PDF extraction or hosted embedding acceptance.
- New upload cancellation and receipt metadata denial tests are included in the aggregate total. Existing independent approval/index-recovery tests continue to pass.
- Web/Node and native types, fresh web build/security checks passed. Existing large-bundle/dependency warnings remain. Offline Expo web export passed to `/tmp/haki-source-private-mobile-web`; it is a build check, not native device acceptance.
- Local AST inventory: 17 remaining direct URL calls across eight files; one is the disabled-mode private compatibility adapter. The others concern editorial assets, profile images and a generic image helper, requiring contextual/publication-data review. The reduced count alone does not prove private URL retirement or data cleanliness.

## Remaining gates

Actual HTTP JWT propagation/CORS, compatible client rollout and iOS/Android PDF/audio/cache acceptance remain unverified. Protected delivery stays disabled. Previously issued URLs are still outstanding; follow `docs/security/private-file-historical-link-migration-2026-11-18.md` only after scoped operational authorisation and retention/hold decisions. No deletion was performed.

Audit existing publication/profile/media references, external legacy URLs and shared-storage references before rotating private blobs. Preserve deliberately public images/publications and the current homepage. Missing scan receipts and external-only source files require a controlled reconciliation/re-upload route. Broad staff review authority, retention policy and institutional governance remain open; no D05/C10 or other control is closed by these local tests.

Next product work remains organisation coordinator/handover screens and appointment reconciliation, followed by shared AI clarification, results-first Find, directory/RAG validation, exception operations and full launch acceptance under the original 72-task plan.

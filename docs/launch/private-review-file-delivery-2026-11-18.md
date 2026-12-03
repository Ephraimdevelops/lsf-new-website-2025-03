# Private review-file delivery checkpoint — 18 November 2026

Implemented locally; not activated on any hosted backend. No production push or user-record mutation.

## Added protection

The existing authenticated HTTP file gateway now accepts linked paralegal application identity, certificate and CV references, plus referral consent evidence. References contain a resource kind and record id, never a client-selected storage id or actor. The gateway rechecks authority on every fetch and records a minimal access-authorised audit event. Existing byte-size, MIME, origin, no-cache and rate limits remain; no new model calls or dependencies were added.

Application files preserve the current admin/staff review roles. Applicants, providers and supervisors do not gain reviewer-file access. The exact file must be linked on the application and retain a clean application-purpose managed-upload receipt. Upload submission already verifies ownership; files are not made public by profile approval. The protected projection omits legacy external CV/identity links and returns per-file references instead. Records with external URLs and no owned storage need controlled re-upload, not an automatic external fetch.

Consent evidence preserves the existing admin/staff/supervisor review roles and checks the recorder's clean case-bound consent upload receipt. Download refuses expired retention, including an elapsed timestamp before the scheduled expiry job runs; a recorded hold preserves reviewer access. The projection suppresses expired evidence links in both legacy and protected modes. Missing retention data fails closed and requires review. Evidence-file review is separate from the beneficiary's permission to share case information; withdrawing referral permission does not automatically erase a retained audit record or grant destination providers access to it.

Web application review and staff referral controls, and their native application/referral detail screens, use the shared protected open control. Approval presence checks understand protected descriptors rather than requiring a public URL. The original final decision, independent review and role rules remain. Native temporary-file/cache and account/screen cancellation controls are reused.

## Verification

- 885/885 permission-free local checks passed. This excludes the seven listener-dependent private scanner tests whose earlier evidence is separately dated.
- Four new behaviour tests exercise actual gateway/projection handlers: reviewer denial and role removal, linked file/scan/purpose/case guards, retention/hold boundaries, protected projections and legacy compatibility. These are included in the aggregate count.
- Web/Node and native type checks passed. Fresh web build and security checks passed; existing dependency/bundle warnings remain.
- Offline Expo web export passed to `/tmp/haki-review-files-mobile-web`; this is build evidence, not physical-device acceptance.
- Inventory: 27 direct URL calls across 12 files, including 11 private/processing-boundary candidates. Classification now explicitly includes AI source/research/indexing modules. Counts are not security completion percentages.

## Still open

AI source/research/archive original and derivative delivery, server-only indexing URL removal and contextual public-media review; historical-link migration; actual HTTP/JWT/CORS and native device acceptance; broad staff review least-privilege review; institutionally approved retention/holds. The prepared migration procedure is in `docs/security/private-file-historical-link-migration-2026-11-18.md`; it performs no deletion or rotation.

The protected-delivery flag remains off. Historical links are not revoked. No governance control is marked closed by this checkpoint. The larger launch plan still includes organisation handover/grant screens and appointment reconciliation, shared AI clarification, results-first Find, directory/RAG/data validation, operational alerts and institutional release gates.

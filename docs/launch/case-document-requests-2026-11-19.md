# Specific document requests during assistance

19 November 2026. Local source implementation; no deployment, real request, upload, provider assignment or public data change.

Authorised case workers can request a document with a short name and explanation of why it is needed. Beneficiaries can select an available document already added to the same private case or say they do not have it, without having to provide an explanation. Existing scanned-upload and document-review flows remain authoritative. A provided document is not automatically accepted; its own review status remains unchanged. If another document is needed after rejection, the helper can explain it in a new request.

Requests appear in existing web/mobile document areas, with a case-overview shortcut for current requests. Staff case management also exposes request creation/cancellation. Copy is English/Kiswahili and distinguishes waiting, provided, unavailable, cancelled and historical requests. The panels issue no AI call. Clients without the additive backend capability expose no new mutation control.

## Authority and lifecycle

- New private `case_document_requests` records hold purpose, author, status, linked case document, version and retry identity. No public directory/RAG access was added.
- Create/cancel use the existing case-worker gate. Only the case beneficiary may respond. Responding verifies current request-author authority, active assistance, request version and document ownership by case; rejected or cross-case documents cannot satisfy a request.
- Routine requests require accepted current sharing. Revocation removes the former worker's access and makes the old request historical. A new worker with current case authority may cancel an outstanding historical request. The person is not asked to follow a former helper's request.
- Create and response/cancellation receipts prevent duplicate events and notifications on uncertain retries. Case/request conflicts require a new explicit attempt. Twenty open requests per case and creation rate limits bound accumulation.
- Private case events retain request/action identities. Audit records and generic notifications omit document names, purposes and contents. Existing authenticated file delivery controls remain responsible for access to actual documents.
- Outstanding open requests block outcome/status completion and closure until answered or cancelled. An unavailable document does not itself prevent assistance or require a replacement. Outcome recording does not silently cancel requests. Requests do not automatically resolve a case, book an appointment or expand sharing.

## Verification and limits

All 1,063 local contract tests passed, explicitly excluding seven scanner tests. Seventeen new checks cover real handler permission/lifecycle cases, accepted/revoked routine sharing, cross-case/rejected documents, unavailable responses, closure/outcome gates, request caps, unchanged file-review status, stable retries, web/native callback locking, stale versions, departure and old-backend gating. Web/Node, backend and mobile type checks passed. Web build/security passed (478 public functions); offline Expo web export passed. Local API declarations match 164 modules without network/deployment.

These checks do not prove native layout or hosted upload/delivery behaviour. No new physical-device test, hosted schema activation, private-file rollout or scanner run occurred. Existing historical URL handling and institutional retention/erasure decisions remain open. The new request/purpose category must be included in the approved case-record retention and rights-request procedures. Actual provider/beneficiary acceptance, supervision/completion handling and launch controls remain required; L36 stays in progress.

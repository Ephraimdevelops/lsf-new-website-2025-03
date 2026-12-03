# Continuing case access checkpoint

18 November 2026. Local development source only. No production configuration, live roles, agreements or files were changed. New routing remains disabled and the backend has not been activated.

## Source finding and fix

The generic case-participant helper previously checked active role, an independent-scope decision or verified organisational membership, but did not consistently validate an accepted routine sharing record against current professional/organisational conditions. Initial acceptance had stronger checks than continuing access.

`convex/lib/routineCaseAccess.ts`, now called through `canAccessCaseParticipant`, requires the matching accepted consent/assignment/profile/request and valid participant identity. Suspended profiles, revoked or inconsistent sharing, ended assignments, unverified professional readiness, changed independent affiliation, withdrawn requests, suspended organisational agreements, changed agreement versions, revoked membership and missing safeguarding readiness block routine worker access.

This shared path covers direct case access, accepted-request detail, work lists, messages, documents, tasks, appointments, presence and notification eligibility where their existing callers use the helper. Tests exercise representative direct read/write and list handlers. This is not a claim that every endpoint/privileged role in the platform has been independently audited.

Pausing intake, reaching capacity, requesting a new intake-scope review or its expiry does not automatically abandon existing accepted work. Continuing permission still requires current professional, sharing and organisational authority. Intake-scope review and continuing-access policy must receive institutional review before enablement. No new or broader authority is created by this distinction.

Beneficiaries retain their own case history. Existing admin/supervisor privileges and legacy staff-managed case paths are unchanged; their separate least-privilege/governance review remains open.

## Initial offer brief

`assignmentInbox` now revalidates routine offer permission, expiry, request/context, current scope, professional/organisation eligibility and capacity before returning a brief. Missing routing consent cannot use the legacy inbox path to expose an automatic case. Routine projections omit the beneficiary ID, original request ID, creator/offering owner ID and unrelated full-record fields. Legacy offer projections remain compatible.

This does not recall a brief already legitimately disclosed or downloaded. It prevents future app/query access when the current permission is invalid.

## Verification

- Full permission-free aggregate regression passed **861/861**, explicitly excluding the seven listener-dependent private scanner tests. Their earlier passing evidence remains dated separately.
- The routine handler suite passed 41/41, covering current-authority changes across case details, message/document/task reads, upload URL issuance, message/task writes and work/conversation/document/appointment/task lists; owner history remains accessible. Pending offer minimality/withdrawal and continued accepted work while new intake is paused are also covered.
- Web/Node, backend and native types passed. Fresh web build/security passed (471 public functions classified); existing bundle warnings remain. Local declarations regenerated for 150 modules without network/deployment; whitespace checks passed.
- Synthetic handler evidence is not hosted, offline-cache, physical-device, penetration-test or institutional acceptance.

## Separate open file-delivery gate

The source still uses direct `storage.getUrl()` links for some private records. Convex documents that a holder can reuse such a URL without another application permission check; changing access requires checking authorization when serving file bytes. Previously issued URLs require deletion/re-upload to revoke them. Storage IDs themselves are not direct file URLs. See [Convex file security model](https://docs.convex.dev/file-storage/overview) and [private file serving](https://docs.convex.dev/file-storage/serve-files).

Therefore the new query guards must **not** be described as revoking previously issued file URLs. The local AST inventory `docs/security/storage-delivery-inventory-2026-11-18.json` records call sites without inspecting live user files or URLs. Private downloads, draft media, voice/personal documents, review evidence, public assets and server-only processing need contextual classification and migration.

Next: implement authenticated per-request private-file delivery and supported web/native consumers; keep intentionally public assets separate. Prepare a reviewed migration/rotation plan for old private URLs, including all references, checksums, rollback, retention/holds and actual institutional approval before any destructive real-data change. No file deletion, re-upload, external migration or assertion of historical URL revocation occurred here. Organisation handover/grant controls and appointment reconciliation also remain unfinished.

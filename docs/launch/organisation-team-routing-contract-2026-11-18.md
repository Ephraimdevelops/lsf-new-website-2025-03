# Organisation team routing contract

18 November 2026. Implementation contract for L37. The later organisation-handover-backend-2026-11-18.md records a partial backend implementation; user interfaces, live acceptance and approval of broader access remain unfinished. It preserves the current named-recipient sharing boundary. Production push remains deferred.

## Existing behaviour

A reviewed provider profile names one worker and, where applicable, one organisation. `routingAffiliation` checks current membership, professional readiness where required, verified organisation status, safeguarding readiness and an active sharing agreement/version. The beneficiary selects that named worker. After acceptance, that worker gains scoped case access. Another member of the same organisation does not automatically gain access. The current backend prevents staff reassignment of routine cases from bypassing this permission.

`providerRouting.setupOptions` exposes only the signed-in person's eligible contexts. Each worker declares their own capacity. Neither a public directory entry nor an organisation listing grants a login, coordinator authority, professional eligibility or access to private requests.

## Required coordinator journey

1. An explicitly authorised organisation coordinator uses a verified organisational provider profile. When selected as the named recipient, they review the limited offer and accept or decline. There is no LSF prereview of every ordinary request.
2. After acceptance, the coordinator can help directly or propose an eligible colleague within the same current organisation. They see only their authorised cases. Operational team coverage/capacity views must not expose unrelated beneficiaries or private live worker locations.
3. A proposal shows the beneficiary the proposed colleague's name, organisation, supported scope and understandable reason. It does not send their story or files to the colleague.
4. The beneficiary may keep the current helper, decline the proposal or explicitly authorise the new named recipient. Current assistance remains until that decision; declining a proposal does not close their unresolved need.
5. On confirmation, the backend atomically validates the proposal, source request/context, original permission, new recipient scope/membership/agreement/capacity and fresh disclosure. It ends the previous sharing permission and creates the new offer in the same transaction. If the replacement fails, the transaction must preserve the prior state rather than strand the person after a partial revocation.
6. The new worker must accept before the platform says they are connected. They then receive only the access covered by their own permission. The previous worker's active access ends; historical records follow the approved retention/rights policy.
7. No response, refusal, expired permission, revoked membership or failed delivery gives blanket access to another team member. Offer/proposal expiry and bounded alternatives remain visible. Explicit human support and scoped safety exceptions remain available.

A future organisation-level consent covering a defined team is a different policy and disclosure decision. It is not inferred from the current text naming a worker at an organisation. Implement the fresh named-recipient route first; do not silently broaden `requireCaseAccess` to every organisational member.

## Technical deliverables and remaining acceptance

- Explicit scoped coordinator grants: authorised issuer, current organisation, professional/provider membership, validity/revocation and metadata audit. Granting this must not allow coordinators to approve their own provider scope or declare other workers' capacity.
- Owner-scoped handover proposal records and limited projections for beneficiary/current coordinator. No story, attachment URLs or private contact in the proposal or audit metadata.
- Shared internal offer primitive with existing authorization retained. Transactional owner confirmation must reuse it without impersonating a staff actor or making administrative case functions public.
- Versioned, replay-safe propose/confirm/decline/withdraw operations; at most one open relevant proposal. Permission, context, scope and membership changes invalidate stale proposals. Retries must not create extra offers.
- Web/native coordinator and beneficiary controls, neutral delivery/status, scoped operational metrics and documented failure paths.
- Handler and real-client acceptance: non-member, wrong organisation, revoked coordinator, missing consent, stale scope, capacity race, refusal, expiry, unmount, uncertain commit, replay and rollback.

## Release evidence

Backend source for grants, proposals and transactional owner confirmation now exists with synthetic handler evidence. Keep L37 in progress until the full operations, both clients and live evidence exist and are verified. Formal authority, actual sharing agreements, independent professional review, safeguarding policy and hosted/device acceptance remain launch gates. A passing type check or an organisation's name on a public website cannot close them.

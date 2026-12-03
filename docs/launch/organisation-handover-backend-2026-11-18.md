# Organisation handover backend checkpoint

18 November 2026. Local backend source only. New schema/functions have not been activated. No real authority was granted, provider approved, proposal sent or request transferred. Routing flags remain disabled. No production push, Meta cutover or store publication occurred.

## Implemented backend

- Organisation coordinator authority is a separate scoped, expiring grant. An admin/supervisor can grant/revoke it for a current verified organisational provider; a manager cannot grant it to themselves. A public organisation listing does not create authority or blanket case access.
- Self-only coordinator contexts and paginated organisational team scopes expose permitted capability/availability, current affiliation and aggregate active/reserved capacity. They contain no beneficiary narrative, private contact, case ID or private live location.
- The currently accepted named coordinator can propose an eligible colleague in the same current organisation. Current case participation, professional/organisational permission, coverage, language, capacity and prior-recipient exclusions are checked. Proposals have a neutral bounded reason code, one active proposal at a time, a three-proposal bound per request and an expiry based on the existing default offer window. This is an implementation default, not an approved response-time promise.
- A proposal is not an offer or a disclosure to the target. The current helper retains the original assignment while the beneficiary considers it. The owner sees the proposed name/organisation/reason and whether it remains available. Another member cannot read the request merely because a proposal exists.
- Owner confirmation requires exact request/context/target-scope versions, the named-recipient disclosure and a stable action identifier. Revocation of the previous helper and creation of the replacement offer occur in one mutation transaction through the same internal offer primitive. Public normal submission retains an explicit owner gate; internal callers receive a verified owner/request and the primitive checks their consistency.
- A replacement failure rolls back the previous revocation, case state, notifications and offer. Decline, cancellation, expiry, revoked coordinator authority or changed target permissions/capacity do not silently transfer private information.
- The new helper must accept before gaining case access. The former helper's active participation ends on confirmed replacement. Replays return the existing offer/actual consent status rather than creating another case or assignment.

Scheduled appointments are an explicit blocker for this new proposal path. The coordinator must review/reconcile the existing booking first; no booking is silently reassigned, confirmed or cancelled. The broader appointment/referral handover journey still needs completion and acceptance before broad release.

## Evidence and limits

- Permission-free aggregate suite passed **857/857**. Seven listener-dependent private scanner tests were explicitly excluded; only their earlier passing run remains evidenced.
- The routine-routing handler suite now has 37 tests, including independent/scoped coordinator authority, no blanket access, proposal replay, owner-only confirmation, refusal/expiry, stale scope/capacity/agreement/authority, wrong organisation, concurrent proposal, appointment conflict, target acceptance and rollback after a failure **after** source revocation.
- Web/Node, backend and native type checks passed. Static security checks passed for **471 public functions**. Classification rules now reflect the narrower admin/supervisor grant gate and the actual scoped coordinator/proposal gates. Existing owner-gated normal submission is preserved. Static classification is not an independent authorization audit.
- API declaration generation used the local installed pure template only (149 modules), with no source upload, credential loading or deployment. Local generation now strips trailing whitespace; whitespace checks passed.
- No hosted transaction, real authentication/client, race/load, accessibility or device acceptance occurred. No new frontend build was necessary for this backend-only checkpoint; the prior UI build evidence remains dated in its preceding checkpoint.

## Still required for L37 and launch

Web/native beneficiary proposal consent/refusal/status controls, accepted-provider coordinator controls, manager grant/revocation management, empty/stale states and operational delivery/alerts remain to be connected. The proposed organisation contract remains the implementation guide; this backend does not close L37.

Complete a focused accepted-case access audit across all private consumers. Existing handover tests prove explicit revocation and new-target isolation; they do not establish every post-acceptance professional/organisation/agreement/scope change or renewal path. In particular, the current generic case-participant helper checks organisation verification and membership but needs review of continuing agreement/professional eligibility after acceptance. Do not infer full data-governance completion from these new endpoints.

Institutional coordinator appointments, actual agreements, independent professional/scope review, privacy/safeguarding policy, appointment reconciliation, monitoring and hosted/device acceptance remain open gates. The full goal remains active.

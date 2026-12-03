# Mobile routing and provider setup checkpoint

18 November 2026. Local source only. Routing flags remain off; the new backend has not been activated, no live provider was approved and no real referral was sent. No production promotion, Meta cutover or store publication occurred.

## Mobile beneficiary journey

`mobile/app/intake.tsx` now connects the existing three stages to the routine routing backend when the release flag is enabled. Review saves the confirmed account draft to look for eligible helpers; the preceding screen explains that this is not yet a referral. Guests still save before sign-in. The actual native recipient component presents reviewed matching reasons and destination-specific permission in English/Kiswahili.

The final action sends to the explicitly selected helper, or explicitly asks the LSF team for support for a no-match/human/specialist/review outcome. Disabled matching does not silently send to staff. The atomic backend retains its eligibility, capacity, scope/context/version and permission checks. Ordinary matching and lifecycle operations make no AI calls.

An uncertain response preserves the original operation identifier and expected version, so a retry does not resave/reupload or create another offer. The human-readable request number is retained for the receipt even if the query has not caught up. Fact corrections invalidate matching/recipient choice; file/contact changes invalidate the relevant review/sharing permission. Upload receipt/version acknowledgements do not count as fresh evidence selection. Leaving the screen stops follow-up writes/local state acknowledgement.

`mobile/src/intake/RoutingRequestPanel.tsx`, mounted from `mobile/app/request/[id].tsx`, distinguishes offered, accepted, alternative-needed, staff support, closed and withdrawn states. It shows scoped LSF replies, named alternatives with fresh permission and separate confirmations for sharing revocation versus whole-request withdrawal. Accepted help opens the case. Existing staff cases and unresolved support requests retain their appropriate withdrawal handler. It does not present a second helper while an offer, accepted helper or open exception is active.

The native request page replaces the generic staff-review timeline for the new flow and avoids duplicate case/withdrawal controls. Continuing a draft now restores its confirmed context, intake/server versions and private safe contact value. Unknown issue and an explicit “other” issue are separate choices.

This is native source integration, **not** physical-device, hosted/backend or channel acceptance. No new native visual walkthrough has been performed for these screens yet.

## Provider setup and LSF review

`providerRouting.setupOptions` derives the signed-in person's permitted work contexts from current verification and active affiliation. It returns their own profiles only. Legacy organisation identifiers are normalised before lookup. Public directory names do not become assignable identities. Staff cannot declare a provider's capacity for them.

The web provider home now contains a flag-gated `ProviderRoutingSetup` section. It supports explicit jurisdiction/areas/districts, supported issues or general intake, languages, public name, availability and active-request limit. New setup assumes neither coverage nor language support and starts unavailable with zero capacity. Scope edits create a new proposal and require independent review. Saving availability uses the separate owner endpoint. Legacy weekly capacity and the new simultaneous active-request limit have different meanings; native provider settings and their reconciliation remain unfinished.

The new staff route `/dashboard/provider-routing-reviews` is linked from the staff workspace. Its compact paginated cards separate proposed/approved/suspended scopes. Detail shows declared areas/capabilities, current professional/affiliation checks and an evidence attestation, decision note and explicit expiry date. Approval is disabled for the owner/proposer or missing verification. The backend independently rechecks role, version, reviewer independence, current affiliation and expiry. Suspension requires a reason and does not grant availability or override private case access.

These management views have type/build and callback evidence, but no new browser walkthrough or real record review. The previous directory/public profile editors remain separate. Native scope management, organisation coordinator/team rerouting, live data reconciliation and operational ownership remain required.

## Verification

- Broader permission-free regression suite: **840/840 passed**. The seven private scanner listener tests were explicitly excluded; their earlier passing run is separately documented. No listener-permission bypass was attempted.
- Native intake callback suite: 19/19. Native progress callback suite: 6/6. Provider setup/review callbacks: 7/7. Routine routing handlers: 26/26. These are included in the 840 count, not additional independent tests.
- Added coverage includes named permission, no silent fallback, stable uncertain retries, changed-fact/file invalidation, expiry/active/exception guards, separate withdrawal operations, unmount/double-tap behaviour, owner-scoped setup choices, staff-only queue visibility and reviewer independence.
- Web/Node, Convex and native TypeScript passed. Security classification passed for 460 public functions. Fresh web production build and whitespace checks passed; existing large-bundle warnings remain.
- All data is synthetic in handler/callback tests. No claim is made about deployed transactions, actual authenticated clients, race behaviour in the hosted service, screen readers, device storage, native voice or production access.

Next: native provider management, organisation coordinator flow, scoped exception ownership/reassignment/alerts, shared AI clarification and results-first discovery. Institutional policy, directory/RAG review and release gates remain open. The proposed LSF decision owner and reviewable policy proposals are recorded separately in `lsf-launch-decisions-2026-11-18.md`.

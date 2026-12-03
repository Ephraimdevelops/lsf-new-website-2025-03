# Native provider settings and exception ownership checkpoint

18 November 2026. Local development source only. No backend activation, real provider approval, live request reassignment, production push or messaging/store cutover.

## Provider settings in the mobile app

`mobile/src/provider/ProviderRoutingSetup.tsx` uses the same self-scoped setup query, reviewed scope contract and owner-only capacity mutation as the web form. It is mounted in `paralegal-availability.tsx` behind the disabled routine-routing flag. Both independent paralegals and authorised organisational providers can reach it without requiring an unrelated legacy paralegal application.

The form declares jurisdiction, specific regions/districts or an explicit all-districts choice, supported issues/general intake, languages, public name, accepting/limited/paused/unavailable status and simultaneous request capacity. New setup assumes no coverage or language capability and starts unavailable with zero capacity. Scope changes require a new independent review; capacity changes use the owner-only endpoint. Late responses do not acknowledge another unmounted screen.

Legacy weekly estimates, public-profile availability and working hours remain available through a clearly labelled secondary view. They are not silently converted to a simultaneous active limit. Onboarding now links to request settings. Public directory availability still needs the broader L24/L53 reconciliation; do not claim the two data models are unified.

## LSF exception ownership

- An assigned authorised operator can explicitly return an active exception to the queue. It does not close the person's legal matter or send a beneficiary reply. Their private-detail access ends until another valid claim.
- An admin/supervisor can assign or reassign active work to a current authorised colleague in that scope. The metadata-only management pane does not require opening the person's story. Ordinary staff do not become safeguarding staff through reassignment.
- Candidate staff lists return only ID/name with explicit bounded-list indication, and combine permitted legacy account roles with active role assignments. Supervisor is an assignment role rather than a legacy account-role value.
- Current update tokens and task status protect ownership changes. Claim/respond/release/reassign advance the per-task update token monotonically, including operations within the same clock millisecond. Old operators cannot use stale tokens to reply after work moves.
- Reassignment audit uses a bounded operational reason code, not unrestricted case narrative. The previous operator immediately fails private-detail access; no case-participant or document permission is added by queue assignment.
- The web workspace adds assignment/release controls and clears private selection before moving ownership. Claim/answer/ownership callbacks now guard unmount and serialize double taps. The queue shows older tasks first.

This is not an alerting/on-call system. Due-time policy, staffed rota, notifications/alerts, richer follow-up, specialist hold/retention/resolution, social inbox unification and native staff management remain unfinished. No response-time promise or automatic safety-hold clearance was added.

## Verification scope

Focused setup/ownership/handler checks passed 39/39 before final aggregate verification. They exercise real callbacks and registered handlers with synthetic data, including owner capacity, review invalidation, private access transfer, old-token rejection, specialist separation, unmount and double taps. They do not establish actual hosted authentication/transactions or physical-device UI quality.

Final permission-free aggregate suite passed 849/849; seven listener-dependent private scanner tests were explicitly excluded and retain only their earlier passing evidence. Web/Node, backend and native types passed; fresh web build/security passed (463 public endpoints classified), with existing large-bundle warnings. Whitespace checks passed. New native/provider/assignment views still require visual, accessibility and real-client acceptance. All institutional release-control boxes remain open until their evidence is verified.

The remaining organisation team-routing implementation is specified separately in `organisation-team-routing-contract-2026-11-18.md`; it is not claimed as implemented here.

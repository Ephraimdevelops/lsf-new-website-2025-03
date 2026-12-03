# Routine provider routing — backend checkpoint

18 November 2026. Implemented in source and verified with synthetic handler tests. **Not enabled or promoted to production. This is not institutional approval.** Subsequent web recipient/status and exception work is recorded in `web-routing-and-exceptions-2026-11-18.md`; native recipient parity and provider management UI remain unfinished.

## What changes

The new path allows the owner of a confirmed request to choose an eligible named provider, record destination-specific sharing permission, submit the request and create one offer in a single mutation. No staff account is impersonated and no routine case-officer participant is added. The existing staff-created case workflow remains available for existing records.

Operational steps use ordinary server functions with **no AI/model call**: eligibility, ranking, confirmation, capacity reservation, offer creation, acceptance, decline, expiry, revocation and withdrawal. Database/scheduler/notification usage still incurs normal platform costs; no measured savings claim is made.

## Reviewed provider capability

`provider_routing_profiles` is separate from a public directory listing or imported name. A profile has a public name, named account and optional organisation, explicit jurisdiction, covered regions/districts, supported issue categories, general-intake capability, languages, availability and active-request limit. One profile per worker/organisation is enforced transactionally.

`providerRouting.propose` normalises and bounds these declarations. Material edits advance `scopeVersion` and remove approval. `review` requires an independent LSF reviewer, a reason and a future review expiry within a year. `setAvailability` lets the owner pause or limit intake without inventing professional authority. Profile/queue APIs are authenticated and scoped; no imported record is silently converted into an assignable account.

Each match and acceptance rechecks active professional access. Independent paralegals require verified identity/certificate, completed onboarding/ethics/conduct/safeguarding, and eligible independent status. Organisation workers require active scoped membership in a verified organisation with an active referral agreement, safeguarding readiness and a sharing-agreement version. A paralegal affiliation also requires professional readiness. A different member of the same organisation gains no case access merely by membership.

## Eligibility and honest geography

`shared/providerRouting.ts` checks service coverage, known Tanzanian region/jurisdiction, issue/general-intake capability and language **before** ranking. Category can remain unknown if the reviewed provider explicitly accepts general intake; the system does not invent a diagnosis. An unsupported language or unknown area produces no routine match rather than guessing.

Immediate-safety/safety-category requests and recognised personal danger/sensitive disclosures are kept out of ordinary dispatch. Explicit human requests also stay out. The existing bilingual deterministic triage is reused; it is an initial guard, not a comprehensive clinical/legal/safeguarding assessment. Dedicated specialist/human queues, clarification and approved response procedures remain unfinished. An informational definition question is distinguished from a personal danger disclosure where the guard supports it.

Optional search coordinates are not persisted. Distance uses only a current verified public office with eligible access and review, never the worker's private current location or safe-house coordinates. Results distinguish `area_only` from `straight_line_to_public_office`; there is no travel-distance or nearest-provider claim. An eligible office ID can link to its public service details. Street/locality alias resolution and broader directory unification remain open.

The first implementation scans approved routing profiles and returns up to eight ranked candidates. Measure representative dataset size, read counts and latency before enabling at scale; add coverage-indexed projection/pagination as needed without silently excluding coverage.

## Consent, offer and acceptance

`helpRouting.confirmAndOffer` validates ownership, exact request version, current reviewed confirmed context, chosen provider/scope version and a bounded per-owner action identifier. It revalidates eligibility/capacity rather than trusting a displayed result. Replaying the same action returns its recorded outcome; reusing it for a different request, revision or destination fails. A failed dispatch does not partially submit/share the request.

`help_routing_consents` records recipient account/profile, name and organisation at confirmation time, agreement version, language, request/context/scope versions, disclosure version, action ID and lifecycle times. Historical views preserve the name originally confirmed. The consent also binds the offer and case. A changed organisation agreement or scope prevents stale acceptance.

**Proposed `provider-sharing-v1` disclosure for the pending UI/policy review:**

> Share my request summary with [provider name] [at organisation]. If they accept, they may read my request details and attached documents, and use my chosen safe contact method. Another provider needs my permission again.

> Naruhusu [jina la msaidizi] [wa taasisi] kuona muhtasari wa ombi langu. Akilikubali, ataona maelezo na hati nilizoweka, na atatumia njia salama niliyochagua. Mtoa huduma mwingine atahitaji ruhusa mpya.

The summary can contain up to 3,000 characters of the original story; do not describe this as anonymised. The UI must show the actual recipient and summary before confirmation. Accepted request details include the original description, incident area/date, involved parties, desired help, language, urgency and chosen private contact destination. Files remain behind existing accepted-case and managed-upload controls. Contact-only directory references do not receive this information.

Service consent and recipient sharing remain distinct decisions. The atomic draft path uses the shared service-v2 submission primitive only after explicit confirmation. The eventual UI must collect both applicable decisions; a version string alone does not prove informed consent or legal compliance.

`caseCreation.ts` and `helpSubmission.ts` are shared internal primitives extracted from the existing staff/owner handlers. Automatic creation checks an active pending owner/destination consent and does not add a staff reviewer. Existing staff offer/reassignment APIs reject automatic cases rather than bypass recipient consent. A routine case cannot be manually marked assigned before an accepted routing offer exists.

## Capacity and failure behaviour

- Accepted active work and unexpired outstanding offers reserve the worker's declared active-request capacity across workflows. Acceptance excludes only its own reservation, then rechecks current capacity, scope, affiliation and consent.
- Only one open offer/accepted assignment per routine case is allowed. New destinations require fresh confirmation. Previous recipient accounts are excluded, including another profile for the same worker.
- Offer expiry defaults to 48 hours, configurable from 1–168 hours through a backend setting. This is an operational window, not a user response-time promise. A durable scheduled mutation and the existing expiry sweep handle expiry.
- Decline/expiry keeps the need open. Candidate retrieval searches alternatives; it does not silently share with them. Three confirmed attempts is the initial bounded policy; after that the result is `review_needed`. Exception-queue creation is still to implement.
- Late acceptance commits an expired outcome without adding a participant. Existing web/native callers now check the returned outcome before showing acceptance or navigating to a case.
- Sharing revocation ends the assignment and removes the provider participant's access. The case returns to waiting for an alternative. Full withdrawal also marks the request withdrawn and the case closed unresolved. It does not falsely claim successful help or erase retained audit records.
- Revocation controls future authorised API access; it does not recall information already seen or downloaded. Retention, legal holds and recipient deletion obligations still require approved policy and operating procedures.
- Changing the feature flag blocks new routine offers; it does not silently revoke existing accepted work. Staff must use consent revocation/withdrawal and professional-access controls when stopping affected work.

## Configuration and evidence

Backend-only `HAKI_ROUTINE_ROUTING_ENABLED` defaults off. `HAKI_ROUTING_OFFER_HOURS` defaults to 48. Do not enable until client recipient-choice/consent/status interfaces, reviewed provider data, exception handling and operational/policy release gates are ready. No provider profiles were created or approved in a real environment during this checkpoint.

- Thirteen handler/rule tests exercise owner isolation, disabled mode, reviewed scope, atomic/idempotent dispatch, reserved capacity, acceptance, decline/alternative permission, expiry/replay, revocation/withdrawal, specialist/human holds, organisation/agreement revocation, bounded rematching and public-office geography. Tests use synthetic data and an in-memory transactional-rollback harness; they do not certify hosted concurrency or device behaviour.
- Full suite passed 804/804 after updating obsolete eight-step/markup assumptions and the native lifecycle harness. Scanner tests required temporary local loopback-listener permission; no scanner test was skipped. Subsequent consent-history/agreement assertions and related handler regressions passed 31/31.
- Web, native and backend type checks passed at the routing checkpoint. Final build/security results are recorded in the execution ledger.
- Convex code generation regenerated local API bindings. The CLI performed its analysis/codegen stage; it did not activate a deployment through `dev` or `deploy`. No production promotion, messaging cutover, store release or homepage change occurred.

## Next work

Connect the named-recipient choice, actual sharing disclosure, truthful waiting/accepted/alternative states and withdrawal controls to the three-stage web/native journeys. Add provider scope-management/review screens and concise offer briefs. Add scoped specialist/human/no-match exceptions and correction reporting. Unify directory/contact-only candidates and AI clarification without treating a no-match as denial of assistance. Then rehearse the full development workflow with reviewed fixtures on the actual backend and supported devices before any enablement or production decision.

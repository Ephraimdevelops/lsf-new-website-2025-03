# Haki Yangu — final launch execution plan

Prepared: 18 November 2026. Status: execution baseline proposed for the agreed direction; not implementation completion or authorisation to publish. This plan consolidates the work from simplified Find/Ask journeys through AI-assisted matching, provider operations, cost efficiency and governance.

## 1. Intended outcome and scope

A person can explain a legal problem in ordinary Kiswahili or English, receive useful supported information, find appropriate help and request a connection with minimal effort. Routine requests progress automatically. A verified paralegal or organisation explicitly accepts before the platform says support is connected. LSF handles exceptions and operational oversight rather than approving every ordinary request.

This is the final launch programme, including already identified production blockers. It is more than a UI or prompt change. It covers the app, website, shared AI, enabled messaging channels, backend, data and operating procedures. Completion is determined by release gates, not an estimated overall percentage.

### Settled direction

- Keep OpenAI. One bounded conversational agent design with reusable skills/tools and server-controlled workflows; no new multiagent/MCP programme is required.
- Use the current Onest, burgundy/teal, existing icon and Civic asset direction. Keep mobile and web conventions appropriate to each surface. Internal asset names never become beneficiary terminology.
- Find Help is fast public discovery. Ask for Help is a request for suitable support, not an obligatory LSF prereview queue.
- Questions are adaptive and minimal. A form/filters path works without AI, voice, GPS or a complete legal classification.
- Beneficiaries choose/confirm sharing, providers accept, organisations route within authorised teams, and admins manage exceptions.
- Preserve current homepage as requested. No homepage replacement or unrelated redesign is included.
- Keep the separately named **Production push** workstream: prepare and rehearse its release tasks here; perform the actual production promotion only when that step is explicitly resumed/authorised.

### Superseded earlier wording

The original 17 November product review proposed sending all requests to LSF for review. Later user direction replaced that with automatic routine matching. Reuse the three-stage design and continuity findings; do not retain the old mandatory LSF review behaviour or beneficiary copy. Existing staff intervention remains available for exceptions.

## 2. Starting evidence and completion boundaries

| Area | Starting position | Required result |
| --- | --- | --- |
| Beneficiary UI | Native Ask has eight stages; web uses write/review/done; Find has filters/search and several branches | Short coherent shared journeys and preserved context |
| Inquiry interpretation | Chat clarification/memory tools exist | Confirmed shared intake across Find, Ask and AI |
| Matching | Directory rule-based matcher and worker recommendation logic exist separately | Shared eligible-candidate handling with distinct public-contact and assignable-provider outcomes |
| Assignment | Role-gated staff creation/offers and provider accept/decline exist | Audited internal routine coordinator, without weakening staff/public permissions |
| AI | Separate app/social loops with common helpers and model configuration | Shared policies/intake/evidence contracts plus channel adapters |
| Data | Public website contacts, app providers, sources and guides have different approval/availability states | Provenance-backed public discovery and eligible in-app assignment data |
| Governance | Controls and design documents exist; 100-control readiness assessment remains open | Verified controls, approved policy, accountable owners and evidence |
| Production | 17 November audit advised holding full promotion | Revalidated deployment/config/data/channel/native gates and rehearsed rollback |

The 18 November assessment passed 62 targeted offline tests and repository security checks. This is baseline evidence, not final acceptance, legal sign-off, independent security assurance or live production verification. Interactive role previews are design proposals; their local actions do not execute backend workflows.

## 3. Product journeys to implement

### Ask for Help — three principal stages

1. **Explain the situation.** One composer with typed input; optional voice when available/consented. An everyday prompt, visible “not sure” path and early safety access. AI may interpret and ask one necessary question at a time. No initial legal taxonomy, mandatory evidence screen, separate language screen or demanded remedy.
2. **Confirm essential context.** Confirm the relevant area/jurisdiction and safe reply method only where not already known. Default language from the person's preference, visibly editable. Distinguish where the person is, where the problem arose and where an office is. Dates, parties and documents stay optional unless a particular action genuinely requires them.
3. **Review and request connection.** Show an editable concise summary and suitable helper/service choice, accurately labelled. Explain the recipient and exact information to be shared. Obtain destination-specific consent and explicitly submit. Show a real reference and truthful pending/accepted status afterward.

Three stages is the normal information architecture, not a promise of three taps. Necessary clarification, authentication or a different sharing destination may require an additional action. If no suitable provider is available, preserve the request, explain the specific gap, offer useful contact-only alternatives and a review route. Do not display a fictitious candidate to complete the third stage.

### Find Help — search/results, then action

- Start with an everyday issue, area, organisation or person. Do not require a case narrative or sign-in to browse eligible public information.
- Show useful compact results early. Location and additional filters remain editable; maps/comparison are secondary.
- Ask a follow-up only if ambiguity materially affects relevance. Support ordinary filters without AI.
- Eligible cards expose actual phone/details/directions where available, an explanation of suitability, provenance, intake state and an optional connection action.
- Preserve confirmed facts when continuing into Ask. Opening a phone app or map is not a submitted referral or proof of help delivered.
- Distinguish no eligible match, missing coverage/data and technical failure. Keep an alternative/human reconsideration route without compulsory LSF approval of every search.

### After submission

Beneficiary: waiting → accepted → messages/next steps → outcome/feedback. Paralegal: scoped offer → accept/decline → own work → progress/outcome. Organisation: eligible intake → accept → authorised team routing → worker confirmation. Admin: scoped exceptions → action/owner → follow-up → verified resolution.

## 4. Architecture and data contract

Existing Expo/React clients and channel adapters call Convex. The AI interprets language and explains supported results. Convex validates facts, ownership and permissions, then performs matching and workflow operations. Legal RAG, structured directory records and private operational records remain separate sources.

### Shared confirmed intake

Implement a versioned contract, not one oversized prompt. Preserve:

- Request/conversation ownership, client request identifier, schema version and entry surface.
- Original description and optional suggested summary; original text remains available for correction.
- Issue and desired assistance including explicit unknown/not-sure states; do not invent `desiredHelp` to pass current validation.
- Search area, incident/jurisdiction area and preferred service area as distinct concepts; retain only what is necessary.
- Language, urgency/safety signal, contact preference and usable destination when the person chooses an outbound channel.
- Selected provider/service reference, sharing scope, consent version and any attachment references.
- For each carried fact: value, origin (user/verified lookup/AI suggestion), confirmation and update version. Corrections invalidate affected matches/review confirmations.

Exact location/identity and sensitive narratives are not required just to browse. If a locality is ambiguous, clarify; if unknown, keep it unknown and provide the appropriate limited path. An AI confidence number is not legal or geographic proof.

### Workflow state design

Design a transition table before schema changes. Proposed user-facing lifecycle: draft → ready for review → submitted with valid sharing → offer pending → support active → outcome recorded/closed. Separate states/events cover clarification needed, no available match, offer declined/expired, withdrawn, delivery uncertain and restricted exception. Internal names must be reconciled with existing enums; do not blindly rename persisted states.

Maintain separate offer, destination consent and support-record lifecycles. No-match is not denial of entitlement. Expired offer is not closed request. Provider acceptance is not a favourable legal outcome. Any reassignment or new destination must respect the beneficiary's approved sharing scope.

## 5. Execution backlog

Every task below starts open. Work can proceed concurrently where its dependencies permit; legal/privacy/safeguarding work begins at the start rather than after coding. Task completion requires reviewed evidence. Assign actual people to the proposed roles at kickoff.

### M0 — Baseline, ownership and controlled scope

Owner: technical lead + LSF product/operations lead. Dependencies: none.

- [ ] **L01** Record current branch/commit, changed files, active routes, deployed environments and outstanding release findings without exposing secrets. Preserve unrelated work and current homepage.
- [ ] **L02** Confirm an LSF product owner, technical/release lead, legal-content lead, DPO/privacy lead, safeguarding lead and provider/directory operations owner; record independent-review needs and decision rights.
- [ ] **L03** Establish a release feature matrix for app/web/WhatsApp/Messenger/Instagram. Distinguish available, testing-only, excluded and awaiting approval; document conditional dependencies such as Instagram credentials and WhatsApp production number.
- [ ] **L04** Adopt the three-stage Ask and results-first Find direction; record automatic routine routing, explicit acceptance and exception-only LSF handling as requirements superseding prereview.
- [ ] **L05** Assign all 100 governance controls in the readiness register to an owner, environment/channel, evidence requirement and launch gate. Identify legal/safeguarding decisions that influence the contract.

Exit: one scope/ownership record, baseline and gate register; no ambiguous assumption that every channel must ship merely because a test integration exists.

### M1 — Shared intake and compatible backend contract

Owner: backend lead + product. Dependencies: M0; policy constraints from M6 as they become available.

- [ ] **L06** Define versioned intake fields, origin/confirmation rules, unknown values, minimal submission requirements and separation of search/incident/provider location.
- [ ] **L07** Map current `legalHelp.saveDraft`, `saveAnswer`, `submit` and consumers to the contract. Change backend validation and client readiness together; preserve owner/version/consent protections.
- [ ] **L08** Define correction, new-request, restored-draft and withdrawn-request semantics. Never silently merge unrelated old sensitive matters into a new request.
- [ ] **L09** Implement cross-surface continuation: Find → Ask, AI → Ask, detail page → Ask, guest → sign-in. Use owner-scoped draft transfer; no case narrative in URLs, analytics or shared browser storage.
- [ ] **L10** Implement and rehearse additive schema/index changes, old-record reads and legacy-client compatibility. Existing submitted requests remain accessible; migration must not resend them.

Exit: a user can confirm/correct a coherent draft, including uncertainty, and submit through the authorised flow without fabricated fields, lost progress or cross-account leakage.

### M2 — Simplified beneficiary screens

Owner: mobile/web product engineering. Dependencies: M1; integrate M3/M4 behind feature flags.

- [ ] **L11** Replace the eight-stage native intake with the three principal stages; align the web information hierarchy. Reuse actual typography, icons and assets; reduce visible copy and competing actions.
- [ ] **L12** Make evidence/date/parties optional additions available when useful and after submission. Avoid duplicate voice/story/goal inputs; show contextual safe-contact choices.
- [ ] **L13** Make Find results-first with compact cards, edit area/issue in place, optional maps/filters and one clear continuation. Consolidate entry routes without deleting useful profiles/deep links prematurely.
- [ ] **L14** Add editable confirmed summary, appropriate recipient choice and concise destination-sharing disclosure. Explain contact-only versus assignable providers and no-match outcomes.
- [ ] **L15** Preserve input, uploads/receipts and return stage through sign-in, offline interruption, cancelled recording and recoverable errors. State voice/auth constraints before upload.
- [ ] **L16** Implement truthful waiting/accepted/help-status views, cancellation, correction, alternative-provider request and human reconsideration access; eliminate stale eight-step and mandatory-prereview copy.

Exit: normal signed-in typed flow reaches review without mandatory category/date/attachments/parties; carried facts are not re-asked; small-screen, keyboard, large-text and screen-reader checks pass in both languages.

### M3 — Shared AI-assisted clarification and cost policy

Owner: AI/backend lead + bilingual/legal reviewers. Dependencies: M1; starts while M2 is built.

- [ ] **L17** Create one shared inquiry interpretation/clarification contract for app/web/social adapters. Interpret ordinary language and typos; ask one missing decision-relevant fact, and preserve user language/context.
- [ ] **L18** Validate proposed facts and questions server-side. Distinguish lookup-backed locality derivation from assumptions. If AI fails or times out, continue with short manual controls rather than blocking the request.
- [ ] **L19** Consolidate common role-scoped tool, prompt, evidence, memory and correction policies from app/social loops while retaining channel consent, streaming, delivery envelopes and private-record boundaries.
- [ ] **L20** Make retrieval demand-driven; legal claims still require eligible evidence. Reuse same-request tool results and confirmed facts. Invalidate matches and exclusions when relevant facts/sources change; never cross-cache private users' data.
- [ ] **L21** Centralise supported model settings, output/round/time limits and retry policy. Verify actual spending admission and updated pricing before removing the old full-chat token-budget scan.
- [ ] **L22** Benchmark lower-cost model routing against the current baseline using approved anonymised/synthetic English/Kiswahili cases. Adopt only when quality gates pass; avoid a separate paid classifier and two paid models on every turn.
- [ ] **L23** Add structured usage/latency/outcome metrics without story text. Match, consent, status, acceptance, expiry and notifications remain ordinary server operations with zero model calls.

Exit: coherent clarification and grounded answers work across enabled channels; ordinary operational actions do not invoke AI; measured quality/cost results support any model change. No claimed savings percentage without baseline measurements.

### M4 — Matching, directory coverage and automatic coordinator

Owner: backend lead + directory/provider operations + legal/safeguarding. Dependencies: M1, M3 contract; approved rules from M6.

- [ ] **L24** Unify candidate output across `justiceServices.matchServices`, worker recommendations and public references: identity, source type, verification/currentness, scope, language, coverage, intake/capacity, coordinates and allowed actions.
- [ ] **L25** Separate eligibility filters from ranking. Enforce jurisdiction/service scope, verified assignable status, safe access and capacity before ranking by relevance/geography; expose understandable reasons and uncertainty.
- [ ] **L26** Implement honest proximity: current/search location versus incident location, eligible coordinates, straight-line versus actual route labels, area-only results and ambiguous locality handling. Never fabricate coordinates or call an area-only contact the nearest.
- [ ] **L27** Build a coverage/verification inventory by region and service category. Publish eligible contact references without presenting them as active in-app providers; preserve restricted places and confidential contacts.
- [ ] **L28** Build a server-only routine coordinator. Reuse or extract safe internal primitives from current staff-gated work creation/offers; never impersonate staff or make privileged mutations public to automate them.
- [ ] **L29** Make confirmed submission/consent produce one auditable support record and offer. Use an idempotency key, transactional capacity checks and durable scheduled delivery/outbox semantics where needed.
- [ ] **L30** Start with one active offer per request unless a reviewed alternative policy is explicitly adopted. Define configurable offer expiry, provider response and request status; no invented response-time promises.
- [ ] **L31** Wire accept/decline, expiry and bounded rematching. Decline does not close the request; exclude unsuitable/reported contacts, revalidate capacity and obtain appropriate consent before a different destination receives information.
- [ ] **L32** Handle withdrawal, edited facts, revoked consent, stale offers, provider deactivation and uncertain delivery. Replayed/reordered jobs cannot create duplicate requests, assignments or disclosures.

Exit: an ordinary confirmed request reaches a suitable accepting provider without LSF prereview; all state transitions are truthful, scoped, replay-safe and recoverable. Failure/no coverage remains visible and has a next action.

### M5 — Paralegal, organisation and beneficiary workspaces

Owner: product/backend engineering + provider operations. Dependencies: M4 state contract; can build screens with fixtures earlier.

- [ ] **L33** Verify provider signup, identity/professional status, organisational affiliation, service areas/languages and published-contact ownership. An imported public name does not automatically become an assignable account.
- [ ] **L34** Add declared accepting/limited/unavailable capacity and active-workload handling. Newly approved providers become discoverable/assignable only when the corresponding requirements are met.
- [ ] **L35** Implement a concise paralegal offer brief with only approved information, accept/decline and appropriate reasons including scope, capacity and conflict. Recheck authority/capacity on response.
- [ ] **L36** Implement active work: safe messaging, next step, relevant document request, appointment-request status, progress/outcome and supervisor assistance. Do not turn an appointment request into an unconfirmed booking.
- [ ] **L37** Implement explicit organisation-coordinator authority and scoped team routing. Define when organisation-level consent covers team members and when a changed destination needs new consent; no blanket access for all members.
- [ ] **L38** Show beneficiaries pending versus accepted, safe contact, progress and feedback. Define who can close work, how the beneficiary challenges closure and how unresolved needs remain visible.

Exit: each role can complete its authorised journey, with no cross-provider/organisation leakage and no “connected” claim before the required acceptance.

### M6 — Privacy, legal compliance and safeguarding

Owner: LSF DPO/legal/safeguarding leads + engineering. Dependencies: starts at M0, constrains M1/M4/M5; cannot be postponed to release day.

- [ ] **L39** Confirm legal entity, controller/processor roles, registration/DPO evidence, jurisdictional scope, processing purposes and donor-specific conditions with accountable legal review.
- [ ] **L40** Complete processor/SDK and country/data-flow inventory; assess international-transfer requirements and obtain required contracts/permissions. Verify actual OpenAI/vendor retention and opt-in settings, rather than treating `store:false` or consent YES as complete assurance.
- [ ] **L41** Complete DPIA and beneficiary/safeguarding harm assessment. Approve automation limits, significantly affecting decision/reconsideration handling, children/assisted users and sensitive-location restrictions.
- [ ] **L42** Approve and implement accurate English/Kiswahili privacy/consent notices, service terms/professional boundaries, monitored contacts and rights-request procedures. Keep ordinary chat concise while making disclosures accessible.
- [ ] **L43** Approve record-specific retention, erasure/anonymisation, legal holds, audio/transcript expiry, vectors/derivatives, backup behaviour and third-party deletion handling. Implement the missing lifecycles; distinguish login deletion from full erasure.
- [ ] **L44** Wire safety flags and specialist cases separately from takeover. Correct the present explicit-human-only signal handling so approved urgent/restricted alerts cannot be silently dropped; maintain useful bounded AI assistance where policy permits.
- [ ] **L45** Approve ordinary handover/resumption rules, unresolved safety holds and persistent AI opt-out. A generic inactivity timer must not clear a safety hold or processing refusal.
- [ ] **L46** Establish safe contact rules, specialist access, conflict handling, complaints/PSEA procedures and staffed exception response/escalation with honest hours. Train staff/providers and record ownership.

Exit: applicable legal/regulatory evidence and approved policies are in place; engineering behaviour matches them. No unresolved P0 control for the intended real-data scope. Institutional decisions and independent advice cannot be self-certified by engineering.

### M7 — Admin exception and data-management experience

Owner: product/backend engineering + operations + content leads. Dependencies: M4/M6 contracts.

- [ ] **L47** Build a focused exceptions inbox for clarification/matching failures, specialist safety, reported information, explicit human requests, failed/uncertain operations and relevant provider concerns. Use scoped queues and owners rather than broad access to all stories.
- [ ] **L48** Add concise case/flag context, reason, permitted next actions, owner/age, follow-up and recorded resolution. Requesting a clarification should not automatically disclose information to a new provider.
- [ ] **L49** Add alerts and overdue escalation; distinguish adding an admin note from actually resolving the exception or assigning help. Preserve audit evidence and beneficiary-visible status.
- [ ] **L50** Simplify resource/directory/provider management using consistent, compact cards/rows with obvious status and actions. Keep upload/scan/extraction/index/review/publication states distinct; preserve appropriate bulk review controls and progress feedback.
- [ ] **L51** Complete the error-feedback loop: clarify wrong number/unavailable/location/scope/guidance; avoid repetition in the same conversation; offer alternatives; create review work; verify before shared correction/suspension; propagate withdrawal to caches/retrieval.

Exit: a nontechnical authorised admin can identify the problem, act, follow up and verify resolution without approving routine chats or confusing indexing with approval.

### M8 — Knowledge, directory and release data

Owner: legal-content and directory leads + release engineering. Dependencies: M4/M6 rules; review starts earlier.

- [ ] **L52** Inventory legal sources/guides/pathways, constitutions and LSF institutional information. Confirm edition, jurisdiction, provenance, currentness, reporting period, audience, approval and excluded drafts/confidential/case material.
- [ ] **L53** Reconcile public website paralegals, researched organisations/services and verified app providers. Record what each can do; check approved contact numbers/locations and coverage gaps without inventing missing entries.
- [ ] **L54** Prepare a selective migration manifest with logical keys, checksums, storage/ID mappings, ownership/visibility, review evidence and expiry; exclude QA accounts, real test DMs and ineligible drafts.
- [ ] **L55** Rehearse migration to the release target, source withdrawal/corrections, indexing completeness and bilingual retrieval/directory samples. Production content does not move with a Git push.

Exit: the release backend contains the eligible reviewed knowledge/providers required for the advertised features. No claim of nationwide/current coverage unsupported by the inventory.

### M9 — Security hardening and legacy retirement

Owner: engineering/security + release lead. Dependencies: starts at M0; final retirement after replacements pass.

- [ ] **L56** Refresh dependency/secret/public-artifact scans; fix applicable critical/high findings and triage correctness-related lint debt. Preserve an explicit reviewed baseline; do not force-upgrade or disable checks merely to obtain green output.
- [ ] **L57** Verify endpoint/object/organisation/file access, staff MFA/lifecycle, session/cache isolation, restricted inboxes, private uploads/scanner and actual deployment security configuration.
- [ ] **L58** Introduce repeatable CI, reviewed release changes and appropriate protected-production access; verify backups and recovery before migrations. Record local/private evidence separately from public repository content.
- [ ] **L59** Migrate callers of the existing website n8n proxy to the approved shared/guest-safe adapter, prove parity, then retire the proxy, obsolete environment references and security exceptions. The separate unused static placeholder was already removed; the active proxy was not.
- [ ] **L60** Retire superseded intake screens/components, stale route/copy branches, duplicated matching/AI policy and old budget scans only after confirming every caller and replacement. Preserve existing records, audit/consent, staff overrides and deep-link compatibility where needed.
- [ ] **L61** Perform independent proportionate web/API/mobile/AI security assessment, fix findings, retest and attach evidence. Assess OWASP ASVS/MASVS and GenAI threats; internal tests do not substitute for this evidence.

Exit: no applicable unresolved launch-blocking vulnerabilities or exposed obsolete routes; no two divergent implementations silently serve the same journey.

### M10 — Integrated acceptance and controlled pilot

Owner: QA + product/operations + independent legal/safeguarding reviewers. Dependencies: integrated candidate from M1–M9 and scoped approvals.

- [ ] **L62** Run the acceptance matrix below against a recorded release candidate, backend, data manifest and real supported devices/channels. Retain reproducible results and issue ownership.
- [ ] **L63** Conduct observed beneficiary/provider/admin usability sessions with appropriate safe data. Verify comprehension and completion rather than relying solely on screenshot approval.
- [ ] **L64** Evaluate bilingual AI behaviour and legal grounding with qualified reviewers. Define and approve thresholds before scoring; include typo/mixed-language/context/correction and adversarial cases.
- [ ] **L65** Rehearse staff exceptions, privacy rights, provider nonresponse and incident/recovery exercises. Confirm monitored contacts, rota, service hours and unresolved-issue escalation.
- [ ] **L66** Approve and operate a limited pilot only after applicable real-data P0 gates close. Monitor completion, helpfulness, accepted support, errors, coverage, safety and cost; remediate before broad rollout.

Exit: reproducible evidence supports the intended launch scope and actual operations. No success percentage substitutes for unresolved access, safety or legal blockers.

### M11 — Production push and launch

Owner: release lead + LSF accountable signatories. Dependencies: all relevant gates below. Actual publication remains separately authorised.

- [ ] **L67** Revalidate prior production audit findings and approved scope. Back up data/storage, test restore access, verify live auth/role pairing, scanner, AI allowance, service accounts, channels and required providers.
- [ ] **L68** Prepare a reviewed release/migration runbook and compatible deployment order: additive backend/schema/indexes → eligible data → clients/website → deliberate messaging cutover → signed native releases as applicable.
- [ ] **L69** Complete accurate Apple/Play/Meta privacy, deletion, permissions, audience and operational declarations. Verify review accounts, signing, binaries and real feature access; do not submit unverified declarations.
- [ ] **L70** Obtain release decision with evidence, exclusions, rollback triggers, on-call owners and risk acceptance. When Production push is authorised, execute one stage at a time and stop at failed gates.
- [ ] **L71** Verify live core journeys, eligible knowledge/directory answers, alerts and recovery. Keep one sending authority per Meta account; development must not also reply after cutover.
- [ ] **L72** Monitor closely after launch with named daily-review ownership initially, then an approved ongoing cadence. Track errors, safety/rights queues, providers, costs, source expiry and incidents; retain the ability to pause affected features.

Exit: public claims match actual released capability, evidence is retained and ongoing ownership is active. No claim of absolute security or unearned certification.

## 6. Dependency map and work ordering

```text
M0 baseline/scope ──→ M1 shared intake ──→ M2 screens
                         │                  │
                         ├──→ M3 AI ──→ M4 matching/coordinator ──→ M5 roles
                         │                         │                 │
M6 legal/privacy/safety ──┴─────────────────────────┴──────→ M7 exceptions
M8 content/directory review and migration preparation ──────────────┤
M9 security/release hardening; retire only proven replacements ─────┤
                                                                  ↓
                                  M10 acceptance + controlled pilot
                                                                  ↓
                                  M11 authorised Production push
```

The critical path is confirmed-intake contract → safe coordinator/consent/capacity → integrated roles → reviewed acceptance → authorised release. Legal/transfer/retention/safeguarding and provider data are independent critical dependencies that can block the same release. Start those at kickoff. Frontend-only progress must not mask missing provider availability or compliance evidence.

## 7. Acceptance matrix

| Scenario | Expected evidence |
| --- | --- |
| Ordinary typed request | Three principal stages, honest summary, optional evidence, valid recipient consent, one support record and offer |
| Ambiguous inquiry | One relevant question; no premature legal classification or match; confirmed correction updates the contract |
| Existing chat context / typo / mixed language | No repeated known questions, appropriate language, relevant tools and preserved intent |
| Not sure / AI unavailable | Manual path remains usable; no fabricated fields or forced AI interview |
| Guest finds a public contact | No login to browse/call; sign-in only when required for private action, preserving draft |
| Different current/incident/office areas | Distinct facts; office area does not overwrite incident area; applicable jurisdiction clarified |
| Area-only directory record | Useful coverage/contact information without invented coordinates, nearest claim or unavailable route |
| Published contact versus verified provider | Correct provenance; contact-only entry never receives a fake in-app assignment |
| New provider signup | No discoverability/assignment before applicable approval; approval and capacity enable the correct scope |
| Provider accepts/declines/full | Response authorised, capacity rechecked, truthful status, no silent closure or duplicate assignment |
| Organisation team | Only authorised coordinator/members see/receive scope-approved information; worker confirmation is distinct |
| Expiry/retry/concurrent submit | One active authorised offer; bounded retries, consent revalidation and no duplicate disclosure |
| Beneficiary edits/withdraws | Old review/offers invalidated appropriately; scheduled work cannot resurrect a withdrawn request |
| Wrong number/location/guidance | Same-chat exclusion, alternative, review work and verified shared correction; no repetition of known wrong data |
| Safety/child/restricted matter | Approved specialist alert, safe contact, restricted access and appropriate continuity; no timer silently clears unresolved hold |
| Human request / AI opt-out | Correct queue, acknowledgement and consent-respecting resumption; no unsolicited AI after persistent opt-out |
| Source unavailable/outdated | Specific uncertainty and useful safe next step; no invented law, fee, deadline or availability |
| Voice/documents | Correct permission, recoverable failure, editable transcript/summary, scan gate and lifecycle deletion |
| Cross-account/organisation/DM identity | All negative access tests pass; a phone/username alone cannot link private app records |
| Prompt injection / malicious documents | Untrusted content cannot change roles, approvals, sharing or tool authority; results safely rendered |
| Cost/provider outage | Enforced monetary admission, bounded usage, no double charging from replay and useful non-AI continuity |
| Connectivity/device accessibility | Progress retained; small screens, large text, keyboard, screen reader and English/Kiswahili verified |
| Rights/deletion/retention | Actual process matches notices, retained exceptions justified, derivatives/vendors/backups handled as approved |
| Production migration/cutover | Approved data present, correct auth/backend, no QA leakage, one messaging sender and tested rollback |

Use existing meaningful tests as the base: `intake-submission`, `help-flow`, `connected-matching`, agent/conversation, `ai-usage`, `metered-ai`, account-deletion, media/upload, auth and Meta suites. Add integration tests for new transitions, races and failure handling rather than tests that only mirror markup. Native and real-channel acceptance remain required separately from type checks.

## 8. Release gates and decision record

| Gate | Must be true | Accountable reviewers |
| --- | --- | --- |
| Product | Minimal journeys understandable; routine automatic support works; legacy requests preserved | Product + beneficiary/provider QA |
| Data | Advertised legal/directory coverage exists on target with provenance and current eligibility | Legal-content + directory leads |
| Rights/privacy | Applicable registration, transfer, contract, notice, retention and rights evidence resolved | DPO + legal + leadership |
| Safeguarding | Specialist controls, safe contact, trained staffed queue, appeal and risk-based resumption operational | Safeguarding + operations |
| Security | Relevant critical/high issues resolved, scoped access/files verified, independent findings retested | Security reviewer + engineering |
| Reliability/cost | Replay/capacity/consent races handled, delivery/recovery tested, allowance enforced and monitored | Engineering + operations + finance |
| Channels/native | Each included channel and signed app candidate has real acceptance and accurate platform declarations | Release + QA + DPO |
| Publication | Runbook, backup/rollback, authorised scope and named incident owners recorded | LSF release authority |

No applicable P0 remains open for the data/features being launched. Every one of the 100 governance controls must have a disposition: verified evidence, justified/approved not applicable, or a documented remaining gap with an explicit consequence for scope. Excluding a feature must actually disable it and remove misleading claims. A risk acceptance cannot waive a legal duty. Optional certifications and later-maturity items are not casually promoted into universal legal requirements.

## 9. Measurement and success criteria

Define baseline and thresholds before pilot evaluation. Measure: completion and abandonment by stage, time to useful result, clarification repetition, no-match/data-gap/error distinctions, provider acceptance and time to accepted support, unresolved exceptions, wrong-contact/guidance reports, grounded-answer quality, delivery failures and cost per successfully helped conversation/connection. Capture non-content events; never place legal stories, phone numbers, exact locations or recordings in analytics.

A tap on Call does not prove a connected call. A submitted request does not prove assistance. A provider acceptance does not prove justice achieved. Track support progress and beneficiary feedback with appropriate privacy controls.

## 10. Evidence pack and responsibilities

Maintain a private release evidence pack containing the system/data-flow description, model/tool inventory, DPIA/risk register, regulatory/contract evidence, approved policies, source/directory manifest, assessment and retest summaries, bilingual evaluations, acceptance record, operating rota, cost model and rollback/incident runbooks. Keep contracts, credentials and real beneficiary material out of the public repository and public previews. Share a redacted funder pack appropriate to the request.

Engineering can implement and provide technical evidence. LSF supplies institutional appointments, legal/policy decisions, regulatory/contracts evidence, professional/safeguarding oversight, provider verification and operational ownership. Independent reviewers supply the agreed legal/security assessment. Actual individuals and completion dates are assigned at M0; they are not invented in this plan. Delivery estimates follow contract/scope agreement and early coordinator findings rather than a promise to finish this entire programme in a day.

## 11. Traceability and implementation locations

| Work | Existing code / evidence to reuse |
| --- | --- |
| Intake | `convex/legalHelp.ts`, `mobile/src/intake/IntakeDraftContext.tsx`, `mobile/app/intake.tsx`, `src/pages/RequestHelp.tsx` |
| Discovery/context | `convex/justiceServices.ts`, `mobile/app/find-services.tsx`, `mobile/app/service/[id].tsx`, `src/pages/FindHelp.tsx`, `src/pages/ServiceDetail.tsx` |
| Provider work | `convex/caseManagement.ts`, `convex/referrals.ts`, mobile assignment/workspace/case-matching screens, web provider/staff dashboards |
| AI | `convex/sara_actions.ts`, `socialMessagingActions.ts`, `lib/saadaAgent.ts`, `lib/socialConversation.ts`, prompt/skills/memory/correction helpers |
| Cost | `convex/aiUsage.ts`, `lib/meteredAi.ts`, `lib/aiPricing.ts`, old `sara.getAllChats` budget path |
| Human/safety | `convex/socialMessaging.ts`, `lib/socialTriage.ts`, `lib/socialHandoff.ts`, risk events and authorised case controls |
| Privacy/security | `convex/accountDeletion.ts`, `managedUploads.ts`, `crons.ts`, role/access helpers, mobile cache/protection and public notices |
| Legacy | `convex/chatbotProxy.ts`, `src/components/shared/chatbot/LSFChatbot.tsx`, full-page wrapper and old intake/discovery entry copy |

Read `mobile/AGENTS.md` and exact versioned Expo documentation before changing native code. Keep backend generated types in sync through the supported tooling; never hand-edit generated files as a shortcut.

Related records:

- [100-control governance readiness register](../security/haki-yangu-governance-readiness-2026-11-18.md)
- `docs/haki-yangu/ai-improvements-2026-11-16/help-flow-product-review-2026-11-17.md` (original product review, with prereview direction superseded above)
- `docs/haki-yangu/ai-improvements-2026-11-16/cost-and-legacy-plan-2026-11-18.md`
- `docs/haki-yangu/ai-improvements-2026-11-16/production-release-audit-2026-11-17.md`
- `docs/haki-yangu/ai-improvements-2026-11-16/production-push-resume.md`
- Branded role/technical preview: `/Users/ednangowi/.codex/visualizations/2026/10/05/01a10b68-55e8-78c3-ba97-aa39bf26e3cf/haki-yangu-role-flows.html` (proposal only)

## First implementation checkpoint

Complete L01–L10 while L39–L41 begin: baseline/owners/scope, one confirmed-intake contract, mapped existing consumers, reviewed transition rules and compatible draft/submission behaviour. Then deliver one end-to-end ordinary request in development through simplified intake, valid sharing, an eligible provider offer and explicit acceptance before expanding to the other channels. This vertical slice is the first functional milestone, not production launch approval.

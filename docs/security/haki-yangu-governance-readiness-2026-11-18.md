# Haki Yangu: security, privacy, safeguarding and AI governance readiness

Assessment date: 18 November 2026. Status: internal engineering/research assessment, not legal sign-off, certification, penetration test or authorisation to launch. Scope: current local development source, selected offline tests, prior production audit and official references. No production configuration, account permissions, live case data or public policy was changed.

## Decision

19 November caller-migration source update: [website migration evidence](../launch/website-chatbot-migration-2026-11-19.md) records the shared guest caller, explicit processing consent, capability/session isolation, safe retries/clear, source/spend boundaries and retirement of n8n forwarding in local source. Eight synthetic responsive renders and contract checks support limited engineering conclusions only. Hosted activation, processor/retention/abuse approval, current data, real-user/device and independent security acceptance remain open. C07 and related controls are not closed.

19 November guest-backend source update: [shared guest backend](../launch/website-guest-backend-2026-11-19.md) adds isolated capability sessions, bounded temporary context, scoped corrections, source checks and separate guest reservations within the shared budget. Synthetic handler/model checks are partial evidence only. Widget migration, institutional retention/allowance approval, real abuse/cleanup/device/hosted validation and independent review remain open; C07 and related controls remain incomplete.

19 November website boundary update: [audit and migration requirements](../launch/website-ai-boundary-2026-11-19.md) records removal of an extra transcript-classification action plus aggregate request/response and server maintenance bounds on the remaining n8n proxy. Local synthetic tests are partial engineering evidence only. Guest ownership, primary processing/processor consent, shared evidence/spend parity, bot protection and retirement remain open; C07 and related controls are not closed.

19 November source update: [case document requests](../launch/case-document-requests-2026-11-19.md) adds private, purpose-explained requests and same-case responses with current author/sharing checks, optional unavailable responses and no automatic document acceptance. Contract evidence includes role/confidentiality, version/retry and completion gates. Retention/rights procedures must include the new record category; hosted/device/file-rollout acceptance and institutional decisions remain open. No governance control is closed by these local checks.

19 November source update: [case reconsideration checkpoint](../launch/case-reconsideration-2026-11-19.md) records voluntary owner review after closure, visible final LSF responses and unchanged original outcome/sharing. Local tests cover confidentiality, ownership and retries. This is partial product evidence for practical challenge routes; statutory rights procedures, institutional policy and hosted/device acceptance remain open. It closes no governance control.

There are useful implemented controls, but unrestricted production handling of confidential legal matters is not established as ready. The prior 17 November production audit advised holding the full promotion. Its live-environment observations have not been repeated here; they remain open findings to verify rather than claims about today's remote state. Demonstrations and any pilot need an explicitly approved scope, appropriate data and operational owners.

Security, legal compliance, safeguarding and AI quality require separate evidence. No meaningful overall percentage can be calculated from a test pass count. A vendor's certification does not certify LSF's configuration or the whole platform. Seeking overseas funding does not alone establish GDPR or EU AI Act applicability; actual operations, people served, contracts and territorial triggers need a legal scope assessment.

## Evidence and limits

| Reference | Evidence inspected | What it does and does not establish |
| --- | --- | --- |
| E1 | `convex/lib/auth.ts`, `legalHelp.ts`, `caseManagement.ts`, `saadaAgent.ts` | Server roles, ownership, scoped operations and tool validation exist. Not a complete endpoint-by-endpoint production access audit. |
| E2 | `convex/http.ts`, `lib/metaMessaging.ts`, `socialMessaging.ts` | Meta signature verification, account filtering, replay deduplication and sender throttling exist. Not proof of approved public Meta permissions or of restricted staff inbox segmentation. |
| E3 | `convex/lib/meteredAi.ts`, `aiUsage.ts`, `aiPricing.ts` | Shared estimated monetary reservations and limits exist. Enforcing mode depends on environment configuration; estimates are not invoices. |
| E4 | `saadaPrompt.ts`, `saadaSkills.ts`, `saadaAgent.ts`, `socialConversation.ts`, `aiCorrections.ts` | Instructions, bounded agent loops, evidence checks, reported-information exclusions and review functions exist. Not proof of legal accuracy or prompt-injection immunity. |
| E5 | `src/pages/Privacy.tsx`, `AccountDeletion.tsx`, `convex/accountDeletion.ts`, `crons.ts` | Generic January 2024 privacy copy persists. Login removal/revocation exists; this does not erase retained case and audit records. Some targeted expiry jobs exist; a platform-wide approved retention/deletion schedule is not evidenced. |
| E6 | `socialMessaging.receive`, `socialMessaging.finishDraft`, `lib/socialHandoff.ts` | Incoming triage detects safety/sensitivity, but receive selects only an explicit human request for handover and releases listed historical automatic holds. FinishDraft can turn failed/unsupported answers into AI continuation without human takeover. Specialist flags and holds need a separate approved policy and wiring. |
| E7 | `FindHelp.tsx`, `RequestHelp.tsx`, `mobile/app/find-services.tsx`, `mobile/app/intake.tsx`, `legalHelp.submit` | Web Find Help uses filters. Mobile Find Help has structured matching/keyword search. Both Ask clients now have three principal source stages with shared confirmed-fact/review contracts and tested owner-scoped draft handling. Mobile rendering was checked through Expo web preview, not real-device acceptance. Shared adaptive AI clarification is still incomplete. |
| E8 | `docs/haki-yangu/ai-improvements-2026-11-16/production-release-audit-2026-11-17.md` | Dated production configuration/data/channel gaps, dependency advisories and release controls were recorded. Not a fresh remote or dependency audit. |
| E9 | Tests run 18 November | 62 targeted tests passed; `npm run test:security` passed (public-assets and static Convex checks plus two auth-routing tests already represented in the 62). Not 64 unique tests; not independent assurance. |
| E10 | `docs/platform-review/17-privacy-safeguarding-and-data-governance.md` | Useful design requirements already exist. A design statement is not evidence that every described control is implemented. |
| E11 | `docs/launch/routine-routing-checkpoint-2026-11-18.md`, `helpRouting.ts`, `providerRouting.ts`, shared routing/context and lifecycle helpers | Source-level reviewed scope, destination-consent evidence, eligibility/capacity, owner-isolated routing and revocation/expiry controls have synthetic handler evidence. Full suite passed 804/804; subsequent consent-hardening regressions passed 31/31. Feature disabled; no hosted/device/institutional release claim. Draft policy/disclosure wording and real provider review remain pending. |
| E12 | `docs/launch/web-routing-and-exceptions-2026-11-18.md`, `helpExceptions.ts`, web recipient/status/exception views | Explicit recipient permission and owner-scoped progress have web source callers. Support/safeguarding queues use scoped roles and claim-before-private-detail; ordinary withdrawal cancels its exception. Tests/preview are synthetic; specialist retention, policy sign-off, hosted and native parity remain open. Automatic review blocked remote analysis and later loopback rerun; local-only declaration/testing alternatives were used without an upload bypass. |

The user volunteered to approve privacy/legal and safeguarding decisions on 18 November. This records a proposed institutional decision owner; it does not establish a formal DPO appointment, legal qualification or completed approval. The later [mobile/provider checkpoint](../launch/mobile-routing-and-provider-setup-2026-11-18.md) records native beneficiary routing/status source integration and web provider setup/review, with synthetic regression/type/build evidence. Routing remains disabled and hosted/device/institutional acceptance remains open. All release-control boxes below remain open until their complete evidence is verified.

19 November source update: [shared legal retrieval checkpoint](../launch/shared-legal-retrieval-2026-11-19.md) records common app/social passage retrieval, request-only candidate reuse with fresh lookup eligibility, bounded semantic requests and context-preserving follow-ups. Local aggregate passed 946/946 excluding seven scanner-listener tests; types passed. Final-publication/delayed-send source revalidation, qualified language/legal evaluation and target-backend evidence remain open. This is partial evidence for E04/F02/I10, not closure of those or any release controls.

Subsequent 19 November source update: [legal evidence delivery checkpoint](../launch/legal-evidence-delivery-2026-11-19.md) adds final app publication and social draft/send-claim snapshot checks, same-chat disputed-source exclusion and separate tracking of all legal context vs shown citations. Local aggregate passed 963/963 excluding scanner-listener tests. Source rejection stays with AI rather than creating human takeover. External send timing, already delivered content, relevance/accuracy, target-backend configuration/data and qualified/independent evaluation remain open; no checklist item is closed.

Further 19 November source evidence: [directory evidence delivery checkpoint](../launch/directory-evidence-delivery-2026-11-19.md) extends the final gate to current local directory/profile/research/report records, public-field changes and phone alias exclusions, with context metadata separate from shown citations. The public service eligibility predicate is shared. Aggregate passed 982/982 excluding seven scanner tests; types/build/security passed. Real contact accuracy/coverage, external freshness, provider acceptance and institutional/hosted/independent evaluation remain open. No control is closed.

19 November matching evidence: [routing continuity checkpoint](../launch/routing-continuity-2026-11-19.md) records owner-visible current eligibility/authority, explicit helper-change permission and fourteen new handler/component checks. Accepted messaging, revoked-worker denial and appointment-request/non-booking behaviour have integrated synthetic evidence. Aggregate passed 996/996 excluding seven scanner tests; types/build/security passed. No real provider/data, device, operational or institutional control is closed.

19 November data evidence: [saved-data inventory](../launch/saved-data-inventory-2026-11-19.md) records artifact hashes, dated population boundaries and metadata gaps without raw personal/source-file data. Offline release readiness remains false. Aggregate passed 1,004/1,004 excluding seven scanner tests; actual configured public-directory probe failed, so live coverage is unverified. A saved source approval/indexing count is not an independent review, live data check or per-record migration manifest. No control is closed.

19 November operations evidence: [exception follow-up checkpoint](../launch/exception-follow-up-2026-11-19.md) records assigned/scope/version-gated internal markers and indexed metadata-only due filtering. They do not send notifications or establish a response SLA/duty rota. Aggregate passed 1,013/1,013 excluding seven scanner tests; types/build/security passed (474 public functions classified). Hosted/visual/operator and institutional requirements remain open; no control is closed.

19 November mobile cache evidence: [private cache recovery checkpoint](../launch/private-cache-recovery-2026-11-19.md) records generation invalidation, serialized cache sweeps/writes and failure recovery at authentication/account/logout boundaries. Aggregate passed 1,023/1,023 excluding scanner tests; types/build/export passed. A failed deletion can leave disk bytes until retry; no physical secure erasure, exported-copy revocation, actual native acceptance or legacy-link rotation is established. D05/C10 and related release controls remain open.

19 November CI preparation: [verification checkpoint](../launch/ci-verification-2026-11-19.md) records pinned, read-only, no-deploy workflow source with separate contracts/scanner/mobile jobs, advisory gates and readonly local declaration consistency. Local contract suite passed 1,027/1,027 excluding scanner-listener tests; 4 new policy/runner/codegen tests passed. No hosted run, fresh install/advisory result or branch-protection enforcement is evidenced. CI does not authorise launch or close institutional/operational controls.

Initial targeted tests: account-deletion, auth-routing, meta-messaging, mobile-cache-security, mobile-decoder-security, conversation-memory, connected-matching, help-flow, intake-submission, ai-usage and metered-ai test files under `scripts/`.

## Continuing access and file delivery update

The later [continuing-case-access checkpoint](../launch/continuing-case-access-2026-11-18.md) records stronger current-authority checks for routine case participants and minimal, revalidated offer briefs. Representative registered-handler evidence passed; hosted/private-file and independent assurance remain open. Intake availability/capacity changes are distinguished from suspension of continuing authority.

D05 has a confirmed source-level gap: some private query/processing paths still generate reusable direct storage URLs. The vendor documents that recipients can reuse such URLs without another application authorization check; use authenticated HTTP delivery for changing permissions and prepare a controlled rotation/migration for old URLs. The local call-site inventory contains no actual files, URLs or beneficiary data. [Convex file security model](https://docs.convex.dev/file-storage/overview). Do not claim the new query guards revoke already-issued links. Public assets and server-only processing must be classified separately; no real-data deletion/migration occurred. A later [private-file checkpoint](../launch/private-file-delivery-2026-11-18.md) adds a disabled authenticated byte-delivery path for case documents/voice and web consumers. The subsequent [native/owner-file checkpoint](../launch/native-owner-file-delivery-2026-11-18.md) adds mobile case/personal consumers, owner-only request attachment delivery and direct backend bytes for intake transcription. Temporary cache behaviour has synthetic evidence, not physical-device assurance. Consent/review/source/form categories, historical-link rotation and hosted/independent acceptance remain unfinished. D05 and the other release controls remain open.

## Legal and standards scope

- **Tanzania:** verify controller/processor registration, accountable DPO, processing purposes and lawful conditions, sensitive-data handling, rights and security with Tanzanian counsel/PDPC. The Act's application to Zanzibar excludes non-Union matters; establish the correct scope instead of treating all Tanzanian legal matters identically. Section 36 addresses significantly affecting automated decisions and reconsideration, subject to stated exceptions. Automatic recommendations should preserve choice, explanation and a practical human challenge path. [PDPC Act](https://pdpc.go.tz/documents/3/PERSONAL_DATA_PROTECTION_ACT_2022.pdf), [PDPC registration notice](https://pdpc.go.tz/).
- **Transfers and impact assessment:** Regulation 20 provides an overseas-transfer permit application process; regulation 33 and its form address DPIA. Map actual offshore services and obtain an applicability/permit determination before launch. A user saying YES, or a processor contract alone, is not proof all transfer requirements are satisfied. [PDPC Regulations](https://pdpc.go.tz/documents/4/THE_PERSONAL_DATA_PROTECTION_PERSONAL_DATA_COLLECTION_AND_PROCESSING_REGULATIONS_2023.pdf).
- **International scope:** assess GDPR Article 3 and EU AI Act Article 2 where relevant, and each funder's contract separately. Do not classify this product as automatically EU high-risk merely because it discusses law; intended use and territorial application require assessment. [GDPR](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/), [EU AI Act scope](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-2).
- **Engineering/governance baseline:** use NIST AI RMF (Govern, Map, Measure, Manage) and its GenAI profile; OWASP ASVS, MASVS and GenAI risks; humanitarian data-protection guidance; WCAG 2.2 AA as a proposed accessibility target. These are frameworks/targets, not certifications already earned. See sources below.

## How to close the checklist

The 100 controls below are a tailored baseline, not a universal or exhaustive statement of every applicable law or donor condition. All release checkboxes start open: source-level evidence does not alone close a production control. Add newly applicable controls after DPIA, threat modelling and funder review.

For each item record: named accountable owner, affected environment/channel, status (not assessed / gap / partial / verified / justified not applicable), evidence link, test/review date, reviewer and next review date. Mark checked only after evidence and accountable approval. A not-applicable decision needs a reason and approval. Risk acceptance cannot waive a legal obligation.

P0: close or safely exclude the affected feature before real sensitive-data launch/pilot. P1: close before broad public rollout and maintain operationally. P2: programme maturity or funder-specific gate; bring forward when required by risk or contract. Owners below are proposed roles, not confirmed appointments.

## A. Legal accountability and beneficiary rights

- [ ] **A01 P0 — Confirm the operating legal entity and controller/processor roles.** Owner: LSF Legal/DPO. Evidence: approved role map for LSF, partners and vendors.
- [ ] **A02 P0 — Verify PDPC registration obligations and current evidence.** Owner: Legal/DPO. Evidence: certificate/registration assessment and renewal owner; no NGO exemption assumed.
- [ ] **A03 P0 — Appoint an accountable DPO/privacy lead with escalation access.** Owner: LSF leadership. Evidence: mandate, monitored contact and delegated responsibilities.
- [ ] **A04 P0 — Record processing purposes and lawful conditions.** Owner: Legal/DPO. Evidence: records of processing covering identity, legal narratives, documents, audio, location, analytics and messaging.
- [ ] **A05 P0 — Complete DPIA and beneficiary harm assessment.** Owner: DPO/Safeguarding/Engineering. Evidence: reviewed flows, likelihood/severity, mitigations, residual risks and required consultation.
- [ ] **A06 P0 — Replace generic privacy copy with approved English/Kiswahili notices.** Owner: Legal/Product. Evidence: actual purposes, recipients, international processing, retention, rights and functioning contacts; E5 is a gap.
- [ ] **A07 P0 — Separate service, AI, voice and destination-sharing permissions.** Owner: Product/DPO. Evidence: versioned understandable consent, withdrawal and non-AI alternative; no consent inferred from an upload or silence.
- [ ] **A08 P0 — Establish access/correction/erasure/restriction/objection/reconsideration processes.** Owner: DPO/Operations. Evidence: safe identity checks, tracked requests and jurisdiction-specific deadlines; no copied GDPR deadline assumed.
- [ ] **A09 P0 — Establish child and assisted-user processing rules.** Owner: Legal/Safeguarding. Evidence: age-appropriate notices, justified minimal age handling, safe guardian/proxy authority and exceptions where guardian contact creates risk.
- [ ] **A10 P1 — Assess all actual jurisdictions and donor obligations.** Owner: Legal/Grants. Evidence: Mainland/Zanzibar and international applicability memo, confidentiality/legal-aid scope, contract requirements and review triggers.

## B. Processors, international transfers and contracts

- [ ] **B01 P0 — Inventory every processor/recipient and SDK.** Owner: DPO/Engineering. Evidence: Clerk, Convex, OpenAI, Vercel, Meta, n8n if active, email/push, maps and diagnostics as actually used.
- [ ] **B02 P0 — Map processing, storage, support access and backup countries.** Owner: Engineering/DPO. Evidence: deployed account settings and vendor documentation, not assumptions based on HTTPS or a website domain.
- [ ] **B03 P0 — Resolve offshore-transfer approvals/permits.** Owner: Legal/DPO. Evidence: current PDPC/counsel determination and required permissions covering actual recipients/data/purposes.
- [ ] **B04 P0 — Execute appropriate processor and confidentiality agreements.** Owner: Legal/Procurement. Evidence: purpose/instructions, security, subprocessors, incident support, rights, deletion and audit terms.
- [ ] **B05 P0 — Verify OpenAI account data controls and retention.** Owner: Engineering/DPO. Evidence: enabled endpoints, opt-ins, storage and abuse-monitoring settings; `store:false` is not proof of zero retention.
- [ ] **B06 P0 — Verify business messaging roles, permissions and disclosures.** Owner: Messaging/DPO. Evidence: Meta account ownership, approved access, channel policies, service window handling and privacy links.
- [ ] **B07 P0 — Minimise and redact information before external processing.** Owner: Engineering/Safeguarding. Evidence: purpose-based payloads; identities/credentials/exact safehouse locations unnecessary to the task are excluded.
- [ ] **B08 P1 — Review processor assurance and change notices.** Owner: Security/Procurement. Evidence: relevant security reports, subprocessors, incident terms, renewal and review schedule.
- [ ] **B09 P1 — Define vendor exit, deletion and migration procedures.** Owner: Operations/Engineering. Evidence: export format, identity/storage mapping, revocation and deletion confirmation.
- [ ] **B10 P1 — Separate donor reporting from beneficiary processing.** Owner: Grants/DPO. Evidence: approved aggregate exports and suppression; no raw case/DM access by default or content reuse for training/marketing without a separate lawful assessment.

## C. Identity, access, secrets and application boundaries

- [ ] **C01 P0 — Review every public backend endpoint and actor.** Owner: Security/Engineering. Evidence: role/object/organisation access matrix including guests, dismissed workers and forged IDs; E1 is partial evidence.
- [ ] **C02 P0 — Enforce staff/admin MFA and lifecycle controls.** Owner: IT/LSF leadership. Evidence: deployed MFA/session settings, invitations, leavers, role reviews and service-account restrictions.
- [ ] **C03 P0 — Prove cross-user/case/organisation isolation.** Owner: Engineering/Independent tester. Evidence: negative tests for reads, search, files, messages, referrals, exports and realtime subscriptions.
- [ ] **C04 P0 — Enforce specialist scope for restricted matters.** Owner: Safeguarding/Security. Evidence: ordinary admins and inbox readers cannot indiscriminately access survivor/child/whistleblower information.
- [ ] **C05 P0 — Audit and rotate exposed credentials.** Owner: Security. Evidence: inventory, least-privilege projects, secret history scan, any keys shared in chats rotated, backend-only use and revocation rehearsed; do not publish values.
- [ ] **C06 P0 — Verify authenticated Meta ingress and replay controls.** Owner: Messaging/Security. Evidence: deployed signature/account checks, event deduplication, throttling and duplicate/reordered delivery tests; E2 is source evidence.
- [ ] **C07 P0 — Close legacy and guest bypasses.** Owner: Engineering. Evidence: n8n chatbot proxy threat/abuse review, retirement or safe migration; never expose signed-in private tools to guests.
- [ ] **C08 P1 — Verify browser/session/network controls.** Owner: Security. Evidence: TLS, CSP, CORS, secure sessions, sensitive referrer handling, relevant CSRF/XSS/SSRF protections and logout revocation in deployment.
- [ ] **C09 P1 — Audit sensitive access and consequential changes.** Owner: Security/Operations. Evidence: who/what/when/reason for sensitive reads, downloads, exports, roles and overrides; restricted review and tamper resistance without copying whole narratives into logs.
- [ ] **C10 P1 — Verify shared-device and mobile protection.** Owner: Mobile/Security. Evidence: secure token storage, per-account cache isolation/purge, app-switcher exposure, lost-device response and safe recovery; targeted tests are partial evidence only.

## D. Data lifecycle, uploads and confidentiality

- [ ] **D01 P0 — Classify data and assign retention periods.** Owner: DPO/Legal. Evidence: public, personal, case-confidential and highly restricted classes; approved purposes, durations and legal exceptions.
- [ ] **D02 P0 — Implement erasure/anonymisation beyond login deletion.** Owner: Engineering/DPO. Evidence: related rows, documents, chats, audio, transcripts, extracted text, vectors and vendor copies handled per schedule; E5 remains partial.
- [ ] **D03 P0 — Verify encryption and key-management claims.** Owner: Security. Evidence: actual transit/rest configuration, administrative access, key rotation and backup protection; do not claim app-wide end-to-end encryption.
- [ ] **D04 P0 — Enforce private upload quarantine and scanning.** Owner: Engineering/Security. Evidence: production scan gate, file types/signatures/sizes, malformed/encrypted/archive handling, resource bounds and scanner outage behaviour.
- [ ] **D05 P0 — Prevent private file URL and metadata leakage.** Owner: Engineering. Evidence: authorised delivery, caching behaviour, public-search exclusions, image metadata/location handling and no private attachments in public RAG.
- [ ] **D06 P0 — Define and test voice/media lifecycles.** Owner: DPO/Engineering. Evidence: voice permission, temporary download/upload expiry, transcript correction, retention and deletion of pending/failed recordings.
- [ ] **D07 P1 — Implement justified holds and deletion receipts.** Owner: Legal/Engineering. Evidence: purpose/expiry/access for legal or safeguarding holds and transparent reasons for retained data.
- [ ] **D08 P1 — Protect backups and prove restoration/deletion behaviour.** Owner: Operations/Security. Evidence: access, expiry, restore test, deletion tombstones and prevention of reintroducing erased records.
- [ ] **D09 P0 — Exclude private data from public repositories/previews/logs.** Owner: Engineering/Security. Evidence: full tracked/history/artifact review, synthetic test records, private QA evidence and deployment preview restrictions.
- [ ] **D10 P1 — Verify disclosures against network/SDK behaviour.** Owner: DPO/Mobile/Web. Evidence: analytics, error reporting, maps, push and URLs reveal only permitted minimum metadata; neutral notification previews.

## E. AI governance and model security

- [ ] **E01 P0 — Approve intended uses and prohibited uses.** Owner: LSF AI owner/Legal. Evidence: advice/information boundaries, no human impersonation or fabricated representation, no autonomous merits/eligibility determination or filings.
- [ ] **E02 P0 — Maintain an AI system inventory and accountable owner.** Owner: AI owner. Evidence: every channel, model, helper call, prompt, tool, data source, version and release owner.
- [ ] **E03 P0 — Separate model output from backend authority.** Owner: Engineering. Evidence: schema validation, server identity, allowed tools, explicit confirmation, idempotence and transaction checks; model text cannot approve permissions or fabricate success.
- [ ] **E04 P0 — Test direct and indirect prompt injection.** Owner: Security/AI QA. Evidence: hostile messages, retrieved documents, OCR, voice transcripts and directory fields cannot obtain extra access or unsafe tool execution.
- [ ] **E05 P0 — Define bilingual quality/safety release gates.** Owner: Legal reviewers/AI QA. Evidence: supported claims, jurisdiction, real source citations, incorrect-contact handling, unavailable evidence and unsafe action tests.
- [ ] **E06 P0 — Define oversight, appeal and emergency behaviour.** Owner: Legal/Safeguarding. Evidence: beneficiaries can request review; critical safety never depends solely on the model or a user knowing the word HUMAN.
- [ ] **E07 P1 — Version and review prompts/models/tools.** Owner: AI owner/Engineering. Evidence: independent approval where required, regression results, migration compatibility and rollback; no direct production prompt edits without traceability.
- [ ] **E08 P1 — Evaluate fairness and accessibility.** Owner: Product/Legal/Community reviewers. Evidence: Kiswahili dialects, typos, mixed language, English, voice errors, disability, location coverage and low literacy; collect evaluation attributes only when justified.
- [ ] **E09 P1 — Monitor incidents and errors with limited data.** Owner: AI Operations/DPO. Evidence: structured signals, secure sampling/review and no indiscriminate long-term transcript collection or sensitive hidden reasoning logs.
- [ ] **E10 P1 — Maintain a documented AI risk register.** Owner: AI owner/Leadership. Evidence: NIST Govern/Map/Measure/Manage mapping, residual risks, staff training, review cadence and kill-switch authority.

## F. Legal knowledge, RAG and directory integrity

- [ ] **F01 P0 — Record provenance for every eligible source.** Owner: Legal-content lead. Evidence: publisher, edition, jurisdiction, effective/review dates and approved public/private status.
- [ ] **F02 P0 — Separate upload, extraction, indexing and legal approval.** Owner: Content lead/Engineering. Evidence: an indexed document is not automatically approved; withdrawals propagate to retrieval and caches.
- [ ] **F03 P0 — Verify all public launch knowledge on the target backend.** Owner: Content/Release leads. Evidence: selective migration manifest, mapped IDs/files and relevant retrieval; development counts do not establish production readiness.
- [ ] **F04 P0 — Keep public contact references distinct from verified intake.** Owner: Directory lead. Evidence: actual contact provenance, verification date, service coverage, opening/intake state and contact-only labels.
- [ ] **F05 P0 — Restrict confidential safehouse and sensitive locations.** Owner: Safeguarding/Directory lead. Evidence: specialist broker/contact route and public-output exclusions; no unsafe precise address/map exposure.
- [ ] **F06 P1 — Operate reported-error correction end to end.** Owner: Directory/Legal-content leads. Evidence: clarify error, exclude in same conversation, offer alternatives, review shared record and verify suspension/correction; E4 is partial.
- [ ] **F07 P1 — Expire or recheck stale facts.** Owner: Content/Directory leads. Evidence: changes in law, contact numbers, staff, capacity, reporting periods and current LSF information have owners and review schedules.
- [ ] **F08 P0 — Review rights/confidentiality before ingestion.** Owner: Legal/Content. Evidence: copyright/licence, sensitive court parties, confidential reports and draft annual financial material approved for the intended audience.
- [ ] **F09 P1 — Separate legal evidence from personal and institutional context.** Owner: AI/Content leads. Evidence: reports, prior AI answers and document summaries cannot establish law; citations support the actual proposition.
- [ ] **F10 P1 — Test RAG isolation and poisoning resistance.** Owner: Security/AI QA. Evidence: only eligible current authorised passages retrieved, source-ID integrity and cross-user vector search exclusions.

## G. Clarification, matching and user control

- [ ] **G01 P0 — Create one shared confirmed-intake contract.** Owner: Product/Engineering. Evidence: issue, necessary location/jurisdiction, desired help, language, safety and contact preference reused across Find/Ask/chat.
- [ ] **G02 P1 — Add adaptive clarification to Find Help.** Owner: Product/Engineering. Evidence: editable search plus one relevant follow-up where ambiguity changes results; no compulsory full case story just to browse.
- [ ] **G03 P1 — Add adaptive clarification to Ask for Help.** Owner: Product/Engineering. Evidence: short description, focused follow-ups, review/correction before destination-sharing and fewer unnecessary mandatory fields.
- [ ] **G04 P0 — Track confirmed versus inferred facts.** Owner: Engineering/AI QA. Evidence: fact source and correction invalidate affected matching; conflicting location/issue prompts confirmation rather than a silent guess.
- [ ] **G05 P0 — Enforce eligibility rules outside the model.** Owner: Engineering/Legal. Evidence: jurisdiction, issue scope, language, verified provider, safe access, declared capacity and assignment-time rechecks.
- [ ] **G06 P0 — Explain matching and preserve alternatives/appeal.** Owner: Product/Legal. Evidence: why it fits, coverage versus distance, no-match explanation and human review route; no automatic permanent denial or case closure.
- [ ] **G07 P0 — Require destination-specific informed sharing.** Owner: DPO/Engineering. Evidence: reviewed summary/fields, selected recipient, versioned consent, revocation and consent revalidation for changed recipients.
- [ ] **G08 P1 — Keep browsing and intake accessible without AI.** Owner: Product/Mobile/Web. Evidence: forms/filters, text alternatives to voice, screen readers, large text, low bandwidth and WCAG 2.2 AA assessment.
- [ ] **G09 P0 — Separate published contacts from assignable providers.** Owner: Directory/Engineering. Evidence: professional verification, account ownership, organisation affiliation and availability before receiving offers.
- [ ] **G10 P0 — Preserve existing work during rollout.** Owner: Release/Engineering. Evidence: versioned drafts, compatible statuses, cancellation/rematch rules and no duplicated or lost requests across old/new flows.

## H. Safeguarding and human support

- [ ] **H01 P0 — Approve and wire a safety exception policy.** Owner: Safeguarding/Engineering. Evidence: urgent danger, child protection and restricted matters create appropriate scoped alerts; E6 identifies a wiring gap.
- [ ] **H02 P0 — Separate safety flags from conversation takeover.** Owner: Safeguarding/Product. Evidence: useful AI can continue within approved boundaries while specialist follow-up is tracked; routine replies do not require approval.
- [ ] **H03 P0 — Define human takeover and resumption by risk.** Owner: Operations/Safeguarding. Evidence: ordinary takeover may expire after approved inactivity; unresolved safety/AI opt-out cannot be cleared by a generic 30-minute timer.
- [ ] **H04 P0 — Staff the exceptions queue and state honest service hours.** Owner: LSF Operations. Evidence: named rota, acknowledgement targets, overdue alerts, supervisor backup and after-hours behaviour; no false emergency-response promise.
- [ ] **H05 P0 — Ask safe communication preferences.** Owner: Safeguarding/Product. Evidence: safe callback/time/channel, no unsolicited sensitive SMS or disclosure to a shared phone/account.
- [ ] **H06 P0 — Enforce conflict-of-interest and suitability handling.** Owner: Legal/Provider operations. Evidence: a provider can decline safely without broad disclosure, client can request another helper and the case remains open appropriately.
- [ ] **H07 P1 — Train and bind staff/providers.** Owner: Operations/Legal. Evidence: confidentiality, safeguarding/PSEA, professional boundaries, responsible AI use, records handling and misconduct response.
- [ ] **H08 P0 — Preserve complaint and correction routes.** Owner: Safeguarding/DPO. Evidence: accessible complaint intake, non-retaliation, escalation ownership and independent review where warranted.
- [ ] **H09 P1 — Prevent harmful secondary use.** Owner: DPO/Grants. Evidence: consented stories, careful aggregate reporting, small-group suppression and no targeting/surveillance or vulnerability scoring that excludes people from help.
- [ ] **H10 P1 — Validate danger detection with affected communities/specialists.** Owner: Safeguarding/AI QA. Evidence: informal Kiswahili and negation cases, false alarms, missed danger and safe ambiguous responses; keywords alone are insufficient.

## I. Reliability, cost and operational resilience

- [ ] **I01 P0 — Configure production spending admission and model pricing.** Owner: Engineering/Finance. Evidence: enforced allowance, priced models, per-user/channel bounds and honest over-budget non-AI options; E3 is source evidence.
- [ ] **I02 P0 — Prove bounded agent calls and resource consumption.** Owner: Engineering. Evidence: completion/tool limits, deadlines, audio/file size limits and outage behaviour; no uncontrolled retry loops.
- [ ] **I03 P0 — Make workflow writes transactional and replay-safe.** Owner: Engineering. Evidence: concurrent capacity, consent, duplicate requests, changed drafts and duplicate offer tests.
- [ ] **I04 P0 — Make delivery states truthful.** Owner: Engineering/Operations. Evidence: offered/accepted/delivered/failed distinction, retries only when safe, uncertain-send reconciliation and one authoritative messaging backend.
- [ ] **I05 P0 — Operate expiry, cancellation and bounded rematching.** Owner: Engineering/Operations. Evidence: jobs are deployed, audited and monitored; a changed recipient never inherits unrestricted sharing permission.
- [ ] **I06 P1 — Monitor errors, queue age and provider acceptance.** Owner: Operations/Engineering. Evidence: actionable alerts, source gaps, token expiry and staff ownership; no sensitive-content leakage to monitoring vendors.
- [ ] **I07 P0 — Rehearse backup/restore and release rollback.** Owner: Operations/Release. Evidence: recovery objectives, tested restoration, compatible migrations and safe Meta cutover; frontend rollback alone is insufficient.
- [ ] **I08 P1 — Keep an approved incident/breach runbook.** Owner: Security/DPO/Safeguarding. Evidence: detection, containment, evidence preservation, risk assessment, applicable notification duties and rehearsal; do not assume a universal 72-hour rule.
- [ ] **I09 P1 — Measure cost against successfully completed help.** Owner: Finance/Product. Evidence: per-feature/model usage, latency, grounded answers, correction rate and completed connections; cheaper-model routing must pass quality gates.
- [ ] **I10 P1 — Review aggregate queries, caches and fallbacks.** Owner: Engineering. Evidence: retire full-chat budget scans after authoritative enforcement is confirmed; bounded database work and invalidation for withdrawn sources/corrected facts.

## J. Independent assurance, release evidence and funding

- [ ] **J01 P0 — Triage dependencies and exposed components.** Owner: Security/Engineering. Evidence: fresh scans, reachable critical/high fixes, supported versions and documented residual risks; E8 reported unresolved advisories.
- [ ] **J02 P0 — Protect production release management.** Owner: Release/IT. Evidence: reviewed PRs, CI, branch protections, separated environments, admin control and service credentials; local tests alone do not satisfy this.
- [ ] **J03 P0 — Commission proportionate independent security testing.** Owner: LSF leadership/Security. Evidence: web/API/mobile/AI/data-access scope, report, remediation and retest; use ASVS/MASVS/GenAI threats.
- [ ] **J04 P0 — Obtain legal-content and safeguarding release review.** Owner: Legal/Safeguarding leads. Evidence: signed scope, tested high-risk journeys and reviewed exceptions; engineering cannot self-certify lawfulness.
- [ ] **J05 P1 — Validate real user journeys in each released channel.** Owner: QA/Operations. Evidence: beneficiaries, paralegals, organisations and admins; bilingual, permissions, consent, media, failure and recovery tests on real release candidates.
- [ ] **J06 P0 — Approve a limited pilot and stage gates.** Owner: Leadership/DPO. Evidence: eligible users/data/features, monitoring/stop rules, oversight, unresolved exclusions and documented progression to public launch.
- [ ] **J07 P0 — Complete store/platform declarations accurately.** Owner: Release/DPO. Evidence: Apple/Play privacy/data-safety/deletion, AI disclosures, permissions, supported audience and Meta review for actual enabled features.
- [ ] **J08 P1 — Assemble the donor due-diligence pack.** Owner: Grants/AI owner. Evidence: architecture/data flow, system card, DPIA, policies, processor register, test/evaluation summaries, budget, impact indicators and accountable owners.
- [ ] **J09 P2 — Assess independent management-system certification if useful.** Owner: Leadership/Procurement. Evidence: funder/risk-based decision on ISO 27001/27701/42001 or equivalent assurance; do not advertise certification absent a valid scope/certificate.
- [ ] **J10 P1 — Approve residual risk and review claims regularly.** Owner: Leadership/Legal/DPO/Safeguarding. Evidence: dated release sign-off, remediation ownership, review cadence and truthful public/funder claims; a 100-item checklist is not permanent immunity from risk.

## Clarification design and efficiency decision

The agent already has `ask_clarification`, contextual history and procedural instructions to ask one relevant question. This is not yet a shared conversational intake engine in both Find and Ask.

Updated 19 November source state: Find Help now presents results first with optional filters in web/mobile; Ask uses three principal stages and a shared confirmed-intake object. Optional explicitly permitted AI clarification has bounded source-level controls and defaults off. Hosted, physical-device, accessibility and observed-user acceptance remain open; historical eight-step mobile descriptions no longer represent the current source. See the launch execution checkpoints for dated evidence.

Suggested example: “Sijapewa hela zangu, niko Magomeni.” First determine whether this is salary, business payment or a loan only if context does not already establish it. Confirm the relevant location/jurisdiction if ambiguous. Ask what outcome/help is wanted when necessary. Do not demand an exact home address, NIDA or a full account of events just to find help. Show a short editable summary before sharing. A correction changes the stored confirmed facts and recomputes affected results rather than merely adding another sentence to the prompt.

Technical contract: store field value, origin (user-supplied / verified lookup / AI inference), confirmation state and update version. A model proposes facts/questions; validators check types and required fields; backend rules match; user confirms consequential sharing; providers accept. Unknown/uncertain facts are not fabricated. Avoid arbitrary confidence percentages as legal assurance. Missing facts prompt clarification; no match preserves alternatives and human reconsideration instead of an automatic refusal or closure.

Recommended architecture remains one bounded conversational agent plus shared evidence/directory tools and a deterministic coordinator. Multiple autonomous agents or MCP do not themselves establish security or compliance. Use selective retrieval, bounded history, model-free operational actions and tested cheaper-model routing. Before changing model/prompt, compare bilingual comprehension, grounding, tool correctness, latency and cost per successful help journey. Retain a non-AI path when the provider is down or the allowance is exhausted.

## Delivery gates and responsibility

1. **Before sensitive pilot:** resolve P0 legal/safeguarding scope, registration/transfer position, notices/retention, access/security findings, production data/configuration and independent assurance appropriate to the pilot. Exclude features whose gates are unmet.
2. **During implementation:** shared confirmed intake, role-scoped exception workflows, reliable coordinator, correction/deletion lifecycles, migration compatibility and meaningful regression tests.
3. **Before public rollout:** real-channel/native acceptance, independent retests, trained staffed operations, published accurate notices, store/channel permission evidence and signed release record.
4. **Ongoing:** incident exercises, access/content/vendor reviews, new dependency/model evaluations, queue/cost monitoring, beneficiary feedback and donor-specific annexes.

Engineering can prepare documentation, implement controls and produce technical evidence. LSF must supply/approve institutional appointments, lawful processing and safeguarding policy, processor agreements, regulatory evidence, operating rota and release risk acceptance. Independent reviewers supply legal/security assurance. No control is marked complete by this report.

## Primary references checked 18 November 2026

- [Tanzania PDPC Act](https://pdpc.go.tz/documents/3/PERSONAL_DATA_PROTECTION_ACT_2022.pdf)
- [Tanzania processing regulations](https://pdpc.go.tz/documents/4/THE_PERSONAL_DATA_PROTECTION_PERSONAL_DATA_COLLECTION_AND_PROCESSING_REGULATIONS_2023.pdf)
- [PDPC registration/transfer information](https://pdpc.go.tz/)
- [NIST AI RMF](https://www.nist.gov/itl/ai-risk-management-framework), [Playbook](https://www.nist.gov/itl/ai-risk-management-framework/nist-ai-rmf-playbook), [GenAI profile](https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf)
- [OWASP ASVS](https://asvs.owasp.org/), [MASVS](https://mas.owasp.org/MASVS/), [GenAI risks](https://genai.owasp.org/llm-top-10/)
- [ICRC humanitarian data-protection handbook](https://www.icrc.org/en/data-protection-humanitarian-action-handbook)
- [OpenAI API data controls](https://developers.openai.com/api/docs/guides/your-data)
- [GDPR territorial scope, Article 3](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng/), [EU AI Act scope](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-2)
- [WCAG 2.2](https://www.w3.org/TR/WCAG22/)
- [Google Play user-data policy](https://support.google.com/googleplay/android-developer/answer/10144311), [Apple review guidelines](https://developer.apple.com/app-store/review/guidelines/)

# Pilot provider preparation

19 November 2026. Development only. Actual provider recruitment and institutional review remain open. The project owner confirmed that they currently have no pilot provider names or existing app accounts to nominate. No invitations, account approvals, source approvals or outreach were performed.

## What engineering completed

- Provider setup and authorised scope review no longer depend on automatic matching being switched on. The web and native clients check a deployed backend capability; older backends remain unavailable safely. This lets providers prepare before routing activation.
- Explicit synthetic paralegal applications cannot establish a real routing affiliation. Public contact records remain separate from registered, verified, available providers.
- An admin-only legacy-law classification action now exists for already-approved sources without a source type. It requires a different administrator from the uploader, explicit legal-source confirmation, a reason and an unchanged metadata snapshot. It preserves the original approval, review date, text and files, and records an audit event. It does not certify amendments or renew a legal review.
- New source approvals require an explicit legal/LSF classification; legal references require an appropriate jurisdiction. The pending-source editor asks the reviewer to choose rather than silently treating missing metadata as law.
- Development backend changes are deployed. Website/native client changes are local and still require their normal release and device acceptance. Matching and website guest AI were not enabled.

## Bring the first providers onboard

1. **LSF selects willing providers.** Each needs their own app account and consent to participate. Do not convert the published paralegal directory into accounts or assume that a listed phone grants permission to share client matters.
2. **Applicant supplies evidence.** Use the signed-in `/join` route. The web application already supports required identity and qualification-certificate uploads, plus an optional CV. LSF must check the actual evidence and contact ownership. Secure upload configuration is distinct from a successful runtime scan/upload test.
3. **LSF reviews the application.** Use `/dashboard/paralegal-reviews`. Confirm professional eligibility, organisation affiliation where applicable and independently review the supporting documents. A QA record or incomplete invitation is not a pilot provider.
4. **Publish reviewed training.** Use `/dashboard/training-management`. Staff/admin submit bilingual content with its genuine source and review date; a different administrator approves it. At least one current required module and completion of the applicable module versions are prerequisites for onboarding. There were no training modules in the recovery snapshot; do not mark providers trained without material and completion evidence.
5. **Provider completes readiness.** Review confidentiality, ethics, conduct and safeguarding requirements; complete the current required learning and profile. The provider declares their availability rather than an administrator inventing capacity.
6. **Provider prepares service scope.** Record supported issues, areas and languages, public meeting/service locations where appropriate and current capacity. Provider preparation can happen while matching is off.
7. **Authorised reviewer approves scope.** Use `/dashboard/provider-routing-reviews`. Organisation workers also need verified membership, agreement and appropriate scoped authority. Public contact verification alone does not grant client-record access.
8. **Run a controlled journey.** With the chosen provider, demonstrate beneficiary clarification and consent, an actual offer, acceptance, scoped messages/files and completion on real devices. Stop at any failed permission, disclosure or safeguarding gate.

## Training preparation for LSF review

The following is a curriculum proposal, not published training or institutional policy. LSF must supply/confirm the actual source material, accountable owners, service rules and review dates before submission.

| Module | English / Kiswahili purpose | Required review input |
| --- | --- | --- |
| Privacy and consent / Usiri na ridhaa | Explain what can be recorded, shared with a chosen helper and withdrawn. | Approved privacy notice, sensitive-data handling and records rules. |
| Safeguarding / Ulinzi na usalama | Recognise urgent risks, protect children and avoid exposing sensitive locations. | Approved safeguarding procedure, responsible operators and response coverage. |
| Scope and professional conduct / Mipaka ya kazi na maadili | Explain qualifications, conflicts, confidentiality and when specialist assistance is needed. | Applicable professional guidance and LSF conduct requirements. |
| Working with an app request / Kushughulikia ombi kwenye programu | Practise accept/decline, safe communication, documents, follow-up, transfer and closure. | Reviewed current product walkthrough and genuine support contact. |

## Evidence and remaining limits

- Fresh complete development metadata traversal: `evidence/live-data-inventory-2026-11-19T12-51-35-251Z.json`. Two latest applications: one explicit fixture and one other application lacking ID/certificate, verified status, onboarding/ethics/conduct/safeguarding completion and routing profile. The other record is a potential candidate only, not independently confirmed as a real available provider. Zero current approved/required training modules; secure-upload configuration present, runtime untested. Public published-directory lookup remains enabled; website guest AI is disabled.

- Local full suite: 1,161 contracts passed; seven scanner-listener tests excluded. Web/Node/backend/native type checks, web build/security and offline native web export passed. Security registry covers 481 public functions. A native web export is not a native-device test.
- The final read-only resource projection additionally passed eight focused checks, backend types and static security before its development deployment.
- Prepared a private, read-only reviewer packet for all 143 documents: 11 approved legacy law classifications, 89 pending legal candidates, 26 unresolved legacy records, seven historical exclusions, six metadata-published LSF reports, two draft holds and two unresolved LSF publications. Suggestions are not decisions. Aggregate evidence: `evidence/knowledge-review-preparation-2026-11-19T12-31-58-736Z.json`.
- Known cleared test sessions are now absent after expiry, alongside 14 successful periodic purge executions. See `evidence/website-retention-observation-2026-11-19.json`. This closes the narrow test-record observation, not backup/legal-hold or institutional retention review.
- Real assignable providers, independently reviewed legal/current LSF content, actual upload scanning, native/channel acceptance and the wider operational/release gates remain open. Production and the homepage are unchanged.

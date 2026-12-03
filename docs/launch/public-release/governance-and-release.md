# LSF privacy, safeguarding and release approvals

Working drafts for the LSF privacy lead, legal counsel, safeguarding lead and platform owner. Record evidence, approval date, responsible person and release version for each decision.

## Tanzania regulatory record

- **Controller registration.** Confirm the LSF entity, current PDPC controller registration and activities covered, and whether any update is needed for Haki Yangu. PDPC lists different supporting documents for private organisations and NGOs. Use the registration certificate and applicable Tanzania Revenue Authority TIN evidence. Include an audited report if required by the chosen category and an LSF letter introducing the designated Data Protection Officer where applicable. Verify the correct category with LSF and PDPC.
- **Lawful processing.** Record a specific lawful basis for each purpose, plus the conditions for sensitive personal data and services involving children. Keep user permission for optional AI, voice, precise location and referral disclosure distinct. Confirm first-contact notices, withdrawal and non-AI assistance. Approve handling of guardian involvement and cases where contacting a guardian may put someone at risk.
- **International transfers.** For each vendor or recipient, identify the actual processing country, data, purpose, transfer frequency, storage/backup locations, access and subprocessors. Confirm the applicable permit or other legal requirements with LSF and the PDPC before sending real case data abroad. Prepare the permit submission with the data map, safeguards, agreements and risk assessment.
- **Geographical scope.** Mainland Tanzania is the initial planning scope pending LSF approval. The Act’s application provision excludes Zanzibar non-union matters. Obtain a jurisdiction-specific review before extending the programme, legal content or processing coverage into Zanzibar.
- **Complaints and rights.** Publish a staffed route for access, correction, objection, withdrawal, deletion and complaints where applicable. Keep a private request log, due dates and evidence of completion.

[Personal Data Protection Act](https://pdpc.go.tz/documents/3/PERSONAL_DATA_PROTECTION_ACT_2022.pdf?download=1)  
[Personal Data Collection and Processing Regulations](https://pdpc.go.tz/publications/the-personal-data-protection-personal-data-collection-and-processing-regulations-2023/)  
[PDPC registration](https://pdpc.go.tz/services/registration/)  
[PDPC cross-border permits](https://pdpc.go.tz/services/cross-border-data-transfer-permit/)

## Record of processing and retention schedule

| Record | Purpose and authorised destination | What LSF must confirm |
|---|---|---|
| Account, phone, email and preferences | Sign-in and chosen contact. Clerk, authorised account support and backend. | Identity and recovery, final account deletion, verified phone ownership, OTP log expiry and vendor data locations. |
| Help request, case, messages and documents | Casework and referral. Assigned provider, authorised LSF personnel and restricted storage. | Minimum fields, recipient scope, verified disclosure, legal holds, case/attachment retention and deletion method. |
| Website AI guest chat | Temporary guidance. Application backend and OpenAI where enabled. | Development plan used a 60-minute guest session. Verify actual production configuration, cleanup, logs and backups. |
| App AI and optional voice/document processing | User-authorised assistance. Application backend and approved AI or transcription processors. | Exact stored fields, model/vendor settings, consent versions, data minimisation and expiry per artifact. |
| Social DMs and voice | LSF support in Meta channels and optional AI. | Code schedules social redaction at 90 days. Confirm real jobs, remaining metadata, Meta-held records, processor retention and early deletion handling. |
| Provider and organisation evidence | Review of eligibility, capacity and service delivery. | Private files, reviewer permissions, approved directory publication fields, stale data review and applicant deletion. |
| Location and contact | Help matching and optional location services. | Distinguish manually entered area from device location, verify permission, limit precision and expiry, and exclude sensitive locations from public output. |
| Usage, performance and audit | Reliability, review, billing and operational reporting. | Allowed event fields, raw log retention, export review, restricted access, old data clean-up and small-group suppression. |
| Backups and incident records | Recovery, response and accountability. | Expiry, isolation, restoration behaviour after deletion, deletion exceptions and approved audit retention. |

For each row record the owner, approved legal basis, location, processors, retention trigger, duration, deletion action and legal-hold exception. Do not copy development defaults into public policy without testing.

## Vendor and transfer register

Confirm actual app build and production deployment before completing the register. Review Meta for DMs, OpenAI for enabled model and transcription features, Convex for database/storage, Clerk for identity, and the selected website host. Check email, push, monitoring and other SDKs against shipped traffic. Mark NextSMS and any USSD provider as pending until their live role is approved. Check whether legacy n8n or any forwarding remains active before declaring it retired.

For each active vendor attach a data processing agreement or applicable terms, processing locations, subprocessors, retention/deletion commitments, security measures, incident contacts, access controls and a verified training/data-use setting where relevant. Contract and settings evidence must match what the product says publicly.

## Data protection impact assessment draft

**Purpose.** Help users find legal information and verified assistance, connect them to qualified providers, track outcomes and let authorised staff operate a safe service. Review pilot necessity, alternatives, and what can stay in a human or directory flow.

| Risk | Mitigation to test | Evidence or decision needed |
|---|---|---|
| Harmful legal answer or wrong jurisdiction | Require approved current sources and jurisdiction checks. Ask clarifying questions, show uncertainty, and offer qualified human support. | Reviewer signs off test questions in both languages and escalations. |
| Sensitive data exposed in AI or DMs | Ask permission before processing, minimise vendor input, and use restricted casework for confidential records. | Replay a consent decline, withdrawal and voice/attachment approval using synthetic cases. |
| Unsafe callback, shared phone or sensitive location | Give a safe-channel choice, ask before sharing with a named provider, use neutral notifications and keep restricted locations out of public responses. | Verify tests cover a wrong number, no consent and a different provider. |
| Child, GBV or urgent case mishandled | Route to the approved team and current public entry points. Define what happens outside staffed hours and avoid promising immediate response. | Signed safeguarding playbook and drill with authorised LSF staff. |
| Data kept after a valid request to delete | Verify request identity safely, map records by channel, apply lawful exceptions and log completion across processors. | Evidence of one deletion from each entry point, including an account with no email and DM-only use. |
| Disclosure in statistics or export | Use approved aggregate reporting, field allowlists, small-cell suppression and separate case access. | Donor report passes disclosure review including comparison with earlier releases. |
| Account takeover, failed transport or unauthorised vendor access | Restrict roles, verify webhooks, secure tokens, test access boundaries and provide rollback per channel. | Evidence of expiry, revoke/rotation and fail-safe handling. |

Record residual risks and decision owner. For any unacceptable risk, keep that feature or channel out of the release until remediation and retest.

## Operating procedures

- **Safeguarding.** Record approved triggers, safe response text, qualified destination, hours and fallback. Protect addresses, survivor identities and sensitive files. Give staff an explicit escalation and case ownership route.
- **Data rights and deletion.** Log the receipt in a restricted register. Authenticate safely, identify account and channel records, assess retention exceptions with the privacy lead, apply deletion or redaction, follow up with processors, and notify the requester of completion or retained classes. Record approved deadlines and closure evidence.
- **Incident response.** Publish the internal responder list. Contain the affected channel, preserve necessary evidence, assess affected data and people, notify LSF’s privacy and safeguarding leads, and make regulatory and user notifications within applicable requirements. Record timeline and remediation.
- **AI accountability.** Record source owner, jurisdiction, effective and review dates. Have a qualified reviewer approve legal sources, evaluate English and Kiswahili answers, and log errors and corrections. Verify no confidential case data enters general marketing or analytics and WhatsApp data-use restrictions are respected.

## Store, web and channel acceptance

| Release area | Required checks |
|---|---|
| Website | Public privacy, terms, deletion, support and accessibility routes load signed out. Verify page content, links, cookie/analytics choices and chat opt-in using the actual release domain. |
| Apple | Privacy URL and labels match the shipped build and third-party SDKs. Explicit permission before disclosing personal data to third-party AI. Check in-app deletion, reviewer access, microphone/photos/location explanations, privacy manifests where applicable and age rating. |
| Google Play | Accurate Data safety and applicable policy declarations. Public HTML privacy and deletion URLs, in-app deletion request path, reviewer access, permissions and age/target audience answers. |
| Meta | Business Verification if requested. Per-permission App Review, tested privacy/deletion, correct asset ownership and signed webhook. WhatsApp production number, terms eligibility and templates where needed. |
| Legal help | Review essential knowledge and directory coverage. Test the end-to-end beneficiary and provider flow on real devices and prove a qualified provider can accept. Check no-match, referral decline, complaint, sensitive-location and human fallback. |
| Operations | Named support owners, external test accounts, spend and abuse controls, redaction/cleanup checks, alerting and rollback. Measure successful contact and outcomes with approved aggregate reporting. |

[Apple App Review Guidelines](https://developer.apple.com/app-store/review/guidelines/)  
[Apple App Privacy details](https://developer.apple.com/app-store/app-privacy-details/)  
[Google Play user data policy](https://support.google.com/googleplay/android-developer/answer/10144311)  
[Google Play deletion declarations](https://support.google.com/googleplay/android-developer/answer/13327111?hl=en)

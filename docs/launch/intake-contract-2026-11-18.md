# Simplified help-intake contract — implementation checkpoint

18 November 2026. Implemented in local source; not remotely deployed or a claim of completed matching/privacy compliance.

## Versioning and compatibility

`legal_help_requests.intakeVersion` is an optional literal `2`. An absent value keeps legacy submission requirements, including desired help. Version 2 requires a meaningful description, incident region/district, chosen contact method, support language and urgency, but does not require a named legal category or desired remedy. It never fabricates those values to satisfy validation. Existing statuses, reference generation, owner checks, reviewed request version and duplicate-submission recovery are retained.

`intakeContext` is an optional version-2 snapshot. The shared pure implementation is `shared/confirmedHelpContext.ts`; its Convex shape is `convex/lib/helpContext.ts`. The schema addition is optional for old records. New web and native drafts use the context; existing saved drafts remain decodable and upgrade through the explicit review action. Native source and Expo web preview have been checked; real-device acceptance remains open.

## Confirmed facts

A context contains `schemaVersion`, integer `revision`, bounded unique `facts` and optional `reviewedRevision`. Each fact has an allowed field, bounded value, origin (`user`, `ai_suggestion`, `directory_hint`, `preference`) and confirmation state. Provenance is descriptive metadata, not identity, professional verification or permission.

Fields: original description, issue category (including honest unknown), desired help, incident region/district, search region/district, jurisdiction, safe contact method, language/other language, urgency and selected service ID. Search/office hints do not populate incident area until explicitly confirmed. AI/default/directory suggestions begin unconfirmed; suggestions cannot overwrite or clear an already confirmed fact. User corrections advance revision and invalidate review. Missing/duplicate/oversized/unknown-field contexts fail validation.

Only confirmed facts satisfy context-backed submission readiness. Before save/submit, the backend verifies that the root fields agree with the snapshot. An existing snapshot cannot be changed without an expected request version; changed facts cannot reuse an older/equal fact revision. A current review is required for context-backed submission. Review is separate from service and destination-sharing consent.

## Private contact destination

Version-2 phone/SMS/email choices require a syntactically usable `safeContactValue`, editable in place. In-app/no-outbound preferences do not require it. The destination is stored separately from AI fact context; it is not a model-context fact. A changed contact value invalidates web review and requires a newer context revision server-side when a context already exists. Syntax validation and user confirmation do not prove ownership or successful delivery. No outbound call, SMS or email is made by this change.

This adds a request-specific personal-data field. DPO/retention, provider disclosure and scoped case-transfer treatment must be included in the remaining privacy/coordinator work. Do not pass it into AI prompts or telemetry. The new `service-v2` web consent copy is an implementation proposal pending institutional policy review; no governance control is closed by adding a version string.

## Web behaviour

Three principal stages: story/urgency; incident area/safe contact; review/send. Legal category and desired help are optional additions with evidence, rather than initial blockers. The existing site-wide language switch is reused. Step changes focus the heading; the floating assistant is hidden on this form to avoid competing controls. Fields are disabled during sending, and any content/evidence change resets final consent.

Guest draft transfer remains explicit and owner-scoped with a fresh request identity. Restoring a draft never restores final consent. Context-aware saved drafts can resume at review when appropriate. A saved server version is carried across retries/attachment acknowledgement. If the observed server draft differs in version, the user must explicitly open/review that draft instead of silently overwriting another device's changes.

The native client currently submits through the existing service-consent request flow. The website now has flag-gated named-recipient choice, destination consent and offer/support actions in source, documented in `web-routing-and-exceptions-2026-11-18.md`. The backend coordinator remains disabled by default; hosted activation/acceptance and native recipient parity are unfinished. A selected public service is still a preference, not a sent referral or provider acceptance. Do not advertise a live automatic workflow from source/preview evidence or deploy the frontend alone against an incompatible backend.

## Native behaviour and encrypted drafts

Native intake now uses the same three principal stages, existing Onest/burgundy/teal theme, Ionicons and Civic assets. The voice component retains its explicit transcript preview and “use this text” step. Optional category/remedy/date/parties/evidence are behind an expandable review section. Existing server version, upload receipts and duplicate-submission protection remain; a competing server revision requires an explicit load rather than silent overwrite. Directory handoffs keep search-area hints separate from the incident area. A selected office does not confirm where the incident happened.

`mobile/src/intake/confirmedDraft.ts` adapts native roots to the common context. Meaningful corrections, contact destination/date/parties changes and new evidence selections invalidate review. Upload receipts and server-version acknowledgements do not falsely count as changed user answers. Guest transfer clears server/upload ownership bindings, generates a new request identity and removes prior review. Original typing whitespace is preserved in the editor; the context stores bounded normalised values.

`encryptedDraftStore.ts` uses the existing Expo SecureStore adapter for every manifest, journal and content chunk, with device-only Keychain accessibility. Values are split into at most 1,000 UTF-8 bytes per content entry to avoid platform single-value limits; no plaintext filesystem fallback or custom encryption is introduced. A staged generation is committed by changing the root after all chunks exist. A journal supports cleanup/recovery after interrupted writes/removals, and per-owner operations are serialised. Legacy single-entry drafts remain readable. Pure failure-injection tests do not constitute native Keychain/backup/uninstall or device-lock acceptance.

The new service-v2 consent wording is implemented on both clients but still awaits the user's institutional review. Backend provider-specific consent/dispatch now has synthetic handler evidence; client integration and hosted acceptance remain separate unfinished work. Existing notification delivery already suppresses case-related beneficiary push for in-app/no-outbound preferences; that behaviour was inspected rather than duplicated.

## Evidence

- 48 focused offline tests passed across confirmed-help-context, help-intake-contract, intake-submission, web-intake-draft, connected-matching, intake-draft-storage and mobile-cache-security suites.
- Browser walkthrough in Kiswahili/English reached review without a category, remedy or attachment; directory area stayed unconfirmed until selected; missing phone destination blocked review; editing optional details reset consent; rechecking consent re-enabled sending. No real request, upload or provider offer was submitted.
- Layout checked at 320px and 375px with no main-content horizontal overflow. Screenshot uses synthetic text: `evidence/web-ask-review-2026-11-18.jpg`.
- Type/build results and remaining work are recorded in the execution ledger. Production/native/Meta acceptance and independent assurance remain separate gates.
- An additional 50-test native/shared/draft/submission run passed, including seven native context cases and five encrypted-store fault/recovery cases. Native TypeScript passed. Browser walkthrough of Expo's web rendering at 375px reached all three stages in Kiswahili, retained corrected text and location, reset consent after correction and verified the accessible checked state; no request, upload, provider offer or voice recording was sent. Screenshot: `evidence/mobile-ask-consent-2026-11-18.jpg`. This is not an iOS/Android device test. The temporary Expo preview server was stopped.

## Next integration work

Native device/voice/storage acceptance, AI interpretation/clarification using this contract, result-first discovery, candidate eligibility, client destination-specific consent, integration of the new backend coordinator/offers/rematching, private contact scope, specialist exceptions and full release/data/privacy gates remain active work. The first complete vertical slice must connect intake to actual eligible provider acceptance in development before claiming end-to-end completion.

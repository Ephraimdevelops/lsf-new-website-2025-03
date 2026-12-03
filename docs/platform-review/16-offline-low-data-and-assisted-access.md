# Offline, Low-Data and Assisted Access

## What works offline

- Approved knowledge bundles and saved resources with version/expiry labels.
- Beneficiary intake drafts before submission.
- Paralegal notes/tasks/status intentions explicitly marked unsynced.
- Small attachment metadata queue; large media uploads resume only on suitable connection/user choice.

## Sync protocol

Each queued operation has UUID, actor, entity, base version, payload schema version, creation time, retry count and sensitivity class. Server mutations are idempotent. Non-conflicting field updates merge; status, assignment, referral, consent and safeguarding conflicts require server validation and an explicit user resolution screen. Never silently overwrite a newer case state.

SQLite data is minimized and encrypted where platform support permits; sensitive cached screens re-authenticate after timeout. Sign-out/account removal wipes private local data and queued operations after warning/confirmation. UI always shows Offline, Pending, Synced, Failed or Conflict.

## Data reduction

Text-first lists, cursor pagination, thumbnails, WebP/JPEG compression, deferred audio/video, downloadable content packs, network-aware retries and no background upload of large evidence without consent. Capture original evidence when needed but offer compressed working copies without destroying originals.

## Assisted channels

Paralegals can create a request on behalf of a beneficiary with recorded assisted-access role, beneficiary identity status and consent method. The model supports future WhatsApp adapter, SMS/USSD status/reference lookups, call-centre intake and printable/shareable summaries. These channels call the same services and do not create shadow databases.

## Shared-phone safety

Neutral app switcher/notification text where feasible, optional local app lock, configurable session timeout, hidden sensitive previews, quick exit, no issue type in recent-search UI, and user-controlled offline deletion.

## SMS and USSD pilot

Use SMS to tell people that an action is waiting. Use USSD to find a public service or request a callback from a matched provider without an app, mobile data or a Clerk account. LSF handles exceptions and monitors delivery and matching. Keep the private case conversation and documents in the existing Haki Yangu workspace.

| Stage | Beneficiary | Paralegal | LSF |
| --- | --- | --- | --- |
| 1. Outbound alerts | Opt in on a verified safe number. Receive a generic update or agreed appointment reminder. | Opt in on a verified work number. When an offer is awaiting action and in-app delivery is unavailable or unacknowledged, receive a neutral alert to open Haki Yangu. | Monitor queued, delivered, failed and unknown sends. Use assisted follow-up when approved. |
| 2. Feature-phone matching | Dial the pilot USSD code and choose language, issue and district. See a current public contact or ask an available helper to call, with explicit safe-contact permission. | Receive the offer directly in the existing workspace, with a neutral SMS alert if eligible. Accept before the caller's contact is released, then confirm the situation during the call. | Handle safety routes, no match after alternatives, expired offers, repeated delivery failures and explicit requests for LSF. |
| 3. Limited two-way service | Use a verified status session only after the callback pilot works. Provide a one-line status without legal details. | Evaluate a limited acknowledgement such as AVAILABLE after testing identity, replay and expiry protections. | Review stale alerts and exceptions. Case acceptance, sensitive information and referrals use authorised existing workflows. |

Example beneficiary alert: “Una taarifa mpya. Fungua programu au tumia njia ya msaada mliyokubaliana.” The final sender name and wording must be safe for the person, including on a shared SIM. A beneficiary's existing safe contact preference alone does not prove the number is verified or that notifications are safe.

### Integration with the existing project

- Reuse Convex notification records and approved assignment events for the first SMS templates. Use explicit SMS opt-in, verified destination, safe hours, language, deduplication, expiry and an environment-level spend limit. Recheck permission, assignment and expiry at send time. Treat a provider delivery receipt as transport evidence only.
- Keep Clerk phone verification and account sign-in distinct from callback access. Test local carrier delivery, wrong codes, resend limits and account recovery. Use stronger authentication for admin and paralegal case access. Never grant case access using a sender's number, a reply or a public reference alone.
- Attach USSD through a provider-specific adapter. Authenticate callbacks using the provider's documented controls, validate session data and enforce rate limits. Use session ID and action identity to deduplicate submissions. Store only the callback contact, language, district, permission and timestamps with a short retention policy. Return a success receipt only after the callback has been recorded. Avoid case narratives in both USSD and SMS.
- For someone using a basic phone, the assigned worker or LSF uses the agreed safe phone call for sensitive discussion and records the outcome in Haki Yangu. A basic-phone alert can carry a neutral instruction to request a callback. Both channels use one case record.
- Pilot on named networks and test only with synthetic cases and explicitly opted-in test recipients. Confirm total cost, sender registration, shortcode availability, user airtime charges or reverse billing, callback security, retention and incident handling before launch.

### Automatic routing from a basic phone

1. Ask the issue first so immediate safety can take a separate route. Offer work/pay, land/housing, family, goods/debts, safety and other/not sure. Then ask for the district where help is needed. For national rollout, ask region then a short district list with pagination. The subscriber's number and the short-code session do not establish location. Ask about the area of the issue during the callback if it differs from the desired service area.
2. The USSD adapter sends the selected issue, service area and language to Convex. Reuse the current public service projection for public details and the approved-provider checks for a callback candidate. Search the selected district first, then clearly labelled providers that cover that district or offer remote support. A directory number can be shown publicly only if current and approved. Dispatch requires an active provider account, approved scope, current capacity and an appropriate safe contact arrangement. Report matches by service area when coordinates are unavailable.
3. Show a service name and public number on the session screen. Later allow the caller to opt into receiving those public details by SMS if safe. For a callback, show the named recipient and any organisation, ask if the current phone is safe and record the limited permission. A backend receipt confirms the callback request was recorded. Only acceptance confirms that a helper took it on. Later status can use a verified session with a public reference and credential protection. Avoid displaying legal details on shared phones.
4. An automatic callback is a limited intake record, separate from a formal case. The current formal flow requires a user-reviewed description and destination-specific consent. A helper accepts before seeing the contact, calls and confirms the details, then opens or links the formal case through the existing consent workflow. If an offer expires or fails, offer an eligible alternative within the original permission or obtain a fresh confirmation for a different recipient. Route to LSF only if unresolved, unsafe, or requested.
5. Track monthly segments and spend, send and receipt failures, completed USSD sessions, issue/area coverage, match and acceptance rates, time to callback and exceptions. Keep numbers, private legal details and precise whereabouts out of analytics.

### Owning the SMS gateway

LSF can own the application gateway, approved templates, message queue, deduplication, consent records, spend limits, routing and delivery analytics. A carrier still carries messages to the handsets. Compare direct enterprise routes and a local aggregator for the same coverage and expected billable segments. Request sender approval terms, on-net and off-net pricing, minimum commitments, segment billing, reversals, inbound replies, delivery receipts, sender branding, USSD code and session costs, reverse billing, support and privacy terms. Ask about NGO bundles or sponsored credits. Compare total monthly cost including integration and maintenance. If both options charge by segment, break-even is the extra monthly fixed cost of the direct route divided by the difference between their effective per-segment rates, where the direct rate is lower.

Vodacom Tanzania and Airtel Tanzania advertise enterprise SMS APIs. A self-hosted modem with a SIM would still use a carrier plan, and would require explicit carrier approval for the intended use. For sign-in codes, keep Clerk generating and verifying the codes. Evaluate Clerk's custom delivery only after confirmation that the relevant template and market are supported and the direct gateway has proven reliable. Staff authentication stays separate from notification delivery.

- [Vodacom Tanzania Bulk SMS](https://bulksms.vodacom.co.tz/) and [Airtel Tanzania Bulk SMS](https://www.airtel.co.tz/tz/business/bulk-sms)
- [Africa’s Talking callback examples](https://africastalkingltd.gitbooks.io/mobile-communication-apis/content/node_js/programmer_level.html) and [USSD go-live setup](https://help.africastalking.com/en/articles/9915125-how-do-i-go-live-with-ussd)
- [Clerk SMS template delivery](https://clerk.com/docs/guides/customizing-clerk/email-sms-templates)

### Local preview

Run `node --experimental-strip-types scripts/haki-basic-phone-preview.mjs` from the project root. The script exercises the English and Kiswahili menus with sample districts and a sample provider scope using the shared routing rules. It can show a sample public contact or a callback intent. It never captures phone numbers, contacts a carrier, writes to Convex or opens a case.

### Primary sources

- [TCRA numbering FAQ](https://www.tcra.go.tz/faq/frequent-asked-questions-on-numbering) and [TCRA National Numbering Plan](https://www.tcra.go.tz/download/sw-1751634705-National_Numbering_and_Signaling_Point_Code_Plans_edition_of_2025.pdf)
- [Africa’s Talking country and product coverage](https://help.africastalking.com/en/articles/2727792-which-countries-are-africa-s-talking-products-in) and [Tanzania two-way SMS shortcode information](https://help.africastalking.com/en/articles/4161210-shortcode-tanzania-2-way-sms)
- [Personal Data Protection Act, Office of the Attorney General](https://oagmis.oag.go.tz/portal/acts/237)
- [Clerk phone code flow](https://clerk.com/docs/guides/development/custom-flows/authentication/email-sms-otp) and [NIST authenticator guidance](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/)

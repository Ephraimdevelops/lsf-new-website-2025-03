# Meta application and reviewer pack

## Business Verification materials

Use the LSF Business Portfolio. Compare the exact name, entity type, registered address, website and official contact in the portfolio with the applicable official records.

- Primary evidence from LSF. Registration or incorporation certificate, with any more recent legal name filing if applicable.
- Supplementary evidence if Meta requests it. The portal may accept an official registration or tax record, or recent documentary proof of address or business phone such as a bill, statement or licence. Check the accepted document types for the country and verification prompt before uploading.
- Official verification channel. Nominate the person authorised to receive a code at an LSF-controlled email, domain or business number if offered. The reviewer workflow determines the available channel.
- Admin access. Confirm the portfolio owns or controls the LSF Page, the Instagram professional account and any production WhatsApp Business Account. Confirm app ownership and named admin/developer roles. Use individual accounts and least privilege.
- No passwords, recovery codes or API keys in the evidence folder. No signed authority or business classification should be inferred from a public website.

[Meta Business Suite verification instructions](https://eventsmanager.facebook.com/business/learn/lessons/introduction-meta-business-suite)  
[Meta official examples of business verification evidence](https://developers.facebook.com/docs/threat-exchange/getting-access/)

## App Review submission copy

**Product description**

Haki Yangu helps people in Tanzania understand their rights and find legal-aid services provided by the Legal Services Facility and its partners. In Messenger and Instagram, a person starts a private conversation with LSF. Haki Yangu explains the automated service and asks for permission before sending eligible messages to its AI processor. It answers supported legal-information questions, helps people find verified services and provides a route to the LSF team when requested or when safety rules require it. Authorised staff can review and reply from the support inbox.

**Permission explanations**

| Candidate permission | Reviewer-visible use |
|---|---|
| `pages_messaging` | Receive and reply to private messages that users initiate with the configured LSF Facebook Page. In the demo, send a message, show the incoming message and demonstrate the relevant automated reply or staff response. |
| `pages_manage_metadata`, if required for the configured setup | Subscribe the authorised LSF Page to message webhooks and demonstrate one actual inbound message reaching the inbox. Confirm why the existing connection needs it in the dashboard. |
| `instagram_basic` and `instagram_manage_messages` with the current Facebook Login connection path | Identify the authorised Instagram professional account and receive/reply to its user-initiated DMs. Demonstrate account selection, inbound DM, consent and reply. |
| `instagram_business_basic` and `instagram_business_manage_messages` if the production integration uses Instagram Login | Use the equivalent profile and messaging scopes for the Instagram Login connection. Confirm which route is actually deployed before requesting permissions. |

Request the permissions and access level required for the actual use case visible in the app’s dashboard. Include any Page-selection or discovery permission only if the reviewer can reproduce its use. The current code has Facebook Login Instagram scope checks. The Instagram Login alternative uses a distinct scope family. Keep advertising, post publishing and unrelated data access out of this submission. Review approval and public reach are separate from a subscription or verification badge.

[Meta App Review](https://developers.facebook.com/docs/resp-plat-initiatives/app-review/introduction/)  
[Meta Graph message requirements](https://developers.facebook.com/docs/graph-api/reference/message)  
[Meta Instagram Login scope changes](https://developers.facebook.com/docs/instagram/platform/instagram-api/changelog/)

## Reviewer script and recordings

1. Open the exact test URL and sign in as the reviewer role when the workflow requires it. Supply time-limited test access via the reviewer submission field. Use synthetic conversations and cases with no real beneficiaries.
2. Show the configured Page or professional Instagram account and the complete connection flow if requesting a permission used by that flow.
3. Send an English test question as a test user. Show inbound receipt, the consent notice, user consent, AI reply and a verified-service example. Repeat in Kiswahili with English captions if needed.
4. Send HUMAN or MTU. Show the handoff in the authorised inbox and a staff reply arriving in the original channel. Show the user’s privacy and deletion route.
5. Confirm the reviewed permissions work for a permitted external account after approval. A successful app-role test alone is insufficient for public release.
6. Record a separate demonstration for every requested permission or set that the portal accepts together. Keep test credentials, expected outcomes, reproducible steps and the version that was recorded together.

[Meta screen-recording guidance](https://developers.facebook.com/docs/app-review/submission-guide/screen-recordings/)

## Meta basic settings and evidence register

| Item | Required release evidence |
|---|---|
| Display name and support contact | LSF-approved name, monitored work email, current website/domain and app icon |
| Privacy URL | Final HTTPS HTML privacy page opens without signing in, with platform-data use and deletion details |
| User data deletion | Publish a working instructions page, or implement and test Meta’s signed callback and status code flow if that route is chosen or required. Instructions must cover people who only used DMs. |
| Reviewer account and test assets | Working test credentials if required, completed test Page/Instagram authorization, and one synthetic account able to receive the demonstration reply |
| Recordings | One or more permission-complete English or captioned recordings, with no secrets or private case content |
| Production configuration | Server-only access tokens, verified webhooks, correct Page/account subscriptions, token expiry or rotation, and feature flags per channel |

[Meta data deletion instructions and callback rules](https://developers.facebook.com/documentation/development/create-an-app/app-dashboard/data-deletion-callback)

## WhatsApp

Use an LSF-controlled business number with documented ownership and recovery. Complete the applicable WhatsApp Business Account setup, display-name approval, and number registration or authorised coexistence process. Test approved templates and relevant permissions only for the real use case. Replies and proactive notices must follow the applicable customer-service window, opt-in and template rules. A test number is evidence for a test environment.

The proposed use is **LSF’s own legal-aid support channel**. AI is a tool for delivering LSF information and directory assistance within that workflow. Check this use against the current WhatsApp Business Solution Terms and seek written clarification if Meta considers the AI functionality primary. Confirm vendor contract and settings for WhatsApp data use before activation, including the restrictions on AI training or improvement. Keep general-purpose assistant functionality outside the WhatsApp workflow.

[WhatsApp Business Platform setup](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview/)  
[WhatsApp Business Solution Terms](https://www.whatsapp.com/legal/business-solution-terms/)  
[WhatsApp Business Messaging Policy](https://business.whatsapp.com/policy)

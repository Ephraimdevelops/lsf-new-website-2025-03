# Haki Yangu Chatbot — Live Meta Go-Live & Tanzania Launch Checklist

**Audit Date:** 3 December 2026  
**Verified in Meta for Developers:** `https://developers.facebook.com/`  
**App:** `Haki Yangu Chatbot` — App ID `1285455393175806` (Mode: `In development` / `Unpublished`)  
**Business Portfolio:** `lsftanzania` — Business ID `1083554938702231` (Role: `Administrator`, Verification: **Incomplete**)  
**Production Webhook Already Active:** `https://joyous-spaniel-5.convex.site/meta-messaging` (`v27.0`)  
**Instagram OAuth Return Already Active:** `https://joyous-spaniel-5.convex.site/meta-instagram-return`

---

## Phase 1 — Fix Basic App Settings (Unblocks "Currently ineligible for submission")

Complete these fields in **Meta App Dashboard → App Settings → Basic** for App `1285455393175806`:

| Field | Current Status | Action / Exact Value to Enter |
| :--- | :--- | :--- |
| **App Icon (1024 × 1024)** | Missing | Upload `mobile/assets/icon.png` (already verified `1024 × 1024` px). |
| **Privacy Policy URL** | Empty | `https://lsftz.org/privacy` *(deploy updated `src/pages/Privacy.tsx` first and verify 200 OK signed out).* |
| **Terms of Service URL** | Empty | `https://lsftz.org/terms` *(deploy updated `src/pages/Terms.tsx` first).* |
| **User Data Deletion Instructions URL** | Empty | `https://lsftz.org/account-deletion` *(currently 404 on live site — deploy updated `src/pages/AccountDeletion.tsx` first).* |
| **Category** | Empty | Select **Non-Profit / Legal & Civic** (or closest available Meta category: `Civic & Government` / `Business and Pages`). |
| **App Domains** | Empty | `lsftz.org`, `joyous-spaniel-5.convex.site` |
| **Contact Email** | `ephraba@gmail.com` | Change to an LSF-monitored official email (e.g., `info@lsftz.org` or `privacy@lsftz.org`) so Meta notices match the verified LSF domain. |
| **Facebook Login → Data Deletion / Deauthorize** | Empty | Enter `https://lsftz.org/account-deletion` for Data Deletion Instructions. |

---

## Phase 2 — Documents Required from LSF (Meta Business Verification + Tanzania Compliance)

Send this exact single-batch request to **LSF Leadership / Finance / Legal**:

### A. For Meta Business Verification (`lsftanzania`, ID `1083554938702231`)
1. **Certificate of Registration / Incorporation** of Legal Services Facility (NGO/Company registration certificate issued in Tanzania; include any name-change filing if applicable).
2. **Proof of Registered Address & Official Business Phone** (recent utility bill, bank statement, TIN/TRA certificate, or business licence showing the exact legal name, Dar es Salaam address, and official phone number).
3. **Official Verification Contact** — Name and `@lsftz.org` work email (or official landline/mobile number) of the authorised LSF staff member who will receive Meta's OTP verification code.
4. **Dedicated LSF WhatsApp Business Phone Number** — An LSF-owned Tanzanian phone number (not currently registered on a personal WhatsApp app, or cleared for WhatsApp Business Platform API) + display name approval (`Legal Services Facility` / `Haki Yangu - LSF`).
5. **Payment Method for Meta Billing Hub** — LSF corporate card or approved payment method (required by Meta only to send business-initiated template messages; user-initiated 24-hour customer service replies are free within Meta's service-conversation rules).

### B. For Tanzania Legal & Regulatory Launch Compliance (PDPA 2022)
1. **Personal Data Protection Commission (PDPC) Registration Certificate** — Confirm LSF's active Data Controller / Data Processor registration under the **Tanzania Personal Data Protection Act, 2022 (Cap. 44)** (or submit registration to PDPC before scaling public outreach).
2. **Designated Data Protection Officer (DPO)** — Confirm name, official email (`privacy@lsftz.org`), and phone line for data-subject requests.
3. **Cross-Border Transfer Record / PDPC Permit (where required)** — Document LSF's sub-processors outside Tanzania (**Convex**, **Clerk**, **OpenAI** with zero-retention API `store: false`, **Meta Platforms**, **Mapbox**) and obtain/record applicable PDPC cross-border transfer compliance under Section 31–32 of the PDPA 2022.
4. **Signed Sign-Off on Public Legal Pages & Safeguarding SOP** — Written leadership sign-off on:
   - Bilingual Privacy Notice (`/privacy`)
   - Terms of Service (`/terms`)
   - Account & Chatbot Data Deletion Instructions (`/account-deletion`)
   - GBV / Safe-House (`Nyumba Salama`) non-disclosure & safeguarding escalation roster.

---

## Phase 3 — Complete Remaining Meta Testing & App Review Steps

### 1. Finish 2 Incomplete API Test Calls (`/test/`)
- **Messenger:** Trigger `1` successful API test call for **`pages_manage_metadata`** (currently `0 of 1 required`).
- **WhatsApp:** Trigger `1` successful API test call for **`manage_app_solution`** (currently `0 of 1 required`, or remove if not needed for direct single-business ownership).

### 2. Align App Review Submission (`/app-review/submissions/`)
Currently queued under `New requests` (not yet submitted):
- `pages_messaging`
- `pages_manage_metadata`
- `pages_show_list`
- `instagram_basic`
- `instagram_manage_messages`

**Check before clicking Submit:**
- Confirm whether **WhatsApp** (`whatsapp_business_messaging`, `whatsapp_business_management`) needs to be added to the submission or is unlocked via Business Verification + Production Phone Number registration.
- Do **not** request unrelated scopes (`instagram_business_content_publish`, `instagram_business_manage_comments`, ads).
- If LSF staff reply >24 hours after a user message on Messenger/Instagram, add **`Human Agent`** permission with a short demo showing LSF Social Inbox (`/admin/social-inbox`).

### 3. Record Clean Reviewer Screencasts (1 per Channel, No Real Beneficiary Data)
- **Clip 1 — Messenger (`LSF` Page `402661483125540`):** User sends DM → receives bilingual AI consent notice → replies `YES` → gets verified legal info + public directory contact → replies `HUMAN` → LSF staff replies from `/admin/social-inbox` → user replies `STOP` to withdraw consent & clear saved messages.
- **Clip 2 — Instagram (`lsftanzania` `17841408385684463`):** Show Unified Login connection (`/meta-instagram-return`) + DM consent, AI reply, human handoff, and `FUTA`/`STOP` deletion.
- **Clip 3 — WhatsApp (Production Number):** Register LSF production phone number, add billing payment method, send & verify one live message end-to-end.

---

## Phase 4 — Go Live & Safe Public Scaling ("Going Viral" Safely)

Once Meta approves App Review and Business Verification:
1. Click **Publish** on `/go_live/` to switch App `1285455393175806` from `In development` → **Live**.
2. **Verify Production Guards Before Public Campaign:**
   - Confirm `SAADA_MONTHLY_BUDGET_USD` cap & AI Kill Switch (`OpsDashboard`) are tested.
   - Confirm `HAKI_ROUTINE_ROUTING_ENABLED` and `HAKI_INTAKE_CLARIFICATION_ENABLED` flags match approved launch scope.
   - Confirm `/admin/social-inbox` has assigned LSF staff shift coverage for `HUMAN`/`MTU` escalations and safeguarding alerts.
3. **Roll out channel-by-channel** (Website + App → Messenger & Instagram → WhatsApp) with a single bilingual campaign message + QR code linking to `https://lsftz.org/haki-yangu` and the official WhatsApp `wa.me` link.

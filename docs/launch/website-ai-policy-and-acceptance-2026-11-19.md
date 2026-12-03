# Website AI: development approval and acceptance

19 November 2026. **Product settings and first-chat notice approved for controlled development only. No activation or production promotion.** This covers temporary public website chat only. Signed-in cases, social inboxes, recordings and safeguarding records have separate policies.

## Approved development decision

| Choice | Approved controlled-development setting | Actual meaning |
| --- | --- | --- |
| Conversation lifetime | 60 minutes from session creation | Fixed expiry, not 60 minutes after the last message. Access is denied at expiry. Returning within that lifetime can use the same browser session context. |
| Guest allowance | $1 per calendar month within the existing $5 shared monthly limit | Does not raise the shared limit or allocate another $1 on top. Conservative application reservations enforce both ledgers. Provider invoices/credits and other backend costs are separate. |
| Clear | Immediately erase this session's live transcript, saved facts and session-scoped reference exposures/reports; revoke access | A minimal revoked session tombstone remains until expiry. Cost/security records are separate. Closing the widget/browser is not a deletion request. |
| Scheduled cleanup | Fifteen-minute scheduler with bounded batches/continuations | Expiry denies reads first; job delays/backlog may delay physical cleanup. Hosted schedule and actual removal must be measured. No guarantee of deletion from backups/vendor systems is made. |
| Consent | Explicit EN/Kiswahili AI-processing agreement before the first message | Declining leaves Find Help available. No private case access or automatic transfer to staff. The linked full privacy information must identify actual processors. |
| Abuse limits | 20 session starts/minute and 100/day; 20 new questions/minute and 100/day across guests; 20 turns/session; 2,000 input characters; bounded model output/time/retry | These are small aggregate pilot limits, not per-person guarantees. One actor can consume shared capacity. Public rollout also needs reviewed edge/bot protection and operational monitoring. |
| Identity and memory | Temporary capability scoped to this website session | No permanent person profile or WhatsApp/Messenger/app memory link. Recent context is bounded; never promise total recall. |

Approval: **approved**, 19 November 2026, by Ephraim Ngowi, the user and previously nominated LSF decision owner. After asking for clarification, the user received a plain-language explanation of the 60-minute memory limit, $1 within the existing $5 cap, bilingual AI/privacy notice and usage limits, then replied **“okay and continue”**. This is explicit product-setting approval for **controlled development only**. It does not establish formal institutional delegation/DPO qualifications, independent legal/privacy review, vendor/transfer/backups approval, hosted acceptance, deployment/activation permission or production promotion. Re-review before a public release or material policy change.

## Approved first-chat notice

English:

> I’m Haki Yangu AI, LSF’s automated assistant. I can help you understand your rights and find support.
>
> An AI service processes your messages to reply. Avoid unnecessary personal details.
>
> This temporary chat expires 60 minutes after it starts. You can clear its messages and saved context sooner. Closing the chat does not delete it.
>
> Answers provide general information. Your chat is not sent to an LSF staff member automatically.
>
> By choosing “I agree”, you allow AI processing for this temporary chat. You can choose “Not now” and use Find Help instead.

Kiswahili:

> Mimi ni Haki Yangu AI, msaidizi wa LSF wa kidijitali. Ninaweza kukusaidia kuelewa haki zako na kutafuta msaada.
>
> Huduma ya AI itachakata ujumbe wako ili nikujibu. Epuka taarifa binafsi zisizohitajika.
>
> Mazungumzo haya yanaisha dakika 60 baada ya kuanza. Unaweza kufuta ujumbe na kumbukumbu zake mapema zaidi. Kufunga sehemu ya mazungumzo hakuyafuti.
>
> Majibu ni taarifa za jumla. Mazungumzo yako hayatumwi moja kwa moja kwa mhudumu wa LSF.
>
> Ukichagua “Nakubali”, unaruhusu AI kuchakata ujumbe kwa mazungumzo haya ya muda. Unaweza kuchagua “Sitaki” na kutumia Tafuta Msaada.

The approved notice is implemented locally as consent version `haki-website-ai-v2`. Backend configuration now rejects a lifetime other than 60 minutes or a guest allowance over $1; the guest cap must also remain strictly below the shared limit. Old browser consent is not reused, old sessions cannot deliver cached answers under the new version, and clear/expiry cleanup remains available. The schema retains the old version for compatibility/cleanup instead of deleting records. Native Kiswahili/legal comprehension review is still required.

## Proposed fuller privacy disclosure

English: LSF provides this temporary website AI chat. Messages and recent conversation context are processed by OpenAI to generate replies, and session records are stored in the application's Convex backend. The chat does not give the AI access to your signed-in cases or link your conversation to other channels. Clear removes the live messages, saved facts and this session's information-correction records and revokes the session. Expiry prevents further use; scheduled cleanup removes expired live session records. A minimal revocation record can remain until expiry, and content-free cost/security records have separate retention rules. Clearing this chat does not promise immediate deletion from processor logs or backups. Use Find Help without AI if you prefer. LSF must provide a verified privacy contact, processor/transfer details, rights-request route and applicable retention/backup schedule before real confidential-data use.

Kiswahili: LSF inatoa huduma hii ya muda ya mazungumzo ya AI kwenye tovuti. OpenAI huchakata ujumbe na muktadha wa mazungumzo ili kuandaa majibu; kumbukumbu za mazungumzo huhifadhiwa kwenye mfumo wa Convex wa app. AI haipati taarifa za kesi zako ulizoingia kuziona, wala haiunganishi mazungumzo haya na chaneli nyingine. Ukichagua kufuta, ujumbe, taarifa zilizokumbukwa na taarifa za marekebisho za mazungumzo haya huondolewa kwenye mfumo hai, na ufikiaji wake huzuiwa. Muda ukiisha, huwezi kuendelea kuyatumia; kazi ya usafishaji huondoa kumbukumbu zilizoisha muda. Kumbukumbu ndogo ya kuzuia ufikiaji inaweza kubaki hadi muda huo uishe; taarifa za gharama na usalama zisizo na ujumbe zina utaratibu tofauti wa kuhifadhiwa. Kufuta hapa hakuahidi kufutwa mara moja kwenye kumbukumbu za watoa huduma au nakala za akiba. Unaweza kutumia Tafuta Msaada bila AI. LSF lazima ithibitishe mawasiliano ya faragha, maelezo ya uchakataji/uhamishaji wa data, namna ya kuomba haki zako za data na muda wa kuhifadhi nakala za akiba kabla ya taarifa za siri za watu halisi kutumika.

The existing general `/privacy` policy is dated January 2024 and lists a privacy mailbox whose current ownership was not verified here. A focused bilingual website-chat section was added locally, describing the implemented processor/session/clear/expiry boundaries and linking to the existing LSF contact page without asserting a new dedicated privacy contact. It does not replace or certify the general institutional policy. Verify the privacy contact, processor agreements, transfers, record-class retention and backups before real confidential-data use.

## Hosted acceptance gate

Read-only preflight found the configured development backend has an API key present and a $5 shared monthly budget. Key validity, available credit and model permissions were not tested. The chat-model override is unset. Guest enablement, retention and allowance are unset. The new website session/actions/metering functions are absent in the deployed function specification; the existing system-status endpoint does not advertise guest capability. Therefore this is a deployment dependency, not a demonstrated live key/budget failure.

Before enabling: review a compatible development-only backend/client rollout; confirm processor/notice configuration; inspect model/pricing compatibility; test conservative dual-ledger reservations with synthetic messages; verify unsupported evidence/private/human/clear behaviour; observe expiry and scheduled deletion including delayed jobs. Product-setting approval above does not close these checks. Preserve separate production authorization. Do not impersonate an admin, bypass missing functions or treat a direct provider API call as proof of the hosted app path.

## Acceptance evidence still required

- Local handler tests: actual website widget/coordinator/guest handlers, bounded public tools, context isolation, unsupported evidence, cost reservation and clear/expiry. Synthetic models establish application contracts only.
- Local browser checks: EN/Kiswahili at small and desktop widths; consent labels/descriptions, Tab/Shift-Tab containment, Enter sends, preserved composer focus while waiting, named live reply log and Escape cancellation. Mock replies do not prove conversational quality.
- Hosted bilingual scenarios: greeting/intro; ambiguous/informal/typo follow-up; remembered issue/location; explicit language switch; current legal evidence; wrong contact/exclusion/alternative; explicit human request; clear/expiry; duplicate/pending retry and budget exhaustion.
- Representative-user/device checks: natural Kiswahili/English comprehension, iOS VoiceOver/Android TalkBack and keyboard-only navigation on actual supported devices. Record device/browser, expected/actual behaviour and resolved issues. Headless Chrome is not device or complete accessibility certification.

Keep the two parent checklist items open until policy, hosted behaviour and real-user/device evidence exist. Partial local evidence should be checked separately.

## Completed engineering evidence

- [Hosted preflight](evidence/website-hosted-preflight-2026-11-19T08-11-57-810Z.json): matched development target; known deployed queries were found, confirming name mapping. All eight new guest/session/metering functions checked are absent. Existing key presence and $5 limit were observed without exporting key content. No backend writes/model calls. This supersedes the earlier 08:08:40 UTC preflight, which lacked the known-function sanity check.
- [Final browser acceptance](evidence/website-browser-acceptance-2026-11-19T08-17-29-500Z.json): four EN/Kiswahili scenarios at 320/375/1024 px, named/described consent, Tab/Shift-Tab containment, correct language on portalled consent/clear dialogs, Enter sending, composer focus retained while pending, named polite live conversation log, Escape cancels clear, and Escape declines initial consent without processing. No horizontal overflow or unnamed visible buttons observed. Synthetic hooks/replies, networking blocked, temporary profile removed. This supersedes the earlier 08:16:32 run before explicit dialog language assertions.
- Fixed a multi-turn language defect: the shared conversation builder previously always dropped the latest history question when resolving language. Website history contains completed previous turns, so a requested English switch could be discarded on the next short reply. It now removes the trailing question only when history actually includes the current turn. `scripts/website-multiturn-acceptance.test.mjs` exercises actual guest handlers through informal Kiswahili, a short location, explicit English switch, a subsequent short reply, and clear/new-session isolation with synthetic model output.
- Accessibility changes add explicit EN/Kiswahili language to the chat and portal dialogs and a named polite reply log. The pending input stays read-only instead of disabled so keyboard focus remains there. Existing pending/send locks still prevent duplicate work.
- 1,140 local contracts passed, excluding the seven scanner tests. Final focused suite after the dialog changes passed 44/44. Final web/Node type check, backend type check and website build/security passed. Build still reports large existing bundles; no claim is made of optimal loading performance or hosted CI acceptance. No production/homepage changes, deployment, model spend or policy approval.

Re-run read-only hosted inspection with `npm run haki:website-preflight`; it reports API-key presence only. Run `npm run build` before `npm run test:website-browser` to supply the website CSS. The browser runner needs local headless Chrome permission; its backend hooks are deliberately synthetic.

## Approved-setting implementation checkpoint

Following the explicit development-only approval, the actual chat now displays the approved EN/Kiswahili notice from `shared/websiteAiPolicy.ts`. The same policy supplies consent version v2, 60-minute lifetime enforcement and the $1 maximum; configuration may lower the guest allowance but cannot exceed it. `/privacy` has a focused bilingual chat-processing/clear/expiry section. No backend setting was changed.

Added regression evidence: old consent/capabilities require fresh agreement; old sessions cannot replay cached answers; cleanup still works while disabled; a 30/61/1440-minute lifetime or $1.01 guest allowance is rejected. The schema preserves old consent records for cleanup rather than making an unreviewed destructive migration.

Final verification: **1,143 local contracts passed**, seven scanner tests excluded; web/Node/backend types, website build/security and the 168-module local declaration check passed. [Approved-notice browser evidence](evidence/website-browser-acceptance-2026-11-19T09-00-30-521Z.json) passed all four synthetic EN/Kiswahili scenarios, including the longer disclosure in the scrollable modal. No real model quality, hosted deployment/activation, physical device or full screen-reader acceptance is inferred.

The [reviewable development rollout](website-development-rollout-2026-11-19.md) identifies the exact local source manifest and the wider backend scope before any remote change. Product-setting approval is recorded; code transmission, compatible development deployment and hosted acceptance remain separate.

## Subsequent controlled rollout

The user separately approved **“Approve controlled development rollout and tests”**. Development code was uploaded/deployed and guest chat temporarily enabled under the approved limits. Real model/directory/correction/replay/clear/boundary checks and a no-charge guest-budget rejection were verified, as were actual EN/Kiswahili local-widget replies/clear against the backend. The initial live harness failed while parsing an empty successful CLI result; the budget-only rerun resolved that test failure without repeating paid work.

Guest activation was switched off after controlled tests. Retention 60 and guest cap 1 remain configured. The underlying full privacy/vendor/backup decisions, actual expiry/cron purge, physical-device/representative-user acceptance and public release remain open. The earlier hosted-preflight paragraph is historical pre-deployment evidence, superseded by the [rollout/data checkpoint](knowledge-directory-resolution-2026-11-19.md). It does not describe the current deployed function state.

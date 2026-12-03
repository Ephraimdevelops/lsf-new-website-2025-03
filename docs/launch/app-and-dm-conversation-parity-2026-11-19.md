# App and DM conversation parity

19 November 2026. Implemented and deployed to `joyous-spaniel-5` development. Production, app stores, Meta settings and the shared $5 spending cap are unchanged. No model/provider migration or new key was introduced.

## Diagnosed causes

Local mobile and web configuration both point to the same development backend used for this review. App and social handlers both read `SAADA_CHAT_MODEL`; it was absent on this inspected deployment, so both use their code default, `gpt-4o`. This does not establish the environment baked into an installed/store app.

The main app and DM orchestration paths had drifted:

1. The app discarded model directory/preparation replies unless legal/personal/organisation evidence was present, replacing useful contact explanations with fixed Find Help/refusal wording. Directory evidence was insufficient to preserve its natural answer.
2. App directory reads exposed less useful information to the model, dropped offices with unknown/closed intake instead of describing contact-only records, and did not share the DM location-only retry/LSF office alternative behaviour.
3. The app's per-answer 12,000-token ceiling counted repeated system/history input. Actual QA completions showed about 13,000 tokens after two calls; a search or answer repair could hit the limit before its useful final answer. Usage audit totals must still count all billed input/output.
4. There was also an obsolete app-only global two-million-token quota that scanned every user's chat rows on every request, independent of the actual shared atomic dollar budget.
5. Generic words such as violence/abuse triggered a bilingual emergency template in the app, including general definitions. DM triage already distinguished informational questions from personal danger.
6. DM instructions contained contextual, concise, bilingual improvements absent from the app. Common Kiswahili brevity requests such as 'kwa kifupi' were not recognised by the shared preference detector.

## Changes

A versioned shared conversation contract now supplies the app and DM guidance: answer in-chat, use the stated context/location, tolerate informal language, ask one useful question, explain actual contacts, search relevant approved evidence and keep useful factual preparation possible when a legal claim cannot be verified. App-specific ownership/action policy remains mandatory; DMs remain public/read-only. Website public chat already uses the DM runtime and receives the shared contract without being enabled by this change.

App public-service/paralegal searches now invoke the same public-reader factory as DMs. Tool data includes actual names, phones, published contacts, location fit and contact-only warnings, with current reference IDs. App profile/service cards remain generated from server data rather than model markers. Live approval, suspension, privacy and publication rechecks remain enforced. No public contact becomes an assignable account.

The app model returns a structured reply and cited source IDs. Shared evidence checks allow a grounded directory explanation and practical preparation, while rejecting invented legal authority, unknown references, unsupported requirements/routes and forged cards/actions. App private read/action gates remain in place. Requested app detail can exceed a DM transport envelope; the existing per-call output cap is unchanged.

One bounded final-answer repair can re-read a prior contact or shorten an answer instead of switching to a generic template. It shares the existing total round/tool/time bounds; there are no unlimited retries. Repair/provider failure retains the safe verified-data fallback. Contact fallbacks use the actual returned names/phones and no longer mislabel published contacts as verified app profiles.

The agent now audits all input/output tokens but applies its generation allowance to generated completion tokens, with conservative total-token fallback if completion usage is absent. Its six-round, ten-tool and 80-second bounds and per-call 1,800-output-token limit remain. Every paid call still reserves against the atomic shared dollar allowance. The obsolete app-only global token scan/quota was removed; the $5 shared budget, authentication, per-user request limits, source access and private-action confirmation were not relaxed.

App emergency detection uses the same intent-aware triage as DMs. Genuine danger retains the existing fast safety response. Additional explicit imminent-danger/self-harm phrases were retained in the common triage. No new hotline or emergency-number claim was added.

## Verification

All **1,197 contracts passed**, including existing social runtime, private ownership/roles, source delivery and action-confirmation checks, plus new app/DM prompt parity, actual contact explanations, unsupported-claim rejection, repair bounds, input-versus-generated token accounting, Kiswahili brevity and contextual follow-up tests. Backend/web types, Convex security classification (484 public functions) and website build passed; the build retains its existing large-chunk advisory.

The first live synthetic test caught a still-bad long phone fallback despite remembering the name; that failure was reviewed rather than marked accepted. Completion metadata identified the prompt-token cutoff. The final four-turn test through the actual app endpoint passed: unpaid-wage preparation, a Kinondoni published-contact lookup, a seven-word answer containing exactly the first shown contact's phone number, then recall of the synthetic name. Current public contacts stayed contact-only; no assignment or referral was made. The QA chat was deleted and session revoked. No public contact names/numbers or chat text are retained in the repository evidence. [Evidence](evidence/app-and-dm-conversation-parity-2026-11-19.json).

This is a bounded acceptance example, not proof of universal quality or legal completeness. Live outbound social DMs and native-device UI were not re-tested here. Histories remain deliberately isolated by user, conversation and channel; this work does not link a WhatsApp identity to an app account. Approved legal-source coverage and real provider onboarding remain separate launch tasks.

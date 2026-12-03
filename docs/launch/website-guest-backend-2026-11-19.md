# Shared Haki Yangu guest backend

19 November 2026. Local implementation and synthetic verification only. The existing website widget has not switched callers; n8n retirement and hosted acceptance are still pending. No real model call, guest session, public data change or deployment occurred.

## Implemented

`websiteAi.start/ask/clear` provide a separate guest boundary. Start requires versioned processing consent and generates a random 256-bit capability; only its SHA-256 digest is stored. Ask only resolves an existing unexpired capability and never creates a session from an arbitrary client thread ID. There is no anonymous beneficiary account, claimed Clerk identity or cross-channel identity link.

Guest generation reuses `socialConversationMessages`, `runSocialConversation`, the approved prompt, public directory/LSF/legal tools and final source-evidence validation. The public tools have an explicit website-turn context rather than using evaluation-only memory/report behaviour. Private case records, profiles, documents, bookings, referrals and submissions are unavailable to guest tools. Common private-status requests receive the signed-in route without a model call. Explicit human requests receive an honest manual contact route, not a fabricated handover; an explicit stop-AI request clears and ends the session.

The session contains at most twenty turns, with the last ten completed turns supplied as context. Saved facts must copy allowed, brief words from the current user message. Forget removes prior narrative and facts while keeping scrubbed request tombstones so old retries cannot restore the narrative. Clear removes turns, facts and session-scoped correction records, and retains only a revoked capability tombstone until expiry. Expiry immediately denies access; a prepared cron purges expired guest records in small batches with continuation. Actual scheduled cleanup is not verified on a hosted deployment.

Stable request identities bind retries to the same payload. Pending/busy requests do not start another model attempt. Stalled turns become failed; late results cannot overwrite the current turn. A failed receipt is not silently retried as another paid call. Final and cached deliveries both recheck current legal/directory evidence. Unsupported legal output is withheld and replaced with factual help, without automatic human escalation. Correction reports must identify a reference actually shown in this guest session, exclude it there and await independent shared-listing review.

Model/embedding calls reserve against both the shared monthly ledger and a distinct aggregate guest allowance, atomically. The guest allowance must be positive and strictly below the shared allowance. Settlement validates turn ownership and is idempotent; uncertain failures retain estimated charges. Costs remain application estimates, not provider invoices. Starts and questions each have aggregate request limits; session limits and the maintenance switch apply server-side. This is not complete bot/denial-of-service protection or a hosted security assessment.

## Enablement and remaining migration

The route fails closed unless backend-only `WEBSITE_AI_ENABLED=true`, an explicit 30–1440 minute `WEBSITE_AI_RETENTION_MINUTES`, positive `WEBSITE_AI_MONTHLY_BUDGET_USD` below the enforcing `SAADA_MONTHLY_BUDGET_USD`, and working provider configuration exist. No retention duration or guest allowance is pre-approved in the environment example. Institutional retention/processing decisions, abuse controls and hosted acceptance must precede activation. Clear remains callable during shutdown or budget failure.

Next connect the branded widget with versioned AI-processing consent, private session-storage capability handling, stable retries, pending/recovery states, accessible clear/expiry controls, paragraph replies and validated optional citations. Do not place the capability in analytics, URLs, prompts or legacy thread IDs. On authoritative failed status, a new paid attempt needs a fresh explicit request identity; uncertain/pending retries retain the original identity. A response marked `ended` must remove the client capability and require consent to restart. Preserve the homepage.

Prove client/server parity, then retire the n8n caller/forwarding, obsolete environment entry and security exception with compatible cached-client behaviour. The existing n8n proxy remains active in source during this backend preparation. Real indexed knowledge/directory availability, EN/Kiswahili conversational quality, devices, actual scheduled cleanup, production policies and independent security review remain open. No launch or governance control is closed by this checkpoint.

## Evidence

All 1,121 local contract tests passed, explicitly excluding seven scanner tests. Twenty-one new checks exercise the real guest actions/session handlers, shared vocabulary path, mocked ordinary generation and spending settlement, isolated histories/correction reports, wrong capabilities, duplicate/stalled requests, clear/expiry, revoked delivery, missing/changed evidence, unsupported legal output, private/human/stop boundaries, guest allowance, unknown prices and metered streaming ownership. Model responses and keys are synthetic; no external request is made by these tests.

Web/Node, backend and mobile type checks passed. Web build/security passed with 480 public functions classified. Local declarations match 170 modules without network or deployment. No new native source or native export/device test is claimed for this guest-backend checkpoint.

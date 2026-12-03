# Optional intake clarification controls — 19 November 2026

Implemented locally on web and native. Backend/web/native feature flags remain false. No paid model evaluation, live data mutation, backend activation or production change.

## Person's journey

The first Ask stage has a collapsed, optional “Help me explain” control for a signed-in person. Guests keep the manual form. The control requires a short original description and a fresh explicit AI-processing permission before a call. It states that the original words stay unchanged and that AI is optional. The main form and its manual continuation remain usable while interpretation is pending.

A valid response shows a short, clearly labelled AI interpretation for the person to check. It asks at most one bounded server-selected question. A request for more event detail directs them to their original text; missing region/district directs them to the next existing location step. It does not insert a new mandatory screen or require the person to choose a legal taxonomy. No model-generated free-form legal question, legal answer, contact, location, provider or referral is applied.

An optional likely issue has a separate explicit “Yes, this concerns…” action. That action alone applies it. It preserves the AI-suggestion origin with user confirmation, invalidates old review and recipient permission through the existing web/native draft mechanisms, and retains the original narrative exactly. A previously confirmed non-unknown category cannot be overwritten. Normal review and named-recipient permission are still required before matching/submission.

Manual fallbacks, exhausted attempts and errors have short EN/Kiswahili copy. No provider diagnostic or raw exception is exposed. This is not proof that a model's interpretation is true, legal advice or a confirmed service. Actual Kiswahili/slang/typo/mixed-language quality remains an acceptance gate.

## Shared session and spending protections

Both clients use `shared/intakeClarificationSession.ts`. The session is scoped to one mounted account/inquiry. It never stores model responses in local/session storage, SecureStore or a server result cache. A small in-memory cache reuses unchanged semantic input; a contact-only revision rebinds the result to the current revision without another call. Changed narrative, confirmed issue/area/urgency or selected response language invalidates the relevant result/permission. Search hints and separate contact destinations are excluded from model input.

The session locks duplicate taps and bounds attempts to three. An opaque persisted client inquiry id also keys a backend user/inquiry limit of three attempts/day, so simply remounting/navigating/reloading does not reset backend admission. The broader per-user six/hour and thirty/day limits and monthly spending reservation/settlement remain. A caller could start another inquiry id, so the user/global limits remain necessary. Counts include admitted attempts, not only successful or billed responses.

Web unmount/account/inquiry changes dispose the session. Native focus cleanup does the same, then starts a new local session on refocus under the same backend inquiry quota. Late responses after edits, language changes or disposal cannot populate the new screen or update a different draft. Original story/manual progress remain under the existing draft controls. A Convex/model request already legitimately started can finish and be charged within its bound; ignoring its late response is not provider cancellation or data erasure.

Only the explicit button invokes the action; typing, opening the control, form rendering, matching and review do not automatically invoke AI. In-memory reuse and task limits do not replace the remaining shared chat/social tool, memory, correction and demand-driven retrieval work.

## Verification

- Permission-free aggregate regression: 923/923 passed. Seven listener-dependent private scanner tests remain explicitly excluded with earlier evidence separately dated.
- Six new real session/draft behaviour tests cover required permission/duplicate taps, changed inputs and late responses, cache reuse/contact-only revisions, bounded attempts/manual fallback, AI provenance/confirmed-fact protection/original-story preservation and invalid context without a crash. An additional actual backend test proves the durable three-attempt owner/inquiry limit and distinct-owner scope. These are included in the aggregate total.
- Earlier action tests still verify one structured bounded request after admission, explicit consent/auth, input projection, refusal/failure/manual fallback and no private text in audit metadata. Provider calls are test doubles; no actual OpenAI/Kiswahili quality or account access test occurred.
- Web/Node/native types and fresh web build/security passed (473 public functions classified). Existing large-bundle warnings remain. Offline Expo web export passed to `/tmp/haki-clarification-controls-mobile-web`; it is build evidence only, not device acceptance.
- No browser/keyboard/screen-reader or physical-device walkthrough of these new controls occurred. Session tests are not a substitute for hook/focus/layout/device acceptance.

## Remaining work and gates

Verify actual consent notices/processors, model access, language fidelity, informal/ambiguous/safety examples, refusal and spend/timeout behaviour before activation. Complete UI visual/focus/device acceptance, supported-client/backend compatibility and an explicitly scoped development activation before any launch promotion. Existing institution/legal/independent review gates remain open.

Next: results-first Find with compact results and inline area/topic editing; connect the shared clarification contract to appropriate AI/social adapters without bypassing their channel consent/auth/delivery scopes; consolidate tool/retrieval/model policy only after parity evidence. Directory/RAG/data and the rest of the 72-task plan remain active. No governance control is marked closed by this checkpoint.

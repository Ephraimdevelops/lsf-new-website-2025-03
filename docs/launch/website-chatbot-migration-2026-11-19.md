# Website chatbot migration — local review

19 November 2026. Local source implementation and verification complete for the caller migration. Hosted activation, policy approval, abuse validation and real-user acceptance remain open. No production push, backend upload, model spend or real conversation occurred.

## What changed

The branded widget and `/lsfchatbot` page now call `websiteAi.start/ask/clear`, using the shared Haki Yangu public conversation engine, directory/knowledge tools, temporary context, corrections, source checks and guest/shared spending reservations. No guest is given signed-in private case tools. Versioned processing consent replaces the earlier liability-only browser flag. Existing vendor thread IDs are ignored and never become guest capabilities.

The coordinator keeps the capability in memory/session storage only, without chat text in that storage. It does not place the capability in analytics, URLs or model prompts. Unknown/pending retries retain the same question and receipt; an authoritative failure permits a fresh explicit attempt. If the user changes the question during an uncertain result, the earlier receipt is recovered first, its answer is labelled, and the new question stays as a draft. Retrying does not duplicate user bubbles.

Clear is confirmed in an accessible alert dialog and remains available during an in-flight answer or service shutdown. It waits for pending session creation before deleting the session; uncertain deletion keeps the capability for retry. Epoch checks suppress late answers after clear or departure. An expired capability is kept only for explicit cleanup and cannot send another question. Stop/expiry/end states require fresh consent before a new chat. Closing/minimising alone does not promise deletion.

Replies retain paragraph breaks and show validated references in optional Sources details. Pending state is announced to assistive technology. The full page follows the app locale and viewport height; popup width/height and text fields are bounded. The initial shortcuts no longer advertise guest booking or private case actions. Unavailable/older backends show a manual Find Help route rather than falling back to another AI processor.

## n8n forwarding retired in source

Removed webhook fetch/URL/timeout handling, the obsolete limiter and body-reader helpers, the environment example and the public-proxy security exception. The old `chatbotProxy.sendMessage` name remains solely for cached clients: it returns a fixed bilingual refresh/Find Help notice with `retired:true`. It performs no fetch, model call, data operation, logging or message echo. Security classification now rejects external/data/diagnostic work inside a retired endpoint. Historical records and source documents were preserved. Actual remote environment cleanup remains part of the controlled release.

No homepage files were edited for this migration. The engineering explainer's guest/CI notes now distinguish prepared source from unverified hosted activation.

## Evidence

- All 1,135 local contract tests passed, explicitly excluding seven scanner tests. Coverage includes the actual widget callbacks through the coordinator and real guest handlers against an in-memory database, English/Kiswahili vocabulary/private/human/stop paths, consent/offline/older-backend gating, source/budget/session isolation, uncertain/pending/changed-question recovery, clear/start/unmount races and retired endpoint behaviour. Model/vendor results used by tests are synthetic.
- Web/Node, backend and mobile type checks passed. Website build/security passed (480 public functions); local declarations match 168 modules with no network/deployment.
- Eight synthetic Chrome renders passed at 320/375/1024 px, including the actual full-page component in EN/Kiswahili, consent, clear and unavailable states. No horizontal document/control overflow was observed; the visible alert dialogs contained keyboard focus. This is not full screen-reader/keyboard-cycle, native iOS/Android, real backend or usability acceptance.
- [Render metadata and source fingerprints](evidence/website-chat-render-2026-11-19.json). Example views: [Kiswahili full page at 375 px](evidence/website-chat-route-sw-375-2026-11-19.png), [English consent at 320 px](evidence/website-chat-consent-en-320-2026-11-19.png), [clear confirmation](evidence/website-chat-clear-en-375-2026-11-19.png).

## Remaining before activation

LSF must approve processing/retention wording, the explicit guest lifetime/allowance and operational/abuse controls. The intended hosted development target then needs a reviewed compatible backend/client rollout and real model/key, budget, cleanup and current directory/knowledge checks. Feature configuration remains disabled unless these backend settings are deliberately supplied. No assumption is made that the existing live backend already has this code or current approved data.

Complete bilingual multi-turn/typo/source-withdrawal/correction scenarios and real user/device acceptance. Preserve ordinary signed-in/social work and verify the cached-client refresh path during rollout. Production promotion, store release and channel cutover remain separately deferred. L59 and the first launch priority remain in progress until these dependencies are verified; the full launch goal is active.

# Confirm the outcome actually reviewed

19 November 2026. Local implementation; no deployment or real case change.

Previously `recordOutcome` returned the existing record for any later authorised save, even if the new summary, result or help category differed. It now only acknowledges the same author's exact normalised outcome as a retry. Conflicting content or another author receives an explicit conflict; the recorded outcome is unchanged. A legacy outcome with no stored disposition cannot be acknowledged once closure makes its intended disposition ambiguous.

New writes accept an optional expected case version. A mismatch fails before any outcome, case update or feedback notification is written. True retries are acknowledged before this stale-version check, including after closure, while current worker authorisation is still required. The outcome does not imply beneficiary agreement.

Web paralegal/provider and mobile confirmation freeze the reviewed payload and version. Later subscriptions do not change the result being confirmed. Interrupted retries keep that payload; confirmed conflicts preserve the draft and require another review. Synchronous duplicate taps are locked. Native departure invalidates the attempt so late results do not write to that screen. Supervisor web confirmation also includes the case version captured with the reviewed action.

An additive `getCase.outcomeVersionCheck` capability gates the new argument. Older backends receive existing arguments only. Legacy callers can still omit the version; these do not gain stale-case protection until migrated. Backend payload-conflict protection likewise requires the new backend release. This compatibility path is not evidence of hosted activation or complete concurrent-edit protection for an older deployment.

Evidence: five real-handler tests and nine web/native callback checks added. The complete local contract suite passed 1,077/1,077, explicitly excluding seven scanner tests. Web/Node/backend/mobile types, web build/security (478 public functions), offline Expo web export and local declaration check (164 modules) passed. No physical-device, live provider or hosted transaction acceptance occurred.

Case-linked supervisor assistance remains unfinished: the existing role-scoped support service handles generic professional requests and replies, but does not yet establish a structured case link or complete the intended active-work journey. Operational completion/reconsideration policy, data checks, independent review and release gates remain open. L36 stays in progress.

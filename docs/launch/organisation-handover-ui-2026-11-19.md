# Organisation handover UI checkpoint — 19 November 2026

Local implementation only. The routine-routing feature remains disabled. No coordinator authority was granted, live case transferred, appointment cancelled, backend activated or production change made.

## Beneficiary journey

Owned request status views on web and native now show a pending team suggestion. The card identifies the named helper and organisation, gives a short neutral reason, and lets the owner decline while keeping the current arrangement. The proposal itself shares no new case information with the proposed target.

Sending requires a fresh unchecked permission control. Its disclosure explicitly includes case history, messages, documents and recordings, the chosen safe contact channel, termination of the current helper's case access and the new helper's required acceptance. It does not promise an appointment or immediate service. Proposal/request/context/scope/availability changes key a new decision component, resetting permission. Expired or unavailable proposals cannot generate a confirmation command.

Both clients send the exact server proposal versions and reuse the same action identifier on an uncertain retry while the decision component remains mounted. Duplicate taps are locked. Refusal invokes only proposal dismissal; it does not withdraw the assistance request. Account/resource component keys and unmount guards prevent late acknowledgements updating a different decision screen. Server owner/consent/authority/target checks and transactional replacement remain authoritative.

## Coordinator journey

Web and native case views expose the team tool only for the current accepted organisational assignment and a current self-only coordinator context. The server checks the coordinator's authority again. It offers only currently eligible colleagues, a bounded neutral reason, cancellation of a pending suggestion and an explicit waiting-for-beneficiary state. It never invokes beneficiary confirmation for the coordinator.

Unavailable permissions/case status return a safe blocked state, rather than crashing the query-driven screen. A scheduled appointment returns a specific blocked state and a route to the existing appointment controls. The suggestion/confirmation mutations still independently refuse an unreconciled scheduled appointment. This does not silently cancel, transfer or recreate a booking.

The existing worker appointment-result mutation now keeps the case in scheduled status while another booking remains scheduled. After the final booking receives a real completed/cancelled/missed result, it returns to assistance-underway rather than continuing to claim a booking exists. The booking's actual result, actor, note, audit and beneficiary notification remain recorded. An appointment request is still only a request/event; it is not a confirmed booking. Broader rebooking, referral/appointment-transfer policy and complete acceptance remain open.

## Manager journey

Web provider-scope review includes a separate admin/supervisor-only coordinator control. It shows current/expired authority, requires the manager to verify the organisational appointment/removal and choose a future expiry when granting/renewing. It explains that the grant does not open all organisation cases. Staff reviewers cannot mount this management control; the new read endpoint and existing mutation independently enforce admin/supervisor access. The manager cannot grant authority to themselves, and current verified affiliation/intake permissions remain required.

The minimal grant read contains no beneficiary records or contact data. Decisions can supply the expected grant timestamp; web controls do so. Conflicting changes reject stale decisions, and updates use a monotonic timestamp. Older optional-token callers retain their existing authorised contract; this is not a claim of universal client concurrency protection. Native manager grant/review UI remains outstanding.

## Verification and limits

- Permission-free regression suite: 910/910 passed; seven listener-dependent private scanner tests remain explicitly excluded with their earlier evidence separately dated.
- Thirteen web/native callback/policy tests exercise actual decision callbacks with deferred I/O: required owner permission, refusal, duplicate taps, stable uncertain retries, exact versions, late-ack cleanup, provider proposal-only behaviour, blocked appointment choices and cancellation. These are not DOM/device layout tests.
- Three additional backend scenarios cover manager grant read/independent role denial/stale decisions, real appointment reconciliation unlocking team options, and multiple-booking status across completed/cancelled/missed outcomes. Existing transactional rollback, consent withdrawal, changed professional/organisation authority, scope/capacity and target acceptance tests still pass. All are included in the aggregate total.
- Web/Node and native types, fresh web build/security and offline Expo web export are tracked in local validation logs. Static RPC classification now covers 472 endpoints. Local declaration generation covers 153 modules, with runtime bindings unchanged and no network/deployment. Bundle warnings remain.
- No new model calls or paid external operations are used by these controls.

Hosted JWT/session/transaction acceptance, actual notification delivery/navigation, keyboard/screen-reader/responsive walkthrough, native focus/background behaviour and real device flows are still required. Do not equate callback tests or Expo web export with those gates. The manager grant panel needs its own visual/lifecycle acceptance and native counterpart. Institutional appointments, organisational agreements, professional/scope review and policy decisions are still required before enabling real routing.

The original 72-task/100-control goal stays active. Shared AI clarification, results-first Find, directory/RAG/data validation, exception operations, historical private-link migration and institutional/security/release acceptance remain. No governance item is closed by this source checkpoint.

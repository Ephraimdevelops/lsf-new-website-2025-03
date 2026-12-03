# Web recipient choice and scoped exceptions

18 November 2026. Source-level checkpoint. No production promotion, backend activation, messaging cutover or real referral occurred. Client/backend routing flags default off. Institutional policy approval and hosted/device acceptance are still required.

## Beneficiary web journey

The three principal stages remain explain → confirm → review. With the new client flag enabled, the review action saves the signed-in person's confirmed draft and requests suitable providers. The preceding screen explains that this saves the draft, not a provider referral. Guests can still review and save before signing in. Restored or failed-to-prepare drafts have an explicit retry control.

`ProviderChoice.tsx` renders compact, accessible radio cards, eligibility reasons in English/Kiswahili and optional clearly labelled public-office straight-line distance. Public office details remain useful when coordinates are absent; restricted classifications and safe houses are excluded from public meeting references. Choosing a recipient reveals the actual named sharing disclosure. Changing facts, recipient or files invalidates the relevant permission. The default web issue is now **unknown**, rather than silently classifying uncertainty as “other”; the shared root/context contract preserves that distinction.

`RequestHelp.tsx` retains service consent separately from recipient sharing. Normal submission uses the atomic named-recipient backend path after uploads have been acknowledged. Failed/uncertain routing retries preserve the original action identifier and expected version instead of resaving/resending a different action. An open/accepted offer is shown as progress, not another choice. A disabled backend does not silently fall back to staff dispatch. Leaving the screen stops subsequent upload/attachment/offer operations; already-dispatched I/O cannot be recalled.

No-match/specialist/human-request/bounded-attempt results provide a clearly labelled **Ask the LSF team for support** action. This is an explicit beneficiary decision, not routine prereview. The backend preserves the actual no-match/specialist reason alongside the action receipt.

`RoutingRequestPanel.tsx` shows waiting versus accepted, alternative selection with fresh permission, sharing revocation, full withdrawal and LSF replies. Legacy staff-managed cases remain distinct. Receipt links now lead to the real `/dashboard/user/requests/:id` route. Self-service request/case/document/saved-help routes require authentication and retain server owner/participant checks; staff/admin roles are no longer prevented from opening their own beneficiary records. Professional dashboard routing is unchanged.

The new web flow is not yet wired into the native recipient-choice/status screens. Native intake's existing three-stage source remains; native parity is the next integration task.

## LSF exception workflow

`helpRouting.submitForSupport` verifies owner, current request/context version and explicit support intent. It uses the shared service-submission primitive for a draft, then records a support exception. `help_exception_receipts` makes repeated or deduplicated actions replay-safe even after an operator answers the task. A changed action payload is rejected. Repeated requests do not create duplicate open tasks.

`helpExceptions.ts` separates ordinary support from safeguarding. Ordinary staff cannot query/claim the safeguarding queue. List queries return reference, reason, state, owner-of-work and dates, **without the person's story or private contact destination**. An authorised operator must explicitly claim the task before reading its private detail. Another colleague cannot take over or read that detail through the queue merely by having the same general role.

Assigned detail includes the original inquiry, area, language/urgency and the person's chosen safe contact method/destination, where applicable. The new web workspace (`/dashboard/help-exceptions`) has paginated compact cards, a private detail pane and a reply composer. The reply appears in the person's request; it does not claim an SMS/email/call was sent or that the legal matter was resolved. Version/assignment checks protect replies, and audit metadata excludes story text. Existing neutral notifications and safe-contact suppression are reused.

Withdrawing an ordinary request cancels its open ordinary exception and blocks further private opening/replies. Safeguarding signals are not silently erased or cleared by a generic withdrawal/timer; the withdrawn story is withheld by this detail endpoint and outbound replies are blocked. A legally approved specialist-hold, retention and resolution process remains necessary before enablement. Do not treat this partial guard as a completed safeguarding policy.

Ownership release/reassignment, overdue alerts, richer follow-up, additional evidence after submission and final operational rota remain unfinished. The new queue does not replace the existing social-DM human inbox yet. Provider scope-management/review UI and organisation coordinator routing also remain active work.

## Verification and limits

- A full 810-test regression run passed before the final web lifecycle/owner-route additions, including private scanner tests. A subsequent full rerun was not executed: automatic approval review hit its usage limit while evaluating the loopback-listener permission. This was a review-system failure, not an unsafe-action determination. No bypass was attempted.
- The permission-free suite, explicitly excluding `private-scanner.test.mjs`, then passed **811/811**. The seven scanner tests had passed in the earlier full run; they were not freshly repeated. Final related handler/web-lifecycle tests passed **27/27** after safe-contact and public-office refinements.
- The real web callback tests use deferred I/O to exercise unmount during preparation/upload, invalidation after corrections/files, stable uncertain-outcome retries, explicit support fallback and disabled matching. Handler tests verify claimed detail scope, ordinary/safeguarding separation, cancellation, receipts, unknown issue handling and owner access for professional/admin accounts. These are not hosted transaction/device tests.
- Web/Node, backend and native type checks passed at this checkpoint; production web build/security checks passed with **458 public endpoints classified**. Existing large-bundle warnings remain. The synthetic development preview route/text was absent from production JS output.
- Browser preview at 375px and 320px checked the actual reusable recipient-choice component in both languages, fresh permission after recipient change, disabled/enabled send states and separate waiting/accepted preview states. Narrow viewport/content widths agreed (318/318 at the 320px override). No real request/upload/referral/consent was sent. Screenshots: `evidence/web-routing-pending-preview-2026-11-18.jpg` and `evidence/web-routing-consent-preview-2026-11-18.jpg`. The temporary Vite preview was stopped.
- The preview is explicitly synthetic, development-only and excluded from production routing. It demonstrates rendering/interaction, not a live referral or tested staff queue connected to the new backend.

## Local code generation and external boundary

Automatic review rejected a remote Convex analysis/codegen request because it could transmit repository/schema content without specific destination approval. It was not retried through another transport. `scripts/generate-convex-api-local.mjs` instead uses the installed official **pure declaration template** and local module names to regenerate `api.d.ts`. It makes no network request, loads no environment credentials and leaves runtime bindings unchanged. It refuses component apps, which need component-aware generation. Local TypeScript validates the result against actual schema/handlers.

Hosted development activation/validation is still pending. Prepare the complete compatible change and reviewable deployment scope before requesting any required approval for that external step. Production push remains separately deferred.

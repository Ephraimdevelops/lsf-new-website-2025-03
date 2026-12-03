# Attachment and provider safety checkpoint

18 November 2026. Local development source and synthetic verification only. No backend activation, production promotion or real referral.

## Changes

- Provider capacity and availability require the provider's own declaration. Staff may prepare scope on their behalf, but cannot increase capacity or claim availability for them. Approved legacy profiles without that declaration remain ineligible until the provider confirms it.
- An independently reviewed scope can explicitly include Mainland and Zanzibar. Requests still need known regions, declared area coverage, language support and a consistent jurisdiction. “Both” does not mean every area or every legal issue.
- Explicit human intent is checked in both the original description and desired-help text before routine routing.
- Draft attachments can be removed through a server owner/status/version check. Replays do not increment the version again. Removed files are excluded from draft/request attachment lists, transcription reservation and newly created provider cases. A retry of an old upload cannot restore a removed attachment silently. The server also enforces the ten-active-file limit.
- Web and native review lists expose removal for uploaded files. Web removal invalidates recipient-sharing and service permission. Native removal invalidates service permission through the existing review contract. Leaving either screen prevents late local acknowledgement or subsequent dispatch. Pending or already-dispatched I/O is not claimed to be reversible.
- The shared bilingual recipient disclosure explicitly includes recordings that remain attached. Native transcription consent explains that recording is saved to the draft, that the transcript is reviewed before use, and that the recording can be removed before sending.

Removing a draft attachment withdraws that attachment from the request's sharing path. The stored copy and removal audit still exist. It is **not** storage erasure, account deletion, a retention schedule or resolution of a legal hold. Full rights/retention implementation remains open. Later evidence uploads and submitted-case document withdrawal need separate scoped workflows.

The native recipient-choice component and shared copy exist, but native intake/status wiring and provider management/review interfaces are still incomplete. Routing flags remain disabled. This checkpoint does not establish mobile referral parity.

## Evidence

- Routine routing handler suite: 24/24 passed. Includes cross-jurisdiction coverage, provider-owned capacity, desired-help human intent and exclusion of removed evidence from a new case.
- Web callback lifecycle suite: 9/9 passed. Includes current-version removal, renewed-permission gating and unmount during removal.
- Native callback lifecycle suite: 13/13 passed. Includes draft attachment removal and unmount during removal; existing save/upload/receipt/retry protections remain covered.
- Broader permission-free regression run: 819/819 passed. The seven listener-dependent private scanner tests were explicitly excluded from this run; their earlier successful run is documented in the preceding checkpoint.
- Web/Node, backend and native TypeScript checks passed. Static Convex security classification passed for 459 public functions. Whitespace check and fresh production web build passed; existing large-bundle warnings remain. No deployment followed.

These are source/handler tests, not hosted transaction, screen-reader, physical-device, voice-quality or institutional-policy acceptance. No new browser/device walkthrough was performed for attachment removal. The launch decision register records policy proposals separately from technical implementation.

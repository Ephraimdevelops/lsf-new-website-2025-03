# Native and owner-only file delivery checkpoint

18 November 2026. Local source and synthetic evidence only. Private delivery remains disabled by default. No backend activation, real file rotation/deletion/re-upload, production push or store publication occurred.

## Mobile file consumers

Native case-document detail, saved personal documents and case document lists now use the protected file descriptor. Case voice messages have on-demand protected loading and local playback with pause/error handling. Lists that already navigate to document/case detail reuse those consumers. Legacy URLs remain compatible while the backend feature is disabled; this is not a claim that old links have been revoked.

`usePrivateFile` obtains a Convex JWT in a request header, then uses the shared bounded download helper. Focus, account/resource changes and unmount abort outstanding work and dispose the current temporary lease. A late token, download, write or viewer-capability result cannot present on another screen/account. The lease retains its abort signal after loading, so cancellation is still enforced when preview begins later. Duplicate taps do not create duplicate downloads.

Native files use only `Paths.cache/haki-private-files-v1`, neutral names and a MIME-derived extension. Startup removes orphan files in that dedicated directory; it does not sweep picked uploads, drafts or the general cache. New writes and deferred previews check cancellation. A failed startup cleanup is retried on a later preparation attempt. Web Expo preview uses ephemeral object URLs instead of native filesystem APIs.

File preview uses the installed Expo 58 FileSystem API, not a new sharing dependency. Preview presentation/handoff is distinct from the viewer closing: files remain available until the screen/account lifecycle disposes them. An Android viewer may be another installed app; iOS uses Quick Look. Do not claim disposal can erase a copy already retained/exported by a viewer or recipient. Physical filesystem protection, background behaviour, crash cleanup, actual MIME viewers and file-handle release still require iOS/Android acceptance. [Expo FileSystem 58](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/).

## Owner-only categories and transcription

The authenticated endpoint now supports `personal_document` and `request_attachment` as well as case documents/voice. Personal and request files require ownership and a valid clean upload receipt; removed request attachments cannot be downloaded by guessing an old resource reference. The original request must also belong to the actor. Current case permissions remain necessary for case resources. No client-supplied actor or bare storage ID grants access.

Personal-document detail and owned request attachment responses now use the generic `privateFileDelivery` adapter. The web request page and native saved-document viewer understand the descriptor. No new URL is minted on those client paths when protected delivery is enabled.

Intake transcription reservation now returns a server-only storage ID, verified byte size/type and filename, rather than a reusable URL. The Node action reads bytes directly from backend storage, checks the size and validates audio before metered transcription. Owner/draft/scan/removal checks, explicit voice consent, locale hint, request caps and the existing 120-second monetary reservation remain. Personal-document AI analysis already read backend blobs; no new paid model call was added.

## Evidence

- Aggregate permission-free suite: **881/881 passed**, explicitly excluding seven listener-dependent private scanner tests whose earlier passing evidence remains separately dated.
- Native cache/lifecycle tests: 8/8, using real helper/hook callbacks with fake filesystem/deferred I/O. Coverage includes dedicated-folder scope, neutral names, cancellation during write/preview/token/download, account change and duplicate taps.
- Three transcription data-flow tests verify byte access, consent/auth refusal, language/metering preservation and size-change rejection without any real provider call. Owner-only file tests retain clean-scan/removal checks and wrong-user denial. These suites are included in the 881 total.
- Web/Node, backend and native type checks passed. Fresh web build/security passed (471 public RPC functions classified), with existing bundle warnings. Offline Expo web export passed to `/tmp/haki-private-mobile-web`; it is a build artifact, not a native runtime/device walkthrough.
- Whitespace checks passed. The source inventory now contains 36 direct URL-generation sites across 14 files, of which 10 are marked private/processing-boundary candidates for contextual review. A call-site count is not a security completion percentage. No real files or URLs were inspected.

## Remaining gates

Complete consent-evidence and private review/source/form-upload delivery and contextual public-asset classification. Prepare a reviewed, recoverable mapping/checksum/retention plan for historical private URLs before any real rotation/deletion. Verify actual HTTP identity propagation, CORS, new/old client compatibility, cold-cache and real-device preview/playback. Review temporary cache failure handling and offline retention under C10; D05 and C10 remain open.

Organisation handover/grant screens, appointment reconciliation, shared AI clarification, results-first Find, directory/RAG/data work, operational alerts/rota and institutional release decisions remain in the full goal. None is replaced by this checkpoint's passing build or test count.

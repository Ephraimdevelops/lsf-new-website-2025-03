# Private file delivery checkpoint

18 November 2026. Local development source, internal handler tests and web build only. `HAKI_PRIVATE_FILE_DELIVERY_ENABLED` defaults false. No backend activation, direct-link rotation, real file deletion/re-upload, production promotion or store publication occurred.

## Implemented source

`convex/privateFiles.ts` provides an HTTP POST download action backed by an internal authorization mutation. It requires a bearer JWT and current authenticated identity; the mutation validates a document/message resource ID, resolves storage server-side and uses the same current case-access check as private case data. A raw storage ID or client-supplied actor does not grant access. The internal mutation records bounded per-account attempts and an authorization audit event without filename, narrative, token, URL or body content. The event means access was authorised, not that the client finished downloading.

Only case documents and case voice messages are supported at this checkpoint. The endpoint returns bytes rather than redirecting to a direct storage URL. It checks metadata/blob size, bounds JSON request reading and file size, normalises content disposition, disables caching, applies nosniff/referrer/CSP headers and requires an explicit allowed-origin list for browser requests. Native requests without Origin still require valid bearer authentication. Cross-origin requests are not granted wildcard access. No model call is involved.

`caseFileDelivery` centralises compatibility for case document/message queries. With the feature enabled, these responses contain a typed download reference and null legacy URL. With it disabled, current supported clients retain the old URL response. Missing blobs expose neither a descriptor nor a URL. **This compatibility mode is not the completed privacy fix and must not be enabled for confidential launch without the remaining migration.**

The staff document queue now filters through actual case access before projecting private document/case fields, and returns only uploader ID/name rather than an entire contact-bearing user profile. Admin/supervisor privileges are unchanged and remain subject to the separate privileged-access review. The existing bounded queue still needs its broader pagination/operational review.

## Web consumers

`PrivateFileOpen` obtains a short-lived Convex JWT in a request header, fetches on explicit action and uses an ephemeral object URL for download. It aborts and revokes local URLs on account/resource changes or unmount. It never adds a credential to a link or sends credentials to a legacy file URL. Configured HTTP origins are HTTPS and do not allow userinfo, query parameters or arbitrary paths; custom deployment domains require an explicit HTTP site URL.

`PrivateVoicePlayer` loads on demand and keeps playback local to an ephemeral object URL; it does not prefetch an entire chat's audio. It has corresponding abort/account/unmount cleanup. Case document/voice consumers on beneficiary, provider and supervisor web screens, the beneficiary library and staff document review use the protected descriptor when provided. The beneficiary web case screen now renders received voice notes as playable notes rather than only their body placeholder.

No new browser, keyboard/screen-reader, Safari or physical-device download/playback walkthrough was performed. Automatic download policies and UI cleanup remain real-client acceptance items.

## Verification

- Permission-free aggregate suite: **869/869 passed**. Seven listener-dependent private scanner tests were explicitly excluded; their earlier passing run remains separately dated.
- Eight focused private-file tests use the real internal/HTTP handlers and shared client helper. They verify authorization before bytes, wrong-user and wrong-table denial, no reusable URL/redirect, denied CORS, malformed/oversized input, file bounds, disabled mode, minimal queue visibility, header-only credentials and masked diagnostics.
- A previous static contract required direct `getUrl(document.storageId)` calls. It now expects the central protected-delivery contract, backed by the new behavioural tests. Existing owner/participant assertions remain.
- Web/Node, backend and native type checks passed. Fresh web build/security passed (471 classified public RPC functions); the new HTTP route/internal mutation also have explicit handler tests. Existing bundle warnings remain. Local-only declarations cover 153 modules; whitespace checks passed.
- Tests are synthetic. Actual Clerk identity propagation through HTTP/internal mutation, deployed CORS, streaming/browser behaviour and private data access still require hosted acceptance. No cloud source upload or activation was attempted.

## Remaining before enablement

1. Complete native document/audio consumers, cleanup and supported-device acceptance. Older clients that know only URL fields must not silently lose needed file access during rollout.
2. Migrate other private categories: draft/request attachments, personal documents, consent evidence, private review/source uploads and server-only transcription/index processing. Intentionally public assets need a separate reviewed classification.
3. Prepare and obtain required approval for rotating already-issued private URLs. Inventory every reference and retention/hold, use checksums and recoverable mapping, and verify before any destructive old-blob deletion. Query guards and this endpoint cannot revoke historical direct links.
4. Configure/verify the actual HTTP endpoint, allowlisted browser origins, JWT template/issuer and feature/client compatibility in development, then run explicit release gates. Keep disabled until coverage and acceptance are complete.
5. Complete the independent access/security review, ongoing audit/retention rules and operational monitoring. D05 is still open.

The local AST source inventory was regenerated after centralisation. It contains no actual file, URL, credential or beneficiary record. The vendor's [file-security model](https://docs.convex.dev/file-storage/overview), [HTTP action documentation](https://docs.convex.dev/functions/http-actions) and [private-file serving guidance](https://docs.convex.dev/file-storage/serve-files) support the delivery design; they do not certify the deployed platform.

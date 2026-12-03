# Private temporary-cache recovery

19 November 2026. Source/build evidence only. No backend activation, real private-file migration, production operation or native release.

## Behaviour implemented

The native private-file cache now serializes materialisation, file deletion and dedicated-directory sweeps. Account authentication load, account switch and logout invalidate in-app leases immediately and queue a sweep of `haki-private-files-v1`. The existing startup sweep remains effective after process restart. No picked uploads, general cache, encrypted drafts or user-owned documents are swept.

Each materialisation/preview captures the current cache generation. An old or queued write cannot return a usable lease after invalidation. Sweeping waits for prior write settlement, preventing a late old write from recreating a file after the sweep. Existing lease previews check cancellation, disposal and generation before/after deferred viewer checks.

A failed file deletion marks the cache dirty and invalidates other active leases. New native files cannot be materialised until the dedicated-directory cleanup succeeds. Cleanup is retried on the next preparation/load. A failed sweep does not become a successful cache state. Disposed leases cannot preview even if bytes could not yet be removed. OS eviction of the cache directory is recoverable without deleting unrelated files.

Cache invalidation notifies the private-file hook to abort work, clear the focused URI and allow a fresh authorised load. Subscriptions are removed on unmount. A failing view listener cannot prevent the sweep or other listeners' invalidation. Expo web object URLs are also revoked on boundary reset. Audio source clearing relies on the existing player lifecycle; installed expo-audio recreates/releases its player when source changes, but actual audio behaviour still requires device acceptance.

The exact Expo 58 documentation was read before edits. Existing File/Directory APIs remain in use; no SDK dependency or binary configuration was changed. [Expo FileSystem reference](https://docs.expo.dev/versions/v58.0.0/sdk/filesystem/).

## Verification

- Permission-free aggregate: **1,023/1,023 passed**; seven scanner-listener tests remain explicitly excluded with earlier evidence separately dated.
- Ten new checks cover immediate lease invalidation, serialized old-write/reset races, deletion/sweep failures and successful recovery, other-lease invalidation, subscriber isolation, OS directory eviction, deferred preview denial, Expo web URL revocation, focused hook URI/signal reset and the actual root boundary's auth/account/logout dependencies.
- Existing tests retain neutral filenames, dedicated-directory-only cleanup, cancellation during write/preview, token/download disposal and duplicate-tap handling. Filesystem, hook and root-boundary checks use doubles, not a real device.
- Web/Node and mobile types passed. Web build/security passed (474 public functions classified), with existing bundle-size/Browserslist warnings. Offline Expo web export passed to `/tmp/haki-private-cache-recovery-mobile-web`; that is bundling evidence, not native viewer/filesystem assurance. Whitespace check passed. No backend runtime/schema code changed in this step.

## Limits and remaining gates

If filesystem deletion fails, bytes may remain in the app's dedicated cache until retry/startup succeeds. Blocking new leases and previews is not proof of physical secure erasure. Already exported/downloaded copies, screenshots, OS previews, external viewer caches and backups cannot be revoked by this cache generation. Device-level data protection, background/viewer timing, abrupt termination, storage pressure and real iOS/Android acceptance remain unverified.

The protected file-delivery feature remains disabled pending compatible hosted acceptance. Legacy direct URL delivery and previously issued URLs are unaffected; historical-link migration is still required. This change concerns the mobile/Expo web private-file cache, not every website cache or platform record-retention policy. Approved retention/erasure/holds, SDK/processor settings and institutional/independent security review remain open; no governance checkbox is closed.

Current homepage and existing user records are preserved. Production promotion/channel cutover/store publication stay deferred.

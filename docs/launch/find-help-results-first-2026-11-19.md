# Results-first Find Help — 19 November 2026

Implemented locally on web and native, preserving current homepage, public service/detail/compare routes and user records. No deployment or store publication.

## Journey

Find opens the public directory immediately. There is no required topic/region wizard, goal question or sign-in gate before browsing. Search and region/topic editing are visible; district, provider type and optional support-goal controls remain available as less frequent filters. Maps, distance settings and comparisons are optional. Native `/nearby-help` retains its existing route and now exports the same canonical screen as `/find-services` rather than maintaining a second filtering implementation.

Cards use compact normal-sized names, area, topic, listed intake status and one primary contacts/directions action. Record saving remains available on web; native saved-service/detail routes are preserved. Unknown intake is explicitly “contact to confirm,” not inferred as open. A public listing is clearly distinguished from an accepted app helper, confirmed referral or appointment. The one main continuation asks the person to explain their situation through Ask Help; it does not promise routine LSF staff prereview.

Opening native service detail no longer mutates the beneficiary draft or selects that office as a destination. Only an explicit Ask continuation carries search-region/district/topic hints. The existing Ask contract still separately confirms incident area and named-recipient sharing. Prior narrative is preserved; no browsing action submits a request or assigns a provider. A matching-search mutation returns public directory suggestions only and does not establish a private case assignment. The existing backend already avoids writing a matching decision for an ordinary public directory search.

Explicit native search can sort public suggestions. Its short ranked list is labelled as suggestions and has a separate “Show all matching listings” option; it is not passed off as the whole directory. Filters invalidate pending ranking responses and comparison selection; navigation ignores late ranking results. Existing comparison deep links remain usable when the optional comparison mode selects multiple public services.

## Public data and distance

Web filtering now includes declared service coverage regions, district/ward/location text and the existing deterministic EN/Kiswahili topic aliases. The broad topic labels are localised; free text is not treated as a confirmed legal diagnosis. The shared continuation helper forwards only search hints and supported topic codes, never a provider, consent or GPS coordinates.

The web paralegal section distinguishes directory contacts from independently accepted app assignments. It no longer presents live presence or legacy weekly availability as routing capacity or polls every thirty seconds for that display. Its query requests no person-location origin/radius; any displayed radius/ranking is computed solely against an eligible public meeting-office projection. A private/current-person distance cannot win that ranking. The underlying legacy paralegal endpoint and other consumers still need their separate location/privacy/data-model reconciliation; this frontend change does not certify those paths.

Optional location controls stay mounted when collapsed, so their expiry callback still clears the temporary origin and dependent rankings. Hidden native controls are removed from accessibility traversal. Coordinates are not added to Ask URLs or confirmed facts. Straight-line distance is not travel time; missing eligible office coordinates do not become guessed distances. Actual source accuracy and coverage remain data-review gates.

## Recovery and cost

Web directory subscriptions now have guest-only HTTP recovery for exactly two already-public list functions, following the documented Convex public Functions API. It sends no authentication, cookies or referrer, uses no-store/redirect refusal and supports cancellation. Private query paths and private paralegal mode refuse recovery. Empty success remains an empty directory; failed/invalid envelopes remain failures with a retry state and no backend diagnostics. Recovery and live results are keyed to the same arguments; disposed/stale work cannot replace the current result. [Convex public HTTP API](https://docs.convex.dev/http-api/).

Native retains its existing public-query recovery, request deadlines and error controls. The obsolete duplicate unfiltered service query and initial wizard presentation were removed from the canonical screen. No AI/model call is used for browsing, filters, public ranking, maps or comparisons. No new package or backend API/schema was added for these changes.

## Evidence and remaining acceptance

- Permission-free aggregate regression passed 934/934; seven listener-dependent private scanner tests remain explicitly excluded, with earlier evidence separately dated.
- Six new filter/continuation/recovery/office-proximity behaviour tests and five actual native callback tests cover immediate unfiltered results, deep-link filters, no draft mutation until explicit continuation, search-area provenance, late ranking response rejection and navigation cleanup. They are included in the aggregate count. Recovery tests use synthetic responses; no live directory or private user files were inspected.
- Existing static tests were updated to check the consolidated alias route and results-first structure rather than require the removed issue grid/location wizard. Their original deadline/private-recovery/filter propagation checks remain.
- Web/Node and native type checks and a fresh web build/security check passed (473 public RPC functions classified). Offline Expo web export passed to `/tmp/haki-find-results-mobile-web`. Bundle warnings remain. Those are build/callback evidence, not actual phone/browser layout or hosted acceptance.

Real 320/375px EN/Kiswahili, keyboard/screen-reader and iOS/Android walkthroughs, slow/offline/permission-denied scenarios, route/back-navigation/URL state behaviour and actual directory/source eligibility/coverage checks remain required. Listed contacts and accepting-intake signals require current records; none were imported, approved or verified through this source checkpoint. L13 stays in progress pending acceptance; no governance control is closed.

The full plan still requires shared AI/social tool/retrieval/model-policy consolidation, directory/RAG/data validation, native coordinator manager parity, exception operational follow-up, private historical-link migration and institutional/security/release decisions. Production promotion remains deferred.

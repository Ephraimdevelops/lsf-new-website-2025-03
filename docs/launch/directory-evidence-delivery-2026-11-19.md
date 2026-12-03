# Directory evidence at publication and send

19 November 2026. Development source only. No hosted activation, real messages, directory approvals/imports, production promotion or store release.

## Behaviour implemented

App publication and social automatic draft/send boundaries now use `answerEvidenceDelivery.ts`, extending the preceding legal gate to local public services, approved paralegal profiles, reviewed published research, institutional reports and recognised publisher references. The shared `referenceDeliveryState.ts` checks exact reference suspensions, same-chat reports and phone aliases. A reported or globally suspended number cannot be repeated merely through a differently named listing. The added `by_phone_suspended` index is additive and has not been activated remotely.

Local service eligibility is one shared `isCurrentPublicService` predicate in `directoryLifecycle.ts`, used by directory reads, public paralegal meeting-office selection and final delivery. It excludes synthetic fixtures, inactive/unverified/expired/restricted services and safe houses. A current public office with closed intake remains a contact-only listing; this does not imply it will accept a case. Public meeting-point changes now use the same predicate plus valid coordinates.

Paralegal delivery requires the existing approved/verified professional/onboarding readiness gate and excludes synthetic profiles. This is public contact eligibility, not the stronger routine assignment gate: an imported or published name does not become an assignable provider. Actual routine offers still require reviewed scope, authority/capacity and named-recipient sharing permission, followed by provider acceptance.

For local services, paralegal profiles and reviewed research, tool adapters create a SHA-256 revision of public recommendation fields only. It detects changed phone, name, location, service scope/intake and other relevant public details before publishing/sending. No private document IDs, review notes or user location enter this fingerprint. Projection defaults are normalised so the actual public query DTO and its stored record agree. It is a change detector, not encryption, verification evidence or an availability guarantee. The default runtime supports Web Crypto; the implementation uses standard deterministic digest, not Node-only crypto. [Convex runtime documentation](https://docs.convex.dev/functions/runtimes).

Revision metadata is generated for the selected results inside action tools, not for every row on the public directory page. This adds no paid model/embedding call or per-listing storage write. Phone/reference reports are bounded to 101 inspected reports; more than 100 reports or 200 related exclusion IDs withhold the affected evidence rather than forgetting old reports. Exact suspension/phone queries avoid a truncated global suspension scan at this boundary. Actual database latency/cost still needs deployment measurements.

A changed local record replaces stale prose, contacts, cards and citations with a short English/Kiswahili recheck/alternative notice, without human takeover. Independently prepared action review notices/cards remain available. The named-contact and LSF profile fast paths now return the publication transaction's actual content, preventing a saved replacement and a different returned answer.

### Context versus shown citations

Social `evidenceReferences`/`aiEvidenceReferences` preserve IDs, kind, phone and revision for all current tool context, including an uncited meeting office. Shown citations remain in `references`/`aiReferences`, so an unshown source is not falsely recorded as shown. Final delivery checks both. Older `aiLegalEvidenceIds` remain readable for queued-row compatibility; the new action writes the general context metadata instead. Already deployed clients/backends are unchanged until a compatible activation is explicitly performed.

The meeting-office source is tracked even if the last public office read becomes empty, so stale proximity/address context cannot silently survive the office's withdrawal. This does not estimate personal/live paralegal location or promise a booking/referral.

## Verification

- Permission-free aggregate **982/982 passed**; seven private-scanner listener tests explicitly excluded with earlier evidence separately dated.
- Nineteen new tests since the legal-delivery checkpoint cover current/private/safe-house/expired/synthetic offices, public material changes, paralegal readiness and changed area, research review/archive changes, exact global phone suspension, same-chat aliases/account isolation, institutional publication eligibility, ordinary replies without reads, final app card removal and delayed replacement in all three social channels. Actual public query DTO revisions are checked against stored records, with private reviewer/document fields excluded. Additional tests cover uncited meeting-office/context metadata and both direct app fast paths returning the guarded publication.
- Backend, web/Node and native types passed. The explicit `Promise<string>` chat action return type resolves a generated-API circular inference without casting away types. Web build/security passed (473 public functions classified); existing bundle-size/Browserslist warnings remain. Shared policy extraction passed the subsequent full suite and backend type check. Local declarations cover 161 modules, without network/deployment.
- Tests use synthetic handler data and offline provider doubles. No real legal/phone verification, paid model call, hosted migration, browser/native walkthrough or live Meta acceptance is inferred.

## Remaining gates

External website paralegals and static publisher/LSF references receive current local report/suspension checks, not a fresh network verification inside a database mutation. Published names retain their contact-only/unconfirmed label. Unknown/unversioned old jobs need cutover review; older references without revision cannot establish equality of all past public fields. Static publisher dates, current regional coverage and real contacts still require content verification/reconciliation and a migration manifest.

The last database check cannot be atomic with an external HTTP send. Already sent/displayed answers are not retroactively erased. Fingerprints do not establish legal relevance, jurisdiction, professional service quality, accessibility or truthful underlying contact data. New source-level protections do not constitute institutional compliance approval. Provider/matching journeys, directory/data review, operational exceptions and hosted/device/release acceptance remain open; production promotion stays deferred.

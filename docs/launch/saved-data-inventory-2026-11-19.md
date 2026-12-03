# Saved launch-data inventory

19 November 2026. Offline preparation only; no backend mutation, import, approval, source upload or production operation.

The generated [aggregate JSON](saved-data-inventory-2026-11-19.json) inventories existing saved exports. It records their individual capture dates, artifact SHA-256 checksums and evidence limits. It deliberately contains no contact names/numbers, raw documents, review notes, storage IDs, signed URLs or original research import text. It is not a selective production migration manifest.

## Observations and their dates

- The **16 November baseline** has 133 source rows: 11 approved, 108 pending, seven withdrawn and seven with an unknown legacy status. These are observed rows, not current approved-source counts. All 133 lack `sourceType` in that export; the saved data cannot reliably distinguish legal references from institutional reports. Seven rows lack publisher, source URL, jurisdiction, version label and review date. Approval/current review timing is summarised separately from indexing. No launch eligibility is inferred.
- The separate **16 November review packet** contains 107 guide review rows. It is a queue, not the whole guide corpus. A related indexed source is only a review lead, not validation of each guide's claims. Do not interpret the packet's approved count as the number of all approved guides.
- The research snapshot has 71 rows and no recorded snapshot capture time. A later publication outcome lists 48 published references missing from the older research export. Those observations require reconciliation against a fresh scoped export; neither overwrites the other or proves verified intake.
- The **16 November external directory quality snapshot** reports 1,443 published rows and 1,310 usable contact rows after its quality checks. These are historical data-quality counts, not unique active/onboarded/assignable paralegals. That statistics file contains no regional contact records, so it cannot fill app-region coverage.
- The old app public-query snapshot has one service row and zero paralegal rows. Its application-region grid records no observed contact in 30 of 31 configured regions. **This does not establish that those regions lack paralegals or support today.** Office locations, declared service reach, external published contacts and assignable provider scopes are separate populations. Current national coverage and assignable counts remain null/unverified.

Fixture screening excludes explicit synthetic flags/labels only. Zero detected fixtures is not proof that unlabeled test data is absent. Application region constants are not a freshly checked government gazette. No real phone, office, intake, professional identity or legal claim was independently verified by this inventory.

## Reproduce

```sh
npm run haki:data-audit -- --as-of 2026-11-19T12:00:00+03:00 --output docs/launch/saved-data-inventory-2026-11-19.json
```

The tool reads the five fixed snapshot files locally, bounds input sizes and validates required record-array shapes. Optional missing evidence remains unknown. It never reads environment credentials or calls a backend. `--input-dir` can point to another explicitly prepared set of the same snapshots. `--check` intentionally exits nonzero: offline observations alone cannot establish release readiness.

A separate read-only `npm run haki:directory-readiness` probe was attempted. It returned “Could not reach the configured Convex deployment”; no fresh public counts were obtained. This does not establish whether the cause is network, configuration or backend state, and is not evidence of zero services. No source/deployment upload or alternative route around the earlier remote-analysis restriction was attempted.

## Verification and next work

Eight focused tests cover dated/partial populations, distinct office/coverage/provider concepts, explicit fixture and unknown-area handling, approval/indexing/legacy types, later-vs-earlier snapshot conflicts, duplicate identifiers, raw-data suppression, malformed inputs and the actual local CLI/checksum/nonzero release-check behaviour. The permission-free aggregate passed **1,004/1,004**, with seven scanner-listener tests explicitly excluded. Final eight inventory tests passed after adding explicit fixture/catalogue scope labels. No app/backend runtime code changed in this inventory step; preceding type/build evidence remains separately dated.

Next obtain fresh authorised exports with deployment identity/capture time/completeness bounds, reconcile logical IDs and publication histories, verify claim-level legal and bilingual content, check service contacts/intake/coverage and export actual reviewed provider scopes/memberships separately. Then prepare the selected per-record/storage migration manifest and rehearse it. Independent institutional/legal, hosted/device and release gates remain open. Current homepage and existing user records are preserved; Production push remains deferred.

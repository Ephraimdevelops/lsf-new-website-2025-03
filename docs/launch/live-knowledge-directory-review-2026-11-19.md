# Knowledge and directory launch check

Observed 19 November 2026, 11:04:47–11:05:16 Tanzania time. Read-only queries against the matched configured **development** deployment; production and records unchanged. [Aggregate evidence](evidence/live-data-inventory-2026-11-19T08-04-47-307Z.json). This checkpoint completes inventory collection for the available projections, not data approval, legal verification or launch acceptance.

| Population | Fresh observation | Launch consequence |
| --- | --- | --- |
| Source documents | 143 total; 136 indexed ready; 11 approved, ready and with future review dates; 118 pending, 7 withdrawn, 7 unknown approval | Indexing is substantially ahead of review. Do not expose pending/withdrawn material as approved evidence. |
| Constitution candidates | One national and one Zanzibar candidate approved/ready/current in metadata; another Zanzibar candidate pending | Identify exact editions, amendments, jurisdiction and replacement history before independently signing off. Title matching is not content validation. |
| Know Your Rights | 114 guides: 11 approved/current, 97 pending, 1 rejected, 5 retired. Public query returned the same 11 | The public catalogue is much smaller than the research inventory. |
| Public guide coverage | 8 documents/public services, 2 consumer/money, 1 Zanzibar pathway; 10 Mainland and 1 Zanzibar | Prioritise review of everyday family, land, work and other intended topics; category labels alone do not establish their coverage. |
| PDF research inventory | 137 records, including 7 archived; 134 linked to indexed documents, 3 unlinked; 6 explicitly pending OCR review | Reconcile missing links and derivative review. These counts overlap source documents and must not be added to them. |
| Directory research | 71 records, none archived | Research rows are not automatically public offices or accepted service providers. |
| Public research references | 48 current results after complete exclusion traversal: 34 preparation references and 14 published contacts | Do not advertise all 48 as verified intake destinations. Seven public queries were needed; one query only returns eight. |
| App public service directory | 1 returned service in Dar es Salaam; limited/closed intake; no hours or coordinates | Verify real service identity, service scope, opening hours and intake before offering an actionable destination. Unlabelled fixtures were not independently ruled out. |
| App public paralegal profiles | 0 returned | Public profile query is not a count of all registered or independently assignable providers. Actual acceptance-ready provider coverage remains unverified. |
| Published LSF directory adapter | 1,443 rows; 29 invalid, 21 duplicate, 82 ambiguous excluded; 1,311 usable contacts | These are published contact references, not confirmed platform providers or promises of availability. |

The external contacts include all 31 regions in the application's routing catalogue. Another 51 usable rows have region labels that do not match that catalogue. All 1,311 lack a ward field. This cannot establish nearest-contact ordering, exact directions, coverage of every district, professional verification or capacity. The application region catalogue was not independently checked against a current official gazette during this audit.

The development `LSF_PUBLIC_PARALEGAL_DIRECTORY_ENABLED` flag is enabled. `WEBSITE_AI_ENABLED` is unset; hosted activation of the new guest backend is not established. Neither flag was changed. No actual AI reply, cross-channel parity or human/provider acceptance was exercised by this inventory.

## Crucial work in order

1. **Reconcile evidence classification.** The deployed metadata query does not return source type, institutional publication status or reporting period. Obtain a scoped authorised projection/export to distinguish current law from published LSF reports. Do not interpret omitted fields as absent database values. Independently check both constitutional editions and relevant amendments; retain historical documents with clear historical scope.
2. **Review the real backlog.** Triage 118 pending sources and 97 pending guides by subject/jurisdiction, provenance and current applicability. Resolve 17 source rows without a source URL, 7 without publisher/jurisdiction/version/review-date metadata, 7 unknown approval statuses, 3 unlinked PDFs and 6 pending OCR derivatives. Counts overlap. Never bulk-approve merely to improve totals or assume all pending material is suitable.
3. **Establish acceptance-ready help.** Verify actual paralegal/provider accounts, scoped professional approval, languages, service areas, capacity and consent/agreement requirements. Reconcile the external published contacts separately. Do not create accounts, share beneficiary cases or assign providers solely from the website directory.
4. **Make contact recommendations actionable.** Resolve 51 unrecognised region labels, invalid/ambiguous records, missing ward/location data, service hours and current intake through verified sources/contact owners. Preserve exclusions; do not invent coordinates or publish sensitive safe-house addresses. Verify the single returned service before treating it as real launch coverage.
5. **Run enabled-channel acceptance.** Exercise English/Kiswahili retrieval, typos, location clarification, wrong/unavailable contact, exclusion within the conversation, alternative search, review report and suspension. Verify real contacts/capacity and consent/provider acceptance with designated testers. Evidence must identify channel/device, expected/actual result and resolution.

## Repeatable evidence

Run `npm run haki:live-data-audit -- --metadata` from the repository with authorised network access. The observer requires matching development URL/deployment configuration; uses fixed read-only query names, structured CLI args, explicit no-push/codegen/typecheck-disable flags, bounded pagination and fresh timestamped exclusive-create output. It reads only two allowlisted nonsecret feature flags. CLI results are held in private temporary files to avoid truncated pipe output, then deleted immediately. Evidence exports aggregates only, never names, numbers, private IDs, source passages, credentials or case data. It calls no model and changes no approvals/settings.

Without `--metadata`, the public queries/publisher observation still run; private metadata and flags are not established. Output always states `releaseReady: false`. Failed/incomplete observations remain visible; do not treat a failed query as zero records.

The 08:01:58 and 08:03:25 UTC artifacts are diagnostic attempts retained for traceability: the first had truncated CLI JSON; the second exposed a guide-status field collision. The 08:04:47 artifact above supersedes them. Old dated snapshots remain unchanged.

Validation: 12 focused live/offline inventory contracts passed, script syntax check and scoped whitespace check passed. This adds audit tooling/documentation; it does not alter application runtime, deploy code, spend model tokens, approve legal claims or establish compliance.

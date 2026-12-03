# Essential knowledge review

19 November 2026. Development metadata maintenance and source research. This is not independent legal approval, a production update or a certification of legal currentness.

## Result

**102 of the 133 missing source classifications are corrected and read back successfully.** The source inventory now contains 102 explicit legal references, 10 LSF-information records and 31 records still without a type. All 102 corrected records remain pending. No text, PDF, approval, reviewer identity, publication state, review deadline or curation flag was changed, apart from the specifically documented title/publisher/edition corrections on the two priority records.

The existing QA administrator performed authenticated metadata maintenance through the normal admin API. That identity was not represented as a qualified independent legal reviewer. All server snapshot/role checks remained in place. No source approvals were granted.

| Remaining classification group | Count | Disposition |
| --- | ---: | --- |
| Already-approved legacy legal references | 11 | Publisher files match. The classification action still requires an eligible independent administrator; do not impersonate one. Existing retrieval policy remains unchanged. |
| Pending material requiring distinct treatment | 6 | One failed PDF fetch, one provider list, two FGM strategies, the VAWC plan and safe-house guidelines. Determine appropriate knowledge use and authority before classification. |
| Withdrawn judgments | 7 | Preserve exclusion pending a specific decision; do not silently restore them. Some may be relevant legal authorities, not beneficiary case files. |
| Legacy records with unknown approval/indexing | 7 | Reconcile historical LSF duplicates, the ambiguous report and safeguarding manual against originals. Do not expose them by assigning a type. |

Authorised publication/independent approval and actual retrieval testing remain separate from basic document taxonomy. The 11 previously approved sources remain the searchable legacy set; the 102 newly classified pending documents are not automatically released to AI.

The fresh inventory also shows **111 documents still labelled `other` for jurisdiction**, across the full corpus. This was preserved rather than silently assigned from a title or repository. Each relevant legal source needs a verified Mainland/Zanzibar/Union scope; the approval guard rejects legal references whose scope remains `other`. Genre classification does not resolve geography, commencement or operative legal effect.

## Constitutional editions — documents inspected

The stored files and their publisher downloads are byte-identical. Rendered pages were also inspected for edition statements.

| Document | Observed edition | Required legal-review decision |
| --- | --- | --- |
| Union Constitution, English | 2005 consolidated edition; the preface identifies amendments through the fourteenth amendment. | Reconcile subsequent constitutional changes and applicable binding authority. A website upload date does not turn this into a 2026 consolidation. |
| Zanzibar Constitution, Kiswahili | 2020 edition; cover states consolidation of amendments made from 1985 through 2016. The House of Representatives also lists this edition. | Verify later changes and the meaning of each provision relied upon. Do not infer absence of later amendments from the edition statement. |
| Zanzibar Constitution, English | **R.E. 2006**, visible on the page header. | Historical English counterpart, not an English translation of the 2020 edition. Title/edition/publisher metadata corrected; retained pending with the original review flags. |

Official sources: [Union download](https://oagmis.oag.go.tz/portal/constitutions/3/download), [Zanzibar government 2020 copy](https://zaeca.go.tz/static/media/Katiba-ya-Zanzibar-ya-1984-Toleo-la-2020.8562a79d9a4994a540fe.pdf), [House catalogue](https://www.zanzibarassembly.go.tz/en/workingdocuments), [government-hosted English historical copy](https://www.chragg.go.tz/uploads/documents/sw-1776415749-ZANZIBAR-CONSTITUTION.pdf).

## Currentness findings that matter before launch

| Topic | Evidence and action |
| --- | --- |
| Labour | The stored 16-page Act 4/2025 matches the OAG download. It amends Caps 366, 300 and 436. Corrected its title/genre and retained pending status and principal-law/commencement review flag. The Gazette PDF's assent date is 4 March 2025; the OAG catalogue's enactment field says 31 January. Publication is shown as 14 March. Do not conflate these dates or invent a resolved effective date. [OAG record](https://oagmis.oag.go.tz/portal/acts/326). |
| **New 2026 amendment gap** | Act 6/2026 was absent from the inventory checked. Downloaded the official 64-page Gazette PDF, hashed it and prepared a review manifest. It includes changes to the Criminal Procedure Act, Prisons Act and Interpretation of Laws Act, among others. Reconcile affected sources/guides before treating the corpus as current. The official catalogue reports commencement; independent scope/commencement review is still required. [OAG record](https://oagmis.oag.go.tz/portal/acts/341). |
| Child marriage | Both Gyumi judgments are currently withdrawn. Reconcile the Court of Appeal decision with the marriage statute before giving a definitive minimum-age answer. A blanket removal of all judgments can remove material legal authority. These public decisions are distinct from users' private case files; restoration needs its own review and decision. [Court of Appeal original](https://media.tanzlii.org/media/judgment/262749/source_file/attorney-general-vs-rebeca-z-gyumi-2019-tzca-348-23-october-2019.pdf). |
| Legal aid | A pending Legal Aid Act annual supplement is labelled A.S. 2025, while the approved legacy reference is R.E. 2023. Reconcile the editions and any changes before approving a replacement; do not overwrite the source/version history. |
| Criminal procedure | Pending A.S. 2025 material must also be checked against Act 6/2026, particularly Part VII. Arrest/bail questions cannot be certified solely from the older edition. |
| Estates and court procedure | The corpus includes 2025 probate/primary-court amendment instruments and older consolidated/original counterparts. Review principal-rule relationships, forms, fees, deadlines and jurisdiction as a set. |
| Zanzibar family/labour/children | Kadhi's Courts Act 2023, 2021 procedural rules and older material need relationship/repeal checks. Zanzibar employment and child-law pathways must not inherit Mainland CMA/forms or time limits by default. |
| Safe houses and national strategies | Keep the four national policy/guideline records in review. Policy aims, statutory rights, public-office enquiries and actual confidential placements are different claims. Do not infer emergency capacity, shelter availability or permission to reveal restricted locations. |

The new official amendment and its review manifest are in `review-materials/`. They are prepared for review, **not uploaded/indexed/approved**. A catalogue search is not an exhaustive negative search of every later amendment or judgment.

## LSF institutional knowledge

All 10 typed LSF-information sources remain pending. Six are marked published, two draft and two unresolved; none was silently approved.

- The live LSF public publication catalogue contains 11 records. The stored **2021 fact sheet exactly matches** its `FACT SHEET - LSF - 2021` download. This establishes a public-file match, not current statistics or claim-level verification.
- The old public 2023 report URL returned HTML rather than a PDF. The old 2022 report and strategic-plan download candidates failed in this observation. Search snippets were not treated as successful publication verification.
- The 2024 OCR record still needs original-page/table/figure verification. Extractable text alone does not resolve OCR accuracy.
- The 2025 annual financial report is labelled FINAL DRAFT; the Enabel narrative is a working copy. Keep both out of public AI pending authorised final versions.
- Capability/evaluation publication status and periods still need confirmation. Historical achievements must retain their reporting year; old staff, offices or operational capacity are not automatically current.

## Know Your Rights review

Fresh traversal found **114 guides: 11 approved, 97 pending, five retired and one rejected**. See the [complete bilingual guide review list](essential-guide-review-2026-11-19.md).

Content-quality inspection found 36 guides repeat their English summary as a step; 32 use the same generic official-office/adviser instruction. These are usefulness issues, not findings that the legal content is false. Replace generic instructions with source-supported, issue-specific actions during editing. Do not invent a deadline, fee, competent office or required form to make a guide appear more helpful.

Prioritise legal aid, arrest/bail, wages/dismissal, housing/land, child support/protection, family separation and Zanzibar equivalents. For each, a reviewer should record the exact source edition/provision, later amendment/case relationship, geographic scope, exceptions, actual next action and English/Kiswahili meaning before approval. Approval status alone does not establish a new claim-level review.

## Evidence and next review actions

- Complete post-change inventory: `evidence/live-data-inventory-2026-11-19T13-14-56-614Z.json`.
- Authenticated source/guide export: `evidence/essential-knowledge-review-export-2026-11-19T13-15-00-531Z.json`; full review packet is kept privately outside the repository.
- Eleven approved laws plus priority counterparts: `evidence/essential-source-identities-2026-11-19T13-04-45-228Z.json`. 33 copy checks, 30 parsed PDFs; one non-PDF and two failures explicitly retained.
- Pending-copy inspection: `evidence/pending-source-identities-2026-11-19T13-09-58-793Z.json`. 108 stored PDFs attempted, 107 parsed, one failed. Extraction is not complete OCR/legal verification.
- Two verified priority corrections: `evidence/essential-source-metadata-applied-2026-11-19T13-08-07-037Z.json`.
- One hundred classification-only corrections: `evidence/pending-source-classification-applied-2026-11-19T13-14-00-149Z.json`. All snapshots preflighted, then normal API mutations and post-write reads verified. Zero approvals, model calls or production changes.
- LSF publication match: `evidence/lsf-publication-identity-2026-11-19T13-13-51-342Z.json`.

**Next approval dependency:** an actual eligible administrator and qualified legal/bilingual reviewers must make the outstanding independent decisions. Use `/sara/train` for sources and the guide management review workspace for guides. Do not close priority #2 until the selected current sources are approved, indexed and retrieved for agreed bilingual questions. Provider activation, device/channel acceptance, institutional privacy/safeguarding and recoverable release remain separate open gates.

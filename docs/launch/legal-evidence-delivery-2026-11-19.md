# Legal evidence at publication and send

19 November 2026. Development source only. No hosted activation, real message send, production promotion or store publication.

## Implemented behaviour

`convex/lib/legalEvidenceDelivery.ts` performs a bounded, current database-snapshot check of legal references. It normalises document/guide IDs, checks approval/current review date, excludes institutional reports from legal authority, checks exact-reference global suspension and applies same-conversation reports including sources related to a disputed answer. Exact-reference suspension queries avoid the previous 1,000-entry global-list limit at this final boundary. Malformed IDs, unknown legal-reference namespaces, duplicate review records and excessive source/report inputs fail closed.

No legal references means no extra source/report reads for an ordinary reply. A social reply declared legal cannot omit all evidence. At most 100 distinct legal IDs are checked; more are withheld, not truncated into acceptance. A conversation with more than 100 reports cannot accidentally revive an older disputed source outside the existing correction window: legal output is withheld pending reconciliation. This guard does not add a global user-content cache or another paid model call.

### App and mobile chat

The `sara_chat.updateMessage` final publication transaction validates the references and retrieved legal documents before saving the completed message. If any evidence is no longer eligible, it replaces generated prose/citations with a short English/Kiswahili recheck notice. Independently prepared appointment/referral review notices and their server-created action cards remain available; the action is still unsent. It records no withheld source as newly shown and clears rejected retrieved sources from the saved response metadata. Operational metadata identifies the withheld source IDs, without copying source content or a model error body.

The main `sara_actions.ask` path returns the publication transaction's actual content, rather than returning the old generated answer alongside a different saved message. Activity counts clear rejected evidence and include approved guide references as well as document sources. Node runtime directives are checked before imports; the misplaced directive introduced during retrieval refactoring was corrected before hosted activation.

Current app generation collects model chunks internally before the completed publication mutation; no current `isDone:false` publication caller exists. If raw-token client streaming is later added, it needs an equivalent buffering/policy design rather than assuming this final check protects already displayed tokens.

### WhatsApp, Messenger and Instagram

`finishDraft` checks evidence before automatic approval. `claimSend` checks again immediately before claiming the automatic send. Both reuse the shared helper. If evidence changed while queued, `claimSend` atomically replaces the send payload and stored text, clears references/source URLs, and preserves the existing single-send status transition. This is an AI continuation, not a human escalation or takeover.

`aiLegalEvidenceIds` is additive, optional server metadata containing legal IDs from the current agent context. The returned social result separates those IDs from citations actually shown, so an uncited retrieved legal source is checked without falsely recording it as shown to the user. Existing queued rows still have their cited references checked; declared legal rows with no evidence are withheld. Unknown provenance in older unlabelled jobs still needs release/cutover review.

Explicit staff-approved responses retain the existing current-administrator approval gate; this automatic-AI guard does not pretend to review a staff member's legal advice. Human-mode/latest-message/reply-window and delivery-uncertainty rules remain enforced. A source rejection neither grants new processing consent nor releases a human/privacy hold.

## Evidence and limits

- Permission-free aggregate: **963/963 passed**, including seventeen new checks across delivery, adapter and social-context tests. Seven listener-dependent scanner tests remain explicitly excluded with earlier evidence separately dated.
- Actual handlers cover valid/withdrawn/retired/expired/malformed sources, exact expiry, large suspension/report windows, scope isolation, disputed-answer source relationships, withheld app publication/metadata, action-notice preservation, and delayed send replacement/no takeover/single-send behaviour in all three social channels. Adapter tests prove returned content follows publication rejection and that all retrieved legal context is tracked separately from shown citations. Node action runtime directives are also checked.
- Web/Node, backend and native type checks passed. Local generated declarations cover 158 modules, without network or deployment. Fresh web build/security passed (473 public functions classified; existing bundle-size/Browserslist warnings remain). Final backend types and all fifteen delivery-control tests passed after the last refinements, including action-card preservation.
- These checks use synthetic data/test doubles; no real Meta/API message, paid model request, browser/native acceptance or independent legal/security review occurred.

The snapshot check and an external Meta HTTP send cannot be one transaction. Withdrawal after `claimSend` commits but before an in-flight external send is an unavoidable remaining interval; do not claim atomic withdrawal across systems. Already delivered/displayed answers are not retroactively deleted. The gate proves source eligibility at a boundary, not passage relevance, completeness, jurisdictional correctness or accuracy of generated legal advice. Approved guide replacement retires the old guide; published-source/version immutability and actual migration data still need release-target verification.

Source/directory review, broader correction propagation, qualifying reviewers, bilingual/adversarial quality evaluation, institutional/privacy requirements and hosted/device/channel acceptance remain open. No governance checkbox is closed by this source checkpoint.

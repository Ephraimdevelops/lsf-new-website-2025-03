# Shared legal retrieval checkpoint

19 November 2026. Development source only; active launch goal. No backend activation, Meta cutover, production promotion or store release.

## Behaviour implemented

The app/mobile action and the social tools now use `convex/lib/legalKnowledge.ts` for legal passages. Each invocation has its own cache of semantic candidate IDs, not cached source text or approval decisions. Every lookup repeats current approval, future review-date and global-suspension checks. Direct internal `sara.getChunks` now applies the suspension gate too. Exclusions reported in the current conversation remain effective.

Lexical search runs first. Two relevant lexical passages avoid an embedding; sparse results allow a bounded semantic fallback. The shared fallback preserves the existing embedding model/index and score threshold; it does not establish legal certainty. Results are limited to four passages of 2,500 characters. At most three distinct semantic requests are permitted within the factory invocation, including failed requests. Clearing candidate reuse cannot reset that ceiling. No cross-user or persistent cache was introduced.

Explicit Mainland/Zanzibar searches filter applicability before deciding whether lexical evidence is sufficient. Unknown or mixed jurisdiction is not guessed. Existing employment filtering is retained. Bounded lexical searches are not an exhaustive legal-source search or proof that no applicable law exists.

`legalRetrievalIntent.ts` is shared by app/social preparation. Legal questions and concrete legal problems request evidence before generation. Ordinary account reads and directory enquiries avoid unconditional legal RAG. The model retains its validated tools for language/intent that these routing heuristics do not recognise. This selector is not a legal diagnosis or a complete language classifier.

Short explicit follow-ups retain the most recent legal issue and up to two intervening location answers within twelve recent turns. Only user text enters that retrieval context; assistant text may identify a location question but is never copied as authority. Unrelated topic changes stop this carry-over. Existing stored-memory/privacy/consent policies are not replaced by this bounded follow-up helper.

Repeated law/guide tool calls bypass stale exact-result caches, so current eligibility runs again. Other tool caches and channel envelopes remain separate. App retains approved-guide preparation, while social preserves its registration-guide/legal-passage selection. Both still have distinct prompts, role restrictions, delivery and consent adapters; this is partial consolidation, not a rewrite into one complete coordinator.

App activity metadata now calls actual retrieved source counts `approvedSourceCount`. The mobile governance view preserves historical search-match counts separately. Neither count is displayed as a probability of legal correctness.

## Verification

- Permission-free aggregate: **946/946 passed**. Seven listener-dependent private-scanner tests were explicitly excluded; earlier scanner evidence is separately dated.
- Twelve new shared-library/intent tests cover bounded retrieval, no embedding when lexical evidence suffices, candidate reuse with fresh withdrawal/exclusion checks, embedding-failure/attempt limits, explicit jurisdiction, direct-read suspension, non-legal routing, location-interrupted follow-ups and topic boundaries.
- Actual app action tests retain tenant clarification, reviewed-guide preparation and unpaid-wage follow-up assertions. The two earlier failures were missing empty-array responses in the action test double for the new lexical query, not a live service diagnosis. Fixtures now mirror the real query contract. Private status tests also assert no eager legal queries or embedding reservation.
- Web/Node, backend and mobile TypeScript passed. Local declaration generation covers 157 modules, using the installed pure template with no network/deployment. Fresh web build and repository security checks passed (473 public functions classified); existing bundle-size and Browserslist warnings remain. An additional final run of 20 actual app-action tests passed after adding the non-legal cost assertions.
- These are local synthetic/compile checks. No real paid provider call, hosted backend activation, bilingual qualified review, browser/device or live DM acceptance is inferred.

## Unfinished requirements

At this retrieval checkpoint, final publication/delayed-send validation was still missing. The subsequent [legal evidence delivery checkpoint](legal-evidence-delivery-2026-11-19.md) adds final app publication and social draft/send-claim database checks, with short replacement replies when evidence changes. External-send timing, previously delivered answers, passage relevance, approved-version immutability, broader corrections and release-target eligibility remain explicitly open. No governance release box is closed by either checkpoint.

Continue shared prompt/tool/role/memory/correction consolidation and supported global model/spending policy. The active website n8n proxy and existing spending scan remain until caller parity and authoritative enforcement justify retirement. Verify real source/directory contents and coverage separately. Current homepage and user records are preserved.

# Mobile help-flow refinement

19 November 2026. Implemented in mobile source; the compatible public-directory action is deployed to the existing development backend. No production, store, Meta or website-homepage publication/change.

**Later update:** Development matching is now enabled, with tested no-match LSF fallback and beneficiary profiles. See [the activation record](automatic-matching-and-beneficiary-profiles-2026-11-19.md); earlier disabled-state statements below describe the prior checkpoint.

## Ask for Help

The existing three-step flow remains Explain → Confirm → Review. With routine routing enabled, entering Review saves the reviewed draft and starts the existing provider-candidate search. The beneficiary chooses a suitable verified helper and confirms the named-recipient sharing notice. Final submission offers that helper the summary; acceptance separately opens the permitted request/case information. No arbitrary broadcasting or fabricated assignment was added.

The receipt now reads actual request routing status and explains:

- which named helper received an offer, and that acceptance is still pending;
- when the helper accepted and where to continue;
- when the helper became unavailable and needs to be changed;
- when the request is in the LSF support/exception queue;
- when status is loading or an offer expired, without pretending somebody accepted;
- when matching is unavailable. The legacy submission path explicitly names the LSF support inbox rather than implying automatic assignment.

**Operational limit:** routine matching remains disabled and the last verified inventory has zero offerable providers. This change cannot make a published contact into an app provider. Routine automatic offers need real registered/verified/scoped providers and deliberate rollout activation. No such accounts, capacity, agreements or referrals were fabricated.

## Description and voice

The microphone and voice status are inside the description-field container. Inline mode obtains transcription consent before recording, shows a recording indicator/time and Stop/Cancel controls, and automatically transcribes after stopping. The resulting words are inserted into the editable description. Continue is disabled while recording/processing. The beneficiary still reviews the request before submitting it.

Transcription is **after stopping**, using the existing bounded recorded-audio upload/scanning/transcription service. Word-by-word streaming recognition was not introduced or simulated. Cancellation before transcription does not upload/transcribe the recording. Existing non-inline voice consumers retain their explicit preview/use controls. Route/background and stale-consent protections remain tested. Uploaded recordings remain visible/removable under the existing draft attachment rules.

## Find Help

The first screen contains only help type, issue and search region, plus optional district/name behind an expansion. No service list is displayed before searching. Find Help is the primary action; Ask for Help is a small text-link alternative.

The saved search-region hint is restored when available and remains editable. It is not GPS, a verified current physical location or a newly confirmed incident location. The current user profile has no separate saved region field; no location was invented from a name/account. Directory-to-intake continuation still passes area as a search hint and preserves the private narrative. Backward-compatible route hints and optional map/distance/compare controls remain available.

After searching, selected-type results use compact name/location/contact cards. Paralegal results combine eligible app profiles with the fixed LSF published directory, clearly labelling contact-only records and unconfirmed availability/specialisms. Public contacts have no app assignment access. Issue-specific expertise is not inferred where publisher records do not supply it. Pagination, retry, stale-response rejection and unavailable-versus-empty handling preserve useful results without inventing contacts.

The new public action calls the fixed publisher endpoint with empty arguments: beneficiary search/location, credentials and messages are not forwarded to that publisher. It applies recorded-area filtering, global reference/phone suspensions and bounded pages of 30. It does not call an AI model or write a referral. Older backends without its capability flag retain registered-profile lookup and the public website link instead of calling an unsupported action.

## Homepage

The updated two-by-two order is Find Help / Haki Yangu AI, then Ask for Help / Know Your Rights. The rejected card photographs have been replaced with small local vector illustrations of a map, conversation, request and rights book. Cards retain the existing brand palette, a quiet shadow and no remote image downloads. The main scroll view retains bottom space for the floating navigation and safe-area inset.

## Follow-up: voice efficiency, search and AI chat

- Voice uses 16 kHz mono AAC at 32 kbps on native devices rather than 44.1 kHz stereo at 128 kbps. Browser capture requests 32 kbps and still converts to supported mono PCM WAV. Device encoders can vary; hardware acceptance remains required.
- Inline voice reports preparing, uploading/checking, and transcribing. Completed words remain editable. It still transcribes **after stopping**, without simulated live words. A retry reuses the saved owned attachment instead of repeating its upload/attachment step. Consent, secure scanning, authentication, rate limits and request ownership checks remain enforced.
- App intake and app AI-chat transcription use `gpt-transcribe`, with Kiswahili/English hints for mixed speech. Chatbot LLM, social-channel transcription and API provider remain unchanged. [Official model and duration price](https://developers.openai.com/api/docs/models/gpt-transcribe.md), [file-transcription and language-hint documentation](https://developers.openai.com/api/docs/guides/speech-to-text.md). Duration pricing is estimated at 75 microdollars/second; the full 120-second allowance plus a one-second margin is reserved before calling. Only a provider duration receipt can reduce that reservation; client file headers are not an invoice. The $5 shared limit is unchanged. Unknown/failing usage remains conservatively charged.
- Removed the requested avoid-identity helper line from the description area; actual recording and sharing consent remains.
- Review now explains the request destination before submission. Direct matching remains disabled until real eligible providers are onboarded. Current submissions therefore go to LSF's inbox; the app does not pretend a helper is searching or has accepted. Once enabled, the existing chosen-helper offer/acceptance flow applies. Submitted requests retain a tracking link.
- Find Help defaults to a paralegal, has a compact map illustration and 24 searchable issue choices. Stable detail IDs and six broad matching keys are preserved. New choices include custody, child protection, domestic/sexual violence, unpaid wages, dismissal, domestic workers, harassment, disability, documents, court help and public-service complaints. Broader categories are not evidence of a contact's specialism or availability.
- AI's empty state is a short heading and two small starters. Avatar/name appear once chatting begins. Memory/history are in the expanded composer tools after chatting begins; stored conversations and memory controls were not deleted. Language and document options are behind '+', with a compact microphone beside the input. Voice text is reviewed before sending. Quick exit remains available throughout. Changing conversation closes the voice controls and invalidates the old recorder component.

### Topic provenance and limits

The supplied 2025 Annual Narrative Report was inspected locally for themes, including land, marriage, civil disputes, maintenance, inheritance, violence and disability. It contains draft placeholders/inconsistencies; no new statistics were published or treated as approved facts. Published context was cross-checked against [LSF's 2023 summary](https://lsftz.org/download-report/Annual%20Summary%20Report%20-%202023.pdf), [2021 annual report](https://lsftz.org/download-report/LSF-Annual-ReportWeb-2%20%281%29.pdf) and [mid-term evaluation](https://lsftz.org/download-report/LSF_MIDTERM%20EVALUATION%20REPORT%20%281%29.pdf). Additional menu options are general legal-help entry points, not a claim that every topic has a verified provider or that this is a current frequency ranking.

### Latest verification

All **1,174 contracts and 7 scanner tests passed**, alongside native/web/backend types, web build/security and the final Expo web export. The build retains its existing large-chunk advisory. A development QA synthetic English recording of about 2.5 seconds was transcribed exactly: upload/security scan about 2.54 seconds, transcription about 2.97 seconds; the temporary audio was removed. One earlier empty local fixture was correctly rejected before paid transcription, and its upload/scan took about 32 seconds. These observations are not a latency SLA or Kiswahili accuracy/hardware benchmark. Final billing-only revision was checked with metering tests and redeployed after the successful live output test.

Phone microphone quality, keyboard spacing, scrolling, screen reader and complete real-provider acceptance remain pending. Chrome control returned `noWindowsAvailable`; no fresh screenshot-based visual approval is claimed. [Latest evidence](evidence/mobile-voice-and-layout-refinement-2026-11-19.json).


## Earlier verification (before this follow-up)

- All **1,171 contracts passed**. Native/web/backend types, web build/security (482 public functions) and Expo web export passed. Scanner-listener tests remain separately excluded and must not be represented as freshly run. [Verification record and source fingerprints](evidence/mobile-help-flow-refinement-2026-11-19.json).
- Added behaviour checks for inline recording consent/cancellation/direct insertion, accurate named/accepted/unavailable/exception receipts, explicit-search results, paralegal search avoiding the service-ranking mutation, and fixed-publisher pagination/suspension/privacy boundaries.
- Read-only real development Kinondoni search returned two published contacts, both contact-only with unconfirmed availability. Only aggregate counts were saved: [evidence](evidence/mobile-public-paralegal-search-2026-11-19.json).
- The actual Expo Find Help page was inspected in Chrome: type/issue/region controls, no initial service list and the search action were present. Chrome device-preview/control later became unreliable; a completed 375px screenshot/gesture walkthrough is **not claimed**. A browser change interruption was respected. Real iOS/Android microphone, audio quality, keyboard/scrolling, screen reader and complete matching/acceptance still require device acceptance.

Development preview: `http://localhost:8086/`, `/find-services` and `/intake` while the local Expo server runs. Native clients still require the normal development reload/build and later release process. Production is unchanged.

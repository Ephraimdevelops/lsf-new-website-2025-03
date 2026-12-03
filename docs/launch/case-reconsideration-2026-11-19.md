# Review support and its outcome after closure

19 November 2026. Local implementation only; no deployment or real case change.

Beneficiaries can voluntarily request LSF service review after resolved, closed-unresolved or closed states. Previously the backend rejected the latter two and clients hid the controls. Existing owner authentication, private review records, rate limits, one-open-request rule and retry receipts remain. This is voluntary review, not routine staff prereview.

Submitting review leaves case status/version, original outcome, assignment and sharing unchanged. It does not reopen work or make a new offer. Assigned helpers cannot submit on the person's behalf or read private review details through their case view. The existing operational review queue receives the request.

Web/mobile show LSF's final response when review is completed or declined. Interim notes are not presented as completed responses. Review editors explain that the final response is visible to the person and should include their next step without internal investigation details. Mobile pending statuses use shared English/Kiswahili labels; the service-concern option explicitly includes outcome concerns.

Related fix: a deleted or missing next-step author now marks guidance historical instead of preventing the beneficiary from reading their case.

Five new real-handler tests cover all terminal statuses, unchanged outcome/case, no new assignment/helper notification, confidentiality, retry, duplicate-open rejection, owner-only submission, authorised decision and outsider denial. A sixth routing test covers soft-deleted and missing next-step authors. All 1,046 local contract tests passed, explicitly excluding seven scanner tests. Web/Node/backend/mobile types, web build/security (475 public functions) and offline Expo web export passed. Local declarations match 162 modules without network or writes.

Remaining: hosted/device acceptance, operational ownership and response targets, approved complaint/reconsideration policy, statutory rights-request procedures and authorised renewed-assistance/reopening workflow. A service review is not a court appeal or proof the legal problem is solved. L38 and governance controls remain in progress.

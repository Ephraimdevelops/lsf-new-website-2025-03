# Exception follow-up checkpoint

19 November 2026. Development source only. No live assignment, notification, beneficiary reply, scheduled alert, deployment or production operation.

## Behaviour implemented

The currently assigned, authorised operator can mark an active exception for follow-up in 1, 4, 24 or 72 hours, or clear the marker. This is an internal work marker, not an LSF response SLA or a notification promise. `setFollowUp` checks current scope, assignment, active status, request availability and the exact `updatedAt` token, then records a minimal audit event. Unassigned managers must use the existing governed ownership flow rather than silently setting another operator's follow-up.

The scoped queue has an indexed Follow-up due filter for open/in-progress work. It excludes unscheduled and future markers and retains pagination and the metadata-only projection. Safeguarding remains separately role restricted. A checked-at timestamp and explicit Refresh action make the query's time boundary visible; there is no automatic clock-driven refresh or guaranteed unattended alarm. Refresh preserves an operator's unsent reply.

Web controls use the existing compact exception workspace and English/Kiswahili labels. They do not send a reply, open another operator's private details or claim a legal matter was resolved. Follow-up survives release and reassignment, because work may still be due for its next owner. Answering clears the marker without closing the underlying matter. Ordinary request withdrawal cancels/clears its marker with a monotonic version; specialist retention/withdrawal policy is preserved rather than silently cancelled.

The optional `followUpAt` field and `by_scope_status_follow_up` index are additive. New client query arguments and mutation require compatible backend activation first. The routine flow/workspace flags remain off; no hosted schema/function activation occurred.

## Verification

- Permission-free aggregate **1,013/1,013 passed**. Seven scanner-listener tests remain explicitly excluded; previous scanner evidence is separately dated.
- Nine new checks cover assigned-operator/scope access, stale-token rejection, supported intervals and clearing, withdrawn/closed task gates, due/future/unscheduled metadata projection, safeguarding segregation, ownership transfer/release, response/cancellation lifecycle, no beneficiary notification/reply, duplicate UI taps and disposal of late acknowledgements.
- Backend, web/Node and mobile types passed. Web build/security passed, with 474 public functions classified. The new static assigned-scope rule checks both scope and assignment guards; actual handler tests exercise authorisation. Existing large-bundle/Browserslist warnings remain. Local declarations cover 162 modules, without network/deployment.
- The handler harness now supports strict greater-than index bounds used by the due filter. It does not reproduce hosted index ordering, concurrency, subscription timing or paging implementation. Real hosted tests remain necessary.
- No browser/keyboard/screen-reader or real-device view acceptance occurred. Callback tests do not establish visual usability or monitored operations.

## Remaining operational requirements

Approve ownership/coverage, escalation/follow-up policy, service hours and specialist handling with LSF. Implement and verify appropriate overdue alerts, duty cover and escalation after those policy decisions; this marker is not an automatic notification service or staffing rota. Check real staff access/MFA/lifecycle, latest-client/backend compatibility and observed operator use. Include these procedures in pilot/release acceptance and incident exercises. No governance control is marked complete by this checkpoint.

Current homepage and existing user records are preserved. Production promotion/channel cutover/store publication remain separately deferred.

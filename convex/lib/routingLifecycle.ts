import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { approvedRoutingProvider, routineRequestHold } from "./routineRouting";
import { writeAudit } from "./hakiYangu";
import { createNotification } from "./notifications";
import { normalizeOptionalText } from "./security";
import {
  assertHelpContextMatchesSubmission,
  parseHelpContext,
} from "../../shared/confirmedHelpContext";

export async function endRoutineOffer(
  ctx: MutationCtx,
  consent: Doc<"help_routing_consents">,
  status: "declined" | "expired" | "revoked",
  actorId: Id<"users">,
  reason?: string,
) {
  if (!["offered", "accepted"].includes(consent.status))
    return { status: consent.status };
  if (consent.status === "accepted" && status !== "revoked")
    throw new ConvexError(
      "An accepted assignment cannot expire or be declined.",
    );
  const now = Date.now();
  const assignment = consent.assignmentId
    ? await ctx.db.get(consent.assignmentId)
    : null;
  await ctx.db.patch(consent._id, {
    status,
    respondedAt: now,
    ...(status === "revoked" ? { revokedAt: now } : {}),
  });
  if (assignment) {
    await ctx.db.patch(assignment._id, {
      status: status === "revoked" ? "ended" : status,
      reason: normalizeOptionalText(reason, "Response reason", 500),
      respondedAt: now,
      endedAt: now,
    });
    if (status === "revoked") {
      const participant = await ctx.db
        .query("case_participants")
        .withIndex("by_case_user", (q) =>
          q.eq("caseId", assignment.caseId).eq("userId", assignment.assigneeId),
        )
        .unique();
      if (participant)
        await ctx.db.patch(participant._id, {
          status: "inactive",
          removedAt: now,
        });
      const record = await ctx.db.get(assignment.caseId);
      if (
        record &&
        !["resolved", "closed_unresolved", "closed"].includes(record.status)
      )
        await ctx.db.patch(record._id, {
          status: "assignment_pending",
          nextStep:undefined,
          version: record.version + 1,
          updatedAt: now,
        });
    }
    await ctx.db.insert("case_events", {
      caseId: assignment.caseId,
      actorId,
      type: `assignment_${status}`,
      audience: "all",
      occurredAt: now,
    });
    for (const userId of [consent.ownerId, consent.providerId])
      await createNotification(ctx, {
        userId,
        type: `assignment.${status}`,
        titleKey: "notifications.update.title",
        bodyKey:
          status === "expired"
            ? "notifications.assignmentExpired.body"
            : "notifications.update.body",
        resourceType: "case",
        resourceId: assignment.caseId,
      });
  }
  await writeAudit(
    ctx,
    actorId,
    `routine_routing.${status}`,
    "help_routing_consent",
    consent._id,
    { requestId: consent.requestId, assignmentId: consent.assignmentId },
  );
  return { status };
}

export async function respondToRoutineOffer(
  ctx: MutationCtx,
  args: {
    assignment: Doc<"case_assignments">;
    user: Doc<"users">;
    response: "accepted" | "declined";
    reason?: string;
  },
) {
  const { assignment, user } = args;
  const consent = assignment.routingConsentId
    ? await ctx.db.get(assignment.routingConsentId)
    : null;
  if (
    !consent ||
    consent.assignmentId !== assignment._id ||
    consent.providerId !== user._id ||
    assignment.assigneeId !== user._id
  )
    throw new ConvexError("Provider offer access denied.");
  if (consent.status === args.response && assignment.status === args.response)
    return { status: consent.status };
  if (consent.status !== "offered" || assignment.status !== "offered")
    throw new ConvexError("This offer is no longer open.");
  if (
    consent.expiresAt <= Date.now() ||
    (assignment.expiresAt ?? 0) <= Date.now()
  )
    return await endRoutineOffer(ctx, consent, "expired", user._id);
  if (args.response === "declined")
    return await endRoutineOffer(
      ctx,
      consent,
      "declined",
      user._id,
      args.reason,
    );
  const request = await ctx.db.get(consent.requestId),
    profile = await ctx.db.get(consent.providerProfileId),
    record = await ctx.db.get(assignment.caseId);
  if (
    !request ||
    request.status !== "converted_to_case" ||
    !request.intakeContext ||
    !profile ||
    !record ||
    record.creationSource !== "automatic" ||
    record.status !== "assignment_pending"
  )
    throw new ConvexError("This request is not available for acceptance.");
  const context = parseHelpContext(request.intakeContext);
  assertHelpContextMatchesSubmission(context, request);
  if (routineRequestHold(request))
    throw new ConvexError(
      "This request needs the specialist or requested-human support route.",
    );
  if (
    context.revision !== consent.contextRevision ||
    context.reviewedRevision !== context.revision ||
    profile.scopeVersion !== consent.scopeVersion
  )
    throw new ConvexError(
      "The request or approved provider scope changed. A new offer is required.",
    );
  const candidate = await approvedRoutingProvider(
    ctx,
    profile,
    {
      region: request.region ?? "",
      district: request.district ?? "",
      issueCategory: request.issueCategory,
      preferredLanguage: request.preferredLanguage,
      urgency: request.urgency,
      jurisdiction: context.facts.find(f=>f.field==="jurisdiction"&&f.confirmed)?.value,
    },
    { ignoreAssignmentId: assignment._id },
  );
  if (
    !candidate ||
    candidate.providerId !== consent.providerId ||
    candidate.organizationId !== consent.organizationId ||
    candidate.organizationAgreementVersion !==
      consent.organizationAgreementVersion ||
    candidate.role !== assignment.assigneeRole
  )
    throw new ConvexError(
      "Provider scope, affiliation or capacity is no longer eligible.",
    );
  const open = await ctx.db
    .query("case_assignments")
    .withIndex("by_case", (q) => q.eq("caseId", record._id))
    .collect();
  if (
    open.some(
      (a) =>
        a._id !== assignment._id &&
        (a.status === "accepted" || a.status === "offered"),
    )
  )
    throw new ConvexError(
      "Another offer or assignment is active. Refresh this request.",
    );
  const now = Date.now();
  await ctx.db.patch(consent._id, { status: "accepted", respondedAt: now });
  await ctx.db.patch(assignment._id, { status: "accepted", respondedAt: now });
  const participant = await ctx.db
    .query("case_participants")
    .withIndex("by_case_user", (q) =>
      q.eq("caseId", record._id).eq("userId", user._id),
    )
    .unique();
  const participantFields = {
    role: candidate.role,
    organizationId: consent.organizationId,
    scopeReviewDecision: consent.organizationId
      ? undefined
      : ("independent" as const),
    status: "active" as const,
    removedAt: undefined,
  };
  if (participant) await ctx.db.patch(participant._id, participantFields);
  else
    await ctx.db.insert("case_participants", {
      caseId: record._id,
      userId: user._id,
      ...participantFields,
      addedBy: consent.ownerId,
      addedAt: now,
    });
  await ctx.db.patch(record._id, {
    status: "assigned",
    version: record.version + 1,
    updatedAt: now,
  });
  await ctx.db.insert("case_events", {
    caseId: record._id,
    actorId: user._id,
    type: "assignment_accepted",
    audience: "all",
    publicLabelKey: "case.timeline.assigned",
    occurredAt: now,
  });
  await createNotification(ctx, {
    userId: consent.ownerId,
    type: "assignment.accepted",
    titleKey: "notifications.update.title",
    bodyKey: "notifications.assignmentAccepted.body",
    resourceType: "case",
    resourceId: record._id,
  });
  await writeAudit(
    ctx,
    user._id,
    "routine_routing.accepted",
    "case_assignment",
    assignment._id,
    { caseId: record._id, consentId: consent._id },
  );
  return { status: "accepted" as const };
}

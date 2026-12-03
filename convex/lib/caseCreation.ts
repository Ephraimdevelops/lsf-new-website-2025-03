import { ConvexError } from "convex/values";
import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { normalizeText } from "./security";
import { createNotification } from "./notifications";
import { writeAudit } from "./hakiYangu";

function publicReference(prefix: string, id: string, now: number) {
  return `${prefix}-${new Date(now).toISOString().slice(0, 10).replaceAll("-", "")}-${id.slice(-6).toUpperCase()}`;
}
// Internal primitive. Public callers must retain their own authorisation; the
// automatic path additionally requires the owner's destination-specific consent.
export async function createCaseFromRequest(
  ctx: MutationCtx,
  args: {
    request: Doc<"legal_help_requests">;
    actorId: Id<"users">;
    summary: string;
    priority: "standard" | "urgent" | "safeguarding";
    automatic?: boolean;
    routingConsentId?: Id<"help_routing_consents">;
  },
) {
  const request = args.request;
  if (args.automatic) {
    const consent = args.routingConsentId
      ? await ctx.db.get(args.routingConsentId)
      : null;
    if (
      args.actorId !== request.ownerId ||
      !consent ||
      consent.ownerId !== request.ownerId ||
      consent.requestId !== request._id ||
      consent.status !== "pending" ||
      consent.expiresAt <= Date.now()
    )
      throw new ConvexError("Current destination-sharing consent is required.");
  }
  const addEvent = async (
    ctx: MutationCtx,
    event: Omit<Doc<"case_events">, "_id" | "_creationTime" | "occurredAt">,
  ) => ctx.db.insert("case_events", { ...event, occurredAt: Date.now() });
  const existing = await ctx.db
    .query("cases")
    .withIndex("by_source_request", (q) => q.eq("sourceRequestId", request._id))
    .unique();
  if (existing) {
    if (args.automatic && existing.creationSource !== "automatic")
      throw new ConvexError(
        "This request is already managed through the staff workflow.",
      );
    return {
      caseId: existing._id,
      publicId: existing.publicId,
      created: false,
    };
  }
  if (
    !["submitted", "under_review", "waiting_for_information"].includes(
      request.status,
    )
  ) {
    throw new ConvexError({
      code: "CONFLICT",
      message: "This request cannot be converted to a case",
    });
  }

  const now = Date.now();
  const caseId = await ctx.db.insert("cases", {
    publicId: "pending",
    sourceRequestId: request._id,
    beneficiaryId: request.ownerId,
    status: args.automatic ? "assignment_pending" : "under_review",
    creationSource: args.automatic ? "automatic" : "staff",
    priority: args.priority,
    summary: normalizeText(args.summary, "Case summary", 3000),
    createdBy: args.actorId,
    version: 1,
    createdAt: now,
    updatedAt: now,
  });
  const publicId = publicReference("HYC", caseId, now);
  await ctx.db.patch(caseId, { publicId });
  await ctx.db.insert("case_participants", {
    caseId,
    userId: request.ownerId,
    role: "beneficiary",
    status: "active",
    addedBy: args.actorId,
    addedAt: now,
  });
  if (!args.automatic)
    await ctx.db.insert("case_participants", {
      caseId,
      userId: args.actorId,
      role: "case_officer",
      status: "active",
      addedBy: args.actorId,
      addedAt: now,
    });
  await ctx.db.insert("case_conversations", {
    caseId,
    status: "active",
    createdAt: now,
  });
  const requestAttachments = await ctx.db
    .query("request_attachments")
    .withIndex("by_request", (q) => q.eq("requestId", request._id))
    .collect();
  for (const attachment of requestAttachments.filter(item=>item.removedAt===undefined)) {
    await ctx.db.insert("case_documents", {
      caseId,
      uploaderId: request.ownerId,
      storageId: attachment.storageId,
      clientDocumentId: `request-${attachment._id}`,
      name: attachment.name,
      type: attachment.type,
      size: attachment.size,
      category: "evidence",
      source: "upload",
      note: attachment.note,
      status: "pending_review",
      createdAt: now,
    });
  }
  await addEvent(ctx, {
    caseId,
    actorId: args.actorId,
    type: args.automatic ? "matching_started" : "case_created",
    audience: "all",
    publicLabelKey: args.automatic
      ? "case.timeline.assignmentPending"
      : "case.timeline.underReview",
  });
  await ctx.db.patch(request._id, {
    status: "converted_to_case",
    version: request.version + 1,
    updatedAt: now,
  });
  await createNotification(ctx, {
    userId: request.ownerId,
    type: "case.created",
    titleKey: "notifications.update.title",
    bodyKey: "notifications.caseCreated.body",
    resourceType: "case",
    resourceId: caseId,
  });
  await writeAudit(ctx, args.actorId, "case.created", "case", caseId, {
    sourceRequestId: request._id,
    changedFieldNames: ["status"],
    creationSource: args.automatic ? "automatic" : "staff",
  });
  return { caseId, publicId, created: true };
}

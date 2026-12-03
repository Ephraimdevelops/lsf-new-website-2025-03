import {routingAttemptAvailability} from "./lib/routingProgress";
import { cancelOrdinaryHelpExceptions } from "./lib/helpExceptions";
import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import { internal } from "./_generated/api";
import { requireCoordinator } from "./lib/organizationRouting";
import { requireAuthenticatedUser } from "./lib/auth";
import {
  approvedRoutingProvider,
  requireRoutineRoutingEnabled,
  routineRequestHold,
} from "./lib/routineRouting";
import {
  assertHelpContextMatchesSubmission,
  helpContextReadiness,
  parseHelpContext,
} from "../shared/confirmedHelpContext";
import {
  DEFAULT_ROUTING_OFFER_MS,
  MAX_ROUTING_ATTEMPTS,
} from "../shared/providerRouting";
import { submitConfirmedRequest } from "./lib/helpSubmission";
import { createCaseFromRequest } from "./lib/caseCreation";
import { createNotification } from "./lib/notifications";
import { writeAudit } from "./lib/hakiYangu";
import {
  requireCaseAccess,
  canAccessCaseParticipant,
  getActorRoleSet,
} from "./lib/hakiYangu";
import { enforceRateLimit } from "./lib/rateLimits";
import { endRoutineOffer, respondToRoutineOffer } from "./lib/routingLifecycle";
import { requireNearbyInput, type Point } from "./lib/geography";

async function ownedRequest(
  ctx: QueryCtx | MutationCtx,
  requestId: Id<"legal_help_requests">,
) {
  const { user } = await requireAuthenticatedUser(ctx),
    request = await ctx.db.get(requestId);
  if (!request || request.ownerId !== user._id)
    throw new ConvexError("Request access denied.");
  return { user, request };
}
function confirmedNeed(request: Doc<"legal_help_requests">) {
  if (request.intakeVersion !== 2 || !request.intakeContext)
    throw new ConvexError(
      "Review this request in the updated help flow first.",
    );
  const context = parseHelpContext(request.intakeContext);
  assertHelpContextMatchesSubmission(context, request);
  if (
    context.reviewedRevision !== context.revision ||
    !helpContextReadiness(context, request.safeContactValue).ready
  )
    throw new ConvexError("Confirm and review the request details first.");
  const jurisdiction = context.facts.find(
    (f) => f.field === "jurisdiction" && f.confirmed,
  )?.value;
  return {
    context,
    need: {
      region: request.region ?? "",
      district: request.district ?? "",
      issueCategory: request.issueCategory,
      preferredLanguage: request.preferredLanguage,
      urgency: request.urgency,
      jurisdiction,
    },
  };
}
async function candidatesForRequest(
  ctx: QueryCtx | MutationCtx,
  request: Doc<"legal_help_requests">,
  origin?: Point,
) {
  const { need } = confirmedNeed(request);
  const attempts = await ctx.db
    .query("help_routing_consents")
    .withIndex("by_request", (q) => q.eq("requestId", request._id))
    .collect();
  const existingCase = await ctx.db
    .query("cases")
    .withIndex("by_source_request", (q) => q.eq("sourceRequestId", request._id))
    .unique();
  if (existingCase && existingCase.creationSource !== "automatic")
    return { outcome: "staff_assistance" as const, candidates: [], attempts };
  const hold = routineRequestHold(request);
  if (hold) return { outcome: hold, candidates: [], attempts };
  const active = attempts.find(
    (a) =>
      a.status === "accepted" ||
      (a.status === "offered" && a.expiresAt > Date.now()),
  );
  if (active) {
    const record = active.caseId ? await ctx.db.get(active.caseId) : null;
    return {
      outcome:
        record &&
        ["resolved", "closed", "closed_unresolved"].includes(record.status)
          ? ("unavailable" as const)
          : active.status === "accepted"
            ? ("assistance_active" as const)
            : ("offer_pending" as const),
      candidates: [],
      attempts,
    };
  }
  if (attempts.length >= MAX_ROUTING_ATTEMPTS)
    return { outcome: "review_needed" as const, candidates: [], attempts };
  const excluded = new Set(attempts.map((a) => a.providerId));
  const profiles = await ctx.db
    .query("provider_routing_profiles")
    .withIndex("by_status", (q) => q.eq("status", "approved"))
    .collect();
  const found = await Promise.all(
    profiles
      .filter((p) => p.userId !== request.ownerId && !excluded.has(p.userId))
      .map((p) => approvedRoutingProvider(ctx, p, need, { origin })),
  );
  const candidates = found
    .filter((p): p is NonNullable<typeof p> => p !== null)
    .sort(
      (a, b) =>
        b.score - a.score ||
        (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) ||
        b.remainingCapacity - a.remainingCapacity ||
        a.name.localeCompare(b.name),
    )
    .slice(0, 8);
  return {
    outcome: candidates.length ? ("matches" as const) : ("no_match" as const),
    candidates,
    attempts,
  };
}
export const candidates = query({
  args: {
    requestId: v.id("legal_help_requests"),
    origin: v.optional(
      v.object({ latitude: v.number(), longitude: v.number() }),
    ),
  },
  handler: async (ctx, args) => {
    const { request } = await ownedRequest(ctx, args.requestId);
    requireNearbyInput(args.origin);
    if (process.env.HAKI_ROUTINE_ROUTING_ENABLED !== "true")
      return { enabled: false, outcome: "disabled" as const, candidates: [] };
    if (!["draft", "submitted", "converted_to_case"].includes(request.status))
      return { enabled: true, outcome: "unavailable" as const, candidates: [] };
    const result = await candidatesForRequest(ctx, request, args.origin);
    return {
      enabled: true,
      outcome: result.outcome,
      candidates: result.candidates.map(
        ({ organizationAgreementVersion: _agreementVersion, ...candidate }) =>
          candidate,
      ),
    };
  },
});

type ConfirmOfferInput = {
  requestId: Id<"legal_help_requests">;
  expectedVersion: number;
  contextRevision: number;
  profileId: Id<"provider_routing_profiles">;
  scopeVersion: number;
  clientActionId: string;
  disclosureVersion: "provider-sharing-v1";
};
export async function confirmAndOfferForOwner(
  ctx: MutationCtx,
  args: ConfirmOfferInput,
  owner: Awaited<ReturnType<typeof ownedRequest>>,
  options?: { acceptedByProvider: Doc<"users"> },
) {
  const { user, request } = owner;
  if (request._id !== args.requestId || request.ownerId !== user._id)
    throw new ConvexError("Request access denied.");
  requireRoutineRoutingEnabled();
  if (!/^[a-zA-Z0-9_-]{8,100}$/.test(args.clientActionId))
    throw new ConvexError("Invalid request action identifier.");
  const replay = await ctx.db
    .query("help_routing_consents")
    .withIndex("by_owner_action", (q) =>
      q.eq("ownerId", user._id).eq("clientActionId", args.clientActionId),
    )
    .unique();
  if (replay) {
    if (
      replay.requestId !== request._id ||
      replay.providerProfileId !== args.profileId ||
      replay.scopeVersion !== args.scopeVersion ||
      replay.contextRevision !== args.contextRevision ||
      replay.requestVersion !== args.expectedVersion
    )
      throw new ConvexError(
        "This action identifier belongs to a different reviewed request or provider.",
      );
    return {
      consentId: replay._id,
      caseId: replay.caseId,
      assignmentId: replay.assignmentId,
      status: replay.status,
    };
  }
  if (
    !["draft", "submitted", "converted_to_case"].includes(request.status) ||
    request.version !== args.expectedVersion
  )
    throw new ConvexError("Open the latest request before sharing it.");
  const { context, need } = confirmedNeed(request);
  if (context.revision !== args.contextRevision)
    throw new ConvexError("The request details changed. Review them again.");
  const result = await candidatesForRequest(ctx, request);
  const profile = await ctx.db.get(args.profileId);
  // Validate the chosen destination against authoritative scope and history, not
  // the top-eight display ordering (which may have included optional proximity).
  if (
    result.outcome !== "matches" ||
    !profile ||
    profile.scopeVersion !== args.scopeVersion ||
    profile.userId === user._id ||
    (options && options.acceptedByProvider._id !== profile.userId) ||
    result.attempts.some((a) => a.providerId === profile.userId)
  )
    throw new ConvexError("Choose a currently eligible alternative provider.");
  const candidate = await approvedRoutingProvider(ctx, profile, need);
  if (!candidate)
    throw new ConvexError(
      "This provider's scope or capacity changed. Choose another option.",
    );
  const existingCase = await ctx.db
    .query("cases")
    .withIndex("by_source_request", (q) => q.eq("sourceRequestId", request._id))
    .unique();
  if (existingCase) {
    if (
      existingCase.creationSource !== "automatic" ||
      existingCase.status !== "assignment_pending"
    )
      throw new ConvexError(
        "This request is already receiving assistance or needs a case review.",
      );
    const offers = await ctx.db
      .query("case_assignments")
      .withIndex("by_case", (q) => q.eq("caseId", existingCase._id))
      .collect();
    for (const offer of offers) {
      if (
        offer.status === "offered" &&
        offer.routingConsentId &&
        (offer.expiresAt ?? Infinity) <= Date.now()
      ) {
        const previous = await ctx.db.get(offer.routingConsentId);
        if (previous) await endRoutineOffer(ctx, previous, "expired", user._id);
      } else if (offer.status === "offered" || offer.status === "accepted")
        throw new ConvexError(
          "This request already has an open offer or accepted provider.",
        );
    }
  }
  await enforceRateLimit(ctx, `routine-routing:${user._id}`, 10, 3600000);
  const configured = process.env.HAKI_ROUTING_OFFER_HOURS;
  const windowMs =
    configured === undefined
      ? DEFAULT_ROUTING_OFFER_MS
      : Number(configured) * 3600000;
  if (
    !Number.isFinite(windowMs) ||
    windowMs < 3600000 ||
    windowMs > 168 * 3600000
  )
    throw new ConvexError("Provider offer timeout configuration is invalid.");
  const now = Date.now(),
    expiresAt = now + windowMs;
  const consentId = await ctx.db.insert("help_routing_consents", {
    requestId: request._id,
    ownerId: user._id,
    clientActionId: args.clientActionId,
    providerProfileId: profile._id,
    providerId: profile.userId,
    organizationId: profile.organizationId,
    providerName: profile.publicName,
    organizationName: candidate.organizationName,
    organizationAgreementVersion: candidate.organizationAgreementVersion,
    locale: request.locale,
    scopeVersion: profile.scopeVersion,
    requestVersion: request.version,
    contextRevision: context.revision,
    disclosureVersion: args.disclosureVersion,
    status: "pending",
    createdAt: now,
    expiresAt,
  });
  if (request.status === "draft")
    await submitConfirmedRequest(ctx, {
      requestId: request._id,
      expectedVersion: request.version,
      consentVersion: "service-v2",
      actorId: user._id,
    });
  const current = await ctx.db.get(request._id);
  if (!current) throw new ConvexError("Request unavailable.");
  const created = await createCaseFromRequest(ctx, {
    request: current,
    actorId: user._id,
    summary: request.description!.slice(0, 3000),
    priority: request.urgency === "urgent" ? "urgent" : "standard",
    automatic: true,
    routingConsentId: consentId,
  });
  const assignmentId = await ctx.db.insert("case_assignments", {
    caseId: created.caseId,
    assigneeId: profile.userId,
    organizationId: profile.organizationId,
    assigneeRole: candidate.role,
    offeredBy: user._id,
    routingConsentId: consentId,
    status: "offered",
    offeredAt: now,
    expiresAt,
    availabilityStatus: profile.availability,
  });
  await ctx.db.patch(consentId, {
    status: "offered",
    caseId: created.caseId,
    assignmentId,
  });
  await ctx.db.insert("case_events", {
    caseId: created.caseId,
    actorId: user._id,
    type: "assignment_offered",
    audience: "all",
    occurredAt: now,
  });
  await writeAudit(
    ctx,
    user._id,
    "routine_routing.offered",
    "case_assignment",
    assignmentId,
    {
      requestId: request._id,
      consentId,
      providerId: profile.userId,
      scopeVersion: profile.scopeVersion,
    },
  );
  if (options) {
    // The direct-chat endpoint has verified the named worker's standing offer and the owner's consent.
    const assignment = await ctx.db.get(assignmentId);
    if (!assignment) throw new ConvexError("Case assignment unavailable.");
    const result = await respondToRoutineOffer(ctx, { assignment, user: options.acceptedByProvider, response: "accepted" });
    if (result.status !== "accepted") throw new ConvexError("This helper is no longer available.");
    return { consentId, caseId: created.caseId, assignmentId, status: result.status };
  }
  await createNotification(ctx, {
    userId: profile.userId,
    type: "assignment.offered",
    titleKey: "notifications.update.title",
    bodyKey: "notifications.assignmentOffered.body",
    resourceType: "case_assignment",
    resourceId: assignmentId,
  });
  await ctx.scheduler.runAfter(windowMs, internal.helpRouting.expireOffer, {
    consentId,
  });
  return {
    consentId,
    caseId: created.caseId,
    assignmentId,
    status: "offered" as const,
  };
}
export const confirmAndOffer = mutation({
  args: {
    requestId: v.id("legal_help_requests"),
    expectedVersion: v.number(),
    contextRevision: v.number(),
    profileId: v.id("provider_routing_profiles"),
    scopeVersion: v.number(),
    clientActionId: v.string(),
    disclosureVersion: v.literal("provider-sharing-v1"),
  },
  handler: async (ctx, args) => {
    const owner = await ownedRequest(ctx, args.requestId);
    return await confirmAndOfferForOwner(ctx, args, owner);
  },
});

export const status = query({
  args: { requestId: v.id("legal_help_requests") },
  handler: async (ctx, args) => {
    const { request } = await ownedRequest(ctx, args.requestId);
    const rows = await ctx.db
      .query("help_routing_consents")
      .withIndex("by_request", (q) => q.eq("requestId", request._id))
      .collect();
    const record = await ctx.db
      .query("cases")
      .withIndex("by_source_request", (q) =>
        q.eq("sourceRequestId", request._id),
      )
      .unique();
    const attempts = await Promise.all(
      rows
        .sort(
          (a, b) =>
            b.createdAt - a.createdAt || b._creationTime - a._creationTime,
        )
        .map(async (a) => {
          return {
            consentId: a._id,
            availability: await routingAttemptAvailability(ctx,a,request,record),
            providerName: a.providerName,
            organizationName: a.organizationName,
            status:
              a.status === "offered" && a.expiresAt <= Date.now()
                ? ("expired" as const)
                : a.status,
            caseId: a.caseId,
            assignmentId: a.assignmentId,
            createdAt: a.createdAt,
            expiresAt: a.expiresAt,
          };
        }),
    );
    const exceptions = await ctx.db
      .query("help_exceptions")
      .withIndex("by_request", (q) => q.eq("requestId", request._id))
      .collect();
    return {
      enabled: process.env.HAKI_ROUTINE_ROUTING_ENABLED === "true",
      requestStatus: request.status,
      caseStatus: record?.status,
      caseId: record?._id,
      creationSource: record ? (record.creationSource ?? "staff") : undefined,
      attempts,
      remainingAttempts: Math.max(0, MAX_ROUTING_ATTEMPTS - rows.length),
      exceptions: exceptions
        .sort(
          (a, b) =>
            b.createdAt - a.createdAt || b._creationTime - a._creationTime,
        )
        .map((e) => ({
          id: e._id,
          status: e.status,
          reply: e.reply,
          createdAt: e.createdAt,
          resolvedAt: e.resolvedAt,
        })),
    };
  },
});

export const submitForSupport = mutation({
  args: {
    requestId: v.id("legal_help_requests"),
    expectedVersion: v.number(),
    contextRevision: v.number(),
    clientActionId: v.string(),
    askForHuman: v.boolean(),
  },
  handler: async (ctx, args) => {
    const { user, request } = await ownedRequest(ctx, args.requestId);
    requireRoutineRoutingEnabled();
    if (!/^[a-zA-Z0-9_-]{8,100}$/.test(args.clientActionId))
      throw new ConvexError("Invalid support action identifier.");
    const replay = await ctx.db
      .query("help_exception_receipts")
      .withIndex("by_owner_action", (q) =>
        q.eq("ownerId", user._id).eq("clientActionId", args.clientActionId),
      )
      .unique();
    if (replay) {
      if (
        replay.requestId !== request._id ||
        replay.requestVersion !== args.expectedVersion ||
        replay.contextRevision !== args.contextRevision ||
        replay.askForHuman !== args.askForHuman
      )
        throw new ConvexError(
          "This action belongs to a different reviewed request.",
        );
      const previous = await ctx.db.get(replay.exceptionId);
      if (!previous) throw new ConvexError("Support action is unavailable.");
      return {
        exceptionId: previous._id,
        requestId: request._id,
        publicId: request.publicId,
        status: previous.status,
      };
    }
    if (
      !["draft", "submitted", "converted_to_case"].includes(request.status) ||
      request.version !== args.expectedVersion
    )
      throw new ConvexError(
        "Open the latest request before asking for support.",
      );
    const { context } = confirmedNeed(request);
    if (context.revision !== args.contextRevision)
      throw new ConvexError("Review the changed request details first.");
    const result = await candidatesForRequest(ctx, request);
    const reason = [
      "specialist_support",
      "human_requested",
      "no_match",
      "review_needed",
    ].includes(result.outcome)
      ? result.outcome
      : args.askForHuman
        ? "human_requested"
        : result.outcome;
    if (
      ![
        "specialist_support",
        "human_requested",
        "no_match",
        "review_needed",
      ].includes(reason)
    )
      throw new ConvexError(
        "Choose a provider, or explicitly ask for human support.",
      );
    const existing = await ctx.db
      .query("help_exceptions")
      .withIndex("by_request", (q) => q.eq("requestId", request._id))
      .collect();
    const open = existing.find(
      (e) => e.status === "open" || e.status === "in_progress",
    );
    await enforceRateLimit(ctx, `help-exception:${user._id}`, 10, 3600000);
    const recordReceipt = async (exceptionId: Id<"help_exceptions">) =>
      ctx.db.insert("help_exception_receipts", {
        ownerId: user._id,
        requestId: request._id,
        exceptionId,
        clientActionId: args.clientActionId,
        requestVersion: args.expectedVersion,
        contextRevision: args.contextRevision,
        askForHuman: args.askForHuman,
      });
    if (open) {
      await recordReceipt(open._id);
      return {
        exceptionId: open._id,
        requestId: request._id,
        publicId: request.publicId,
        status: open.status,
      };
    }
    if (request.status === "draft")
      await submitConfirmedRequest(ctx, {
        requestId: request._id,
        expectedVersion: request.version,
        consentVersion: "service-v2",
        actorId: user._id,
      });
    const now = Date.now(),
      exceptionId = await ctx.db.insert("help_exceptions", {
        requestId: request._id,
        ownerId: user._id,
        clientActionId: args.clientActionId,
        requestVersion: args.expectedVersion,
        contextRevision: args.contextRevision,
        scope: reason === "specialist_support" ? "safeguarding" : "support",
        reason: reason as
          | "specialist_support"
          | "human_requested"
          | "no_match"
          | "review_needed",
        status: "open",
        createdAt: now,
        updatedAt: now,
      });
    await recordReceipt(exceptionId);
    await writeAudit(
      ctx,
      user._id,
      "help_exception.opened",
      "help_exception",
      exceptionId,
      { requestId: request._id, reason },
    );
    return {
      exceptionId,
      requestId: request._id,
      publicId: request.publicId,
      status: "open" as const,
    };
  },
});
export const revokeSharing = mutation({
  args: { consentId: v.id("help_routing_consents") },
  handler: async (ctx, args) => {
    const { user } = await requireAuthenticatedUser(ctx),
      consent = await ctx.db.get(args.consentId);
    if (!consent || consent.ownerId !== user._id)
      throw new ConvexError("Sharing permission access denied.");
    return await endRoutineOffer(ctx, consent, "revoked", user._id);
  },
});
export const acceptedRequest = query({
  args: { consentId: v.id("help_routing_consents") },
  handler: async (ctx, args) => {
    const { user } = await requireAuthenticatedUser(ctx),
      consent = await ctx.db.get(args.consentId);
    if (
      !consent ||
      consent.status !== "accepted" ||
      consent.providerId !== user._id ||
      !consent.caseId
    )
      throw new ConvexError("Accepted request access denied.");
    await requireCaseAccess(ctx, consent.caseId);
    const request = await ctx.db.get(consent.requestId);
    if (
      !request ||
      request.status !== "converted_to_case" ||
      request.ownerId !== consent.ownerId
    )
      throw new ConvexError("This request is no longer shared.");
    return {
      description: request.description,
      region: request.region,
      district: request.district,
      occurredAt: request.occurredAt,
      involvedParties: request.involvedParties,
      desiredHelp: request.desiredHelp,
      preferredLanguage: request.preferredLanguage,
      preferredLanguageOther: request.preferredLanguageOther,
      safeContactMethod: request.safeContactMethod,
      safeContactValue: request.safeContactValue,
      urgency: request.urgency,
    };
  },
});
export const withdraw = mutation({
  args: { requestId: v.id("legal_help_requests") },
  handler: async (ctx, args) => {
    const { user, request } = await ownedRequest(ctx, args.requestId);
    if (request.status === "withdrawn") return { status: "withdrawn" as const };
    const record = await ctx.db
      .query("cases")
      .withIndex("by_source_request", (q) =>
        q.eq("sourceRequestId", request._id),
      )
      .unique();
    if (
      !record ||
      record.creationSource !== "automatic" ||
      ["resolved", "closed", "closed_unresolved"].includes(record.status)
    )
      throw new ConvexError(
        "This request needs the existing case review process.",
      );
    const rows = await ctx.db
      .query("help_routing_consents")
      .withIndex("by_request", (q) => q.eq("requestId", request._id))
      .collect();
    for (const consent of rows)
      if (consent.status === "offered" || consent.status === "accepted")
        await endRoutineOffer(ctx, consent, "revoked", user._id);
    const latest = await ctx.db.get(record._id),
      now = Date.now();
    await ctx.db.patch(record._id, {
      status: "closed_unresolved",
      version: (latest?.version ?? record.version) + 1,
      updatedAt: now,
    });
    await ctx.db.patch(request._id, {
      status: "withdrawn",
      version: request.version + 1,
      updatedAt: now,
    });
    await writeAudit(
      ctx,
      user._id,
      "routine_routing.withdrawn",
      "legal_help_request",
      request._id,
      { caseId: record._id },
    );
    return { status: "withdrawn" as const };
  },
});
export const expireOffer = internalMutation({
  args: { consentId: v.id("help_routing_consents") },
  handler: async (ctx, args) => {
    const consent = await ctx.db.get(args.consentId);
    if (
      !consent ||
      consent.status !== "offered" ||
      consent.expiresAt > Date.now()
    )
      return { expired: false };
    await endRoutineOffer(ctx, consent, "expired", consent.ownerId);
    return { expired: true };
  },
});

const teamReason = v.union(
  v.literal("workload"),
  v.literal("coverage"),
  v.literal("absence"),
  v.literal("specialist"),
  v.literal("conflict"),
);
async function currentTeamSource(
  ctx: MutationCtx | QueryCtx,
  source: Doc<"help_routing_consents">,
) {
  if (source.status !== "accepted" || !source.organizationId || !source.caseId)
    throw new ConvexError("An accepted organisational assignment is required.");
  await requireCoordinator(ctx, source.providerId, source.organizationId);
  const request = await ctx.db.get(source.requestId),
    record = await ctx.db.get(source.caseId);
  if (
    !request ||
    request.status !== "converted_to_case" ||
    !record ||
    record.creationSource !== "automatic" ||
    ["resolved", "closed_unresolved", "closed", "assignment_pending"].includes(
      record.status,
    )
  )
    throw new ConvexError(
      "This assistance is not available for team handover.",
    );
  const participant = await ctx.db
    .query("case_participants")
    .withIndex("by_case_user", (q) =>
      q.eq("caseId", source.caseId!).eq("userId", source.providerId),
    )
    .unique();
  if (
    !participant ||
    participant.status !== "active" ||
    participant.organizationId !== source.organizationId ||
    !(await canAccessCaseParticipant(
      ctx,
      participant,
      await getActorRoleSet(ctx, source.providerId),
    ))
  )
    throw new ConvexError(
      "The current coordinator no longer has this case's permission.",
    );
  const meeting = await ctx.db
    .query("case_appointments")
    .withIndex("by_case", (q) => q.eq("caseId", source.caseId!))
    .filter((q) => q.eq(q.field("status"), "scheduled"))
    .first();
  if (meeting)
    throw new ConvexError({ code: "TEAM_APPOINTMENT_PENDING", message: "Review the existing scheduled appointment before proposing a team handover." });
  const confirmed = confirmedNeed(request);
  if (routineRequestHold(request))
    throw new ConvexError(
      "This request needs its specialist or human-support route.",
    );
  return { request, ...confirmed };
}
export const teamOptions = query({
  args: { consentId: v.id("help_routing_consents") },
  handler: async (ctx, args) => {
    const { user } = await requireAuthenticatedUser(ctx);
    requireRoutineRoutingEnabled();
    const source = await ctx.db.get(args.consentId);
    if (!source || source.providerId !== user._id)
      throw new ConvexError("Team handover access denied.");
    let current;
    try { current = await currentTeamSource(ctx, source); }
    catch (error) {
      if (!(error instanceof ConvexError)) throw error;
      return { candidates: [], proposals: [], canPropose: false, blocked: typeof error.data === "object" && error.data?.code === "TEAM_APPOINTMENT_PENDING" ? "appointment" as const : "unavailable" as const };
    }
    const { request, need } = current;
    const attempts = await ctx.db
      .query("help_routing_consents")
      .withIndex("by_request", (q) => q.eq("requestId", request._id))
      .collect();
    const proposals = await ctx.db
      .query("help_team_proposals")
      .withIndex("by_request", (q) => q.eq("requestId", request._id))
      .collect();
    const excluded = new Set(attempts.map((item) => item.providerId));
    const profiles = await ctx.db
      .query("provider_routing_profiles")
      .withIndex("by_organization", (q) =>
        q.eq("organizationId", source.organizationId),
      )
      .collect();
    const eligible = await Promise.all(
      profiles
        .filter(
          (profile) =>
            profile.userId !== request.ownerId && !excluded.has(profile.userId),
        )
        .map((profile) => approvedRoutingProvider(ctx, profile, need)),
    );
    return {
      candidates: eligible
        .filter((item): item is NonNullable<typeof item> => item !== null)
        .map(({ organizationAgreementVersion: _private, ...item }) => item),
      proposals: proposals.map((item) => ({
        id: item._id,
        status:
          item.status === "proposed" && item.expiresAt <= Date.now()
            ? ("expired" as const)
            : item.status,
        targetName: item.targetName,
        reason: item.reason,
        expiresAt: item.expiresAt,
      })),
      blocked: null,
      canPropose:
        attempts.length < MAX_ROUTING_ATTEMPTS &&
        proposals.length < 3 &&
        !proposals.some(
          (item) => item.status === "proposed" && item.expiresAt > Date.now(),
        ),
    };
  },
});
export const proposeTeamHandover = mutation({
  args: {
    consentId: v.id("help_routing_consents"),
    profileId: v.id("provider_routing_profiles"),
    scopeVersion: v.number(),
    reason: teamReason,
    clientActionId: v.string(),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAuthenticatedUser(ctx);
    requireRoutineRoutingEnabled();
    const source = await ctx.db.get(args.consentId);
    if (!source || source.providerId !== user._id)
      throw new ConvexError("Team handover access denied.");
    const { request, context, need } = await currentTeamSource(ctx, source);
    if (!/^[a-zA-Z0-9_-]{8,100}$/.test(args.clientActionId))
      throw new ConvexError("Invalid team proposal action identifier.");
    const replay = await ctx.db
      .query("help_team_proposals")
      .withIndex("by_actor_action", (q) =>
        q.eq("proposedBy", user._id).eq("clientActionId", args.clientActionId),
      )
      .unique();
    if (replay) {
      if (
        replay.sourceConsentId !== source._id ||
        replay.targetProfileId !== args.profileId ||
        replay.targetScopeVersion !== args.scopeVersion ||
        replay.reason !== args.reason
      )
        throw new ConvexError(
          "This proposal action belongs to different details.",
        );
      return { proposalId: replay._id, status: replay.status };
    }
    const previous = await ctx.db
      .query("help_team_proposals")
      .withIndex("by_request", (q) => q.eq("requestId", request._id))
      .collect();
    const attempts = await ctx.db
      .query("help_routing_consents")
      .withIndex("by_request", (q) => q.eq("requestId", request._id))
      .collect();
    const profile = await ctx.db.get(args.profileId);
    if (
      previous.length >= 3 ||
      previous.some(
        (item) => item.status === "proposed" && item.expiresAt > Date.now(),
      ) ||
      attempts.length >= MAX_ROUTING_ATTEMPTS
    )
      throw new ConvexError(
        "Review the existing proposal or use the support route before proposing again.",
      );
    if (
      !profile ||
      profile.organizationId !== source.organizationId ||
      profile.scopeVersion !== args.scopeVersion ||
      profile.userId === request.ownerId ||
      attempts.some((item) => item.providerId === profile.userId)
    )
      throw new ConvexError(
        "Choose an eligible colleague in this organisation.",
      );
    const candidate = await approvedRoutingProvider(ctx, profile, need);
    if (!candidate?.organizationAgreementVersion || !candidate.organizationName)
      throw new ConvexError(
        "This colleague's permissions, scope or capacity are unavailable.",
      );
    await enforceRateLimit(ctx, `team-proposal:${user._id}`, 10, 3600000);
    const now = Date.now(),
      proposalId = await ctx.db.insert("help_team_proposals", {
        requestId: request._id,
        ownerId: request.ownerId,
        sourceConsentId: source._id,
        organizationId: source.organizationId!,
        proposedBy: user._id,
        targetProfileId: profile._id,
        targetScopeVersion: profile.scopeVersion,
        targetName: profile.publicName,
        organizationName: candidate.organizationName,
        organizationAgreementVersion: candidate.organizationAgreementVersion,
        requestVersion: request.version,
        contextRevision: context.revision,
        clientActionId: args.clientActionId,
        reason: args.reason,
        status: "proposed",
        createdAt: now,
        expiresAt: now + DEFAULT_ROUTING_OFFER_MS,
      });
    await writeAudit(
      ctx,
      user._id,
      "team_handover.proposed",
      "help_team_proposal",
      proposalId,
      {
        requestId: request._id,
        sourceConsentId: source._id,
        targetProfileId: profile._id,
        reason: args.reason,
      },
    );
    await createNotification(ctx, {
      userId: request.ownerId,
      type: "request.updated",
      titleKey: "notifications.update.title",
      bodyKey: "notifications.update.body",
      resourceType: "legal_help_request",
      resourceId: request._id,
    });
    return { proposalId, status: "proposed" as const };
  },
});
async function eligibleTeamProposal(
  ctx: MutationCtx | QueryCtx,
  proposal: Doc<"help_team_proposals">,
) {
  if (proposal.status !== "proposed" || proposal.expiresAt <= Date.now())
    return null;
  const source = await ctx.db.get(proposal.sourceConsentId),
    profile = await ctx.db.get(proposal.targetProfileId);
  if (
    !source ||
    !profile ||
    source.providerId !== proposal.proposedBy ||
    source.organizationId !== proposal.organizationId ||
    profile.organizationId !== proposal.organizationId ||
    profile.scopeVersion !== proposal.targetScopeVersion
  )
    return null;
  // Authority failures are expected stale-proposal states; do not expose private diagnostics.
  let current: Awaited<ReturnType<typeof currentTeamSource>>;
  try {
    current = await currentTeamSource(ctx, source);
  } catch (error) {
    if (error instanceof ConvexError) return null;
    throw error;
  }
  if (
    current.request.version !== proposal.requestVersion ||
    current.context.revision !== proposal.contextRevision
  )
    return null;
  const candidate = await approvedRoutingProvider(ctx, profile, current.need);
  return candidate &&
    candidate.organizationAgreementVersion ===
      proposal.organizationAgreementVersion
    ? { ...current, source, profile, candidate }
    : null;
}
export const teamProposals = query({
  args: { requestId: v.id("legal_help_requests") },
  handler: async (ctx, args) => {
    const { request } = await ownedRequest(ctx, args.requestId),
      rows = await ctx.db
        .query("help_team_proposals")
        .withIndex("by_request", (q) => q.eq("requestId", request._id))
        .collect();
    return await Promise.all(
      rows.map(async (row) => {
        const current =
          process.env.HAKI_ROUTINE_ROUTING_ENABLED === "true"
            ? await eligibleTeamProposal(ctx, row)
            : null;
        return {
          id: row._id,
          status:
            row.status === "proposed" && row.expiresAt <= Date.now()
              ? ("expired" as const)
              : row.status,
          name: row.targetName,
          organizationName: row.organizationName,
          scopeVersion: row.targetScopeVersion,
          reason: row.reason,
          requestVersion: row.requestVersion,
          contextRevision: row.contextRevision,
          expiresAt: row.expiresAt,
          available: !!current,
        };
      }),
    );
  },
});
export const dismissTeamProposal = mutation({
  args: { proposalId: v.id("help_team_proposals") },
  handler: async (ctx, args) => {
    const { user } = await requireAuthenticatedUser(ctx),
      row = await ctx.db.get(args.proposalId);
    if (!row || (row.ownerId !== user._id && row.proposedBy !== user._id))
      throw new ConvexError("Team proposal access denied.");
    if (row.status !== "proposed") return { status: row.status };
    const status =
      row.ownerId === user._id ? ("declined" as const) : ("cancelled" as const);
    await ctx.db.patch(row._id, { status, respondedAt: Date.now() });
    await writeAudit(
      ctx,
      user._id,
      `team_handover.${status}`,
      "help_team_proposal",
      row._id,
      { requestId: row.requestId },
    );
    return { status };
  },
});
export const confirmTeamHandover = mutation({
  args: {
    proposalId: v.id("help_team_proposals"),
    expectedVersion: v.number(),
    contextRevision: v.number(),
    scopeVersion: v.number(),
    clientActionId: v.string(),
    disclosureVersion: v.literal("provider-sharing-v1"),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAuthenticatedUser(ctx),
      row = await ctx.db.get(args.proposalId);
    if (!row || row.ownerId !== user._id)
      throw new ConvexError("Team proposal access denied.");
    requireRoutineRoutingEnabled();
    if (
      row.requestVersion !== args.expectedVersion ||
      row.contextRevision !== args.contextRevision ||
      row.targetScopeVersion !== args.scopeVersion
    )
      throw new ConvexError(
        "Review the current team proposal and request before confirming.",
      );
    if (row.status === "confirmed") {
      if (row.confirmationActionId !== args.clientActionId || !row.newConsentId)
        throw new ConvexError(
          "This proposal was confirmed by a different action.",
        );
      const consent = await ctx.db.get(row.newConsentId);
      if (!consent) throw new ConvexError("Handover confirmation unavailable.");
      return {
        status: consent.status,
        consentId: consent._id,
        assignmentId: consent.assignmentId,
        caseId: consent.caseId,
      };
    }
    const current = await eligibleTeamProposal(ctx, row);
    if (!current)
      throw new ConvexError(
        "This team proposal is no longer available. Your current arrangement has not been changed.",
      );
    // All changes are in this transaction. An ineligible/full target or failed
    // replacement rolls back revocation, case state, notifications and the offer.
    await endRoutineOffer(ctx, current.source, "revoked", user._id);
    const next = await confirmAndOfferForOwner(
      ctx,
      {
        requestId: row.requestId,
        expectedVersion: args.expectedVersion,
        contextRevision: args.contextRevision,
        profileId: row.targetProfileId,
        scopeVersion: row.targetScopeVersion,
        clientActionId: args.clientActionId,
        disclosureVersion: args.disclosureVersion,
      },
      { user, request: current.request },
    );
    await ctx.db.patch(row._id, {
      status: "confirmed",
      newConsentId: next.consentId,
      confirmationActionId: args.clientActionId,
      respondedAt: Date.now(),
    });
    await writeAudit(
      ctx,
      user._id,
      "team_handover.confirmed",
      "help_team_proposal",
      row._id,
      {
        requestId: row.requestId,
        previousConsentId: current.source._id,
        newConsentId: next.consentId,
      },
    );
    return next;
  },
});

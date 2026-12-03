import { consentEvidenceDelivery } from "./lib/privateFileDelivery";
import { ConvexError, v } from "convex/values";
import { internalMutation, mutation, query } from "./_generated/server";
import type { Doc } from "./_generated/dataModel";
import { getActiveRoles, requireAnyRole, requireAuthenticatedUser } from "./lib/auth";
import { assertCaseTransition, getActorRoleSet, requireCaseAccess, requireCaseWorker, writeAudit } from "./lib/hakiYangu";
import { createNotification } from "./lib/notifications";
import { hasCurrentServiceReview, isReferralOrganisationBlocked } from "./lib/directoryLifecycle";
import { issueManagedUpload, requireCleanOwnedUpload } from "./lib/managedUploads";

function destinationScopeValid(service: Doc<"justice_services"> | null, assignments: Doc<"role_assignments">[]) {
  return !!service && (!service.organizationId || assignments.some(item => item.organizationId === service.organizationId && ["paralegal", "provider_staff"].includes(item.role)));
}

/** A referral consent permits only the listed information, not the full case file. */
async function destinationCaseSummary(ctx: Parameters<typeof requireCaseAccess>[0], caseId: Doc<"cases">["_id"]) {
  const caseRecord = await ctx.db.get(caseId);
  let canOpenCase = false;
  if (caseRecord) {
    try { await requireCaseAccess(ctx, caseId); canOpenCase = true; }
    catch (error) {
      if (!(error instanceof ConvexError) || typeof error.data !== "object" || error.data?.code !== "FORBIDDEN") throw error;
    }
  }
  return { case: caseRecord ? { _id: caseRecord._id, publicId: caseRecord.publicId, status: caseRecord.status, priority: caseRecord.priority } : null, canOpenCase };
}

const referralStatus = v.union(
  v.literal("draft"),
  v.literal("awaiting_beneficiary_consent"),
  v.literal("consent_collected"),
  v.literal("created"),
  v.literal("destination_notified"),
  v.literal("accepted"),
  v.literal("declined"),
  v.literal("scheduled"),
  v.literal("service_delivered"),
  v.literal("referred_onward"),
  v.literal("closed"),
  v.literal("returned"),
  v.literal("escalated"),
);

const consentMethod = v.union(
  v.literal("documented_verbal"),
  v.literal("written"),
  v.literal("sms"),
  v.literal("email"),
  v.literal("signed_document"),
);

const consentReviewStatus = v.union(
  v.literal("pending_review"),
  v.literal("accepted"),
  v.literal("rejected"),
);

const allowedTransitions: Record<string, string[]> = {
  draft: ["consent_collected"],
  awaiting_beneficiary_consent: [],
  consent_collected: ["created"],
  created: ["destination_notified", "accepted", "declined", "escalated"],
  destination_notified: ["accepted", "declined", "returned", "escalated"],
  accepted: ["scheduled", "service_delivered", "referred_onward", "closed", "escalated"],
  declined: ["returned", "closed"],
  scheduled: ["service_delivered", "referred_onward", "closed", "escalated"],
  service_delivered: ["closed", "referred_onward"],
  referred_onward: ["closed"],
  returned: ["created", "closed", "escalated"],
  escalated: ["accepted", "returned", "closed"],
  closed: [],
};

const destinationOpenStatuses = [
  "created",
  "destination_notified",
  "accepted",
  "scheduled",
  "service_delivered",
  "referred_onward",
  "returned",
  "escalated",
] as const;

const CONSENT_EVIDENCE_RETENTION_YEARS = 7;
const MAX_CONSENT_EVIDENCE_BYTES = 10 * 1024 * 1024;
const CONSENT_RETENTION_BATCH_LIMIT = 100;

function publicReference(prefix: string, id: string, now: number) {
  const date = new Date(now).toISOString().slice(0, 10).replaceAll("-", "");
  return `${prefix}-${date}-${id.slice(-6).toUpperCase()}`;
}

function normalize(value: string, label: string, max: number) {
  const trimmed = value.trim();
  if (!trimmed) throw new ConvexError(`${label} is required.`);
  return trimmed.slice(0, max);
}

function publicServiceProjection(service: Doc<"justice_services"> | null) {
  if (!service) return null;
  if ("visibility" in service && service.visibility === "confidential") {
    return {
      _id: service._id,
      name: "Restricted service",
      servicePointType: service.servicePointType,
      region: undefined,
      district: undefined,
      currentIntakeState: service.currentIntakeState,
      visibility: service.visibility,
    };
  }
  return {
    _id: service._id,
    name: service.name,
    organizationName: service.organizationName,
    servicePointType: service.servicePointType,
    region: service.region,
    district: service.district,
    currentIntakeState: service.currentIntakeState,
    visibility: service.visibility,
  };
}

function workerServiceProjection(service: Doc<"justice_services"> | null) {
  if (!service) return null;
  return {
    _id: service._id,
    name: service.name,
    organizationName: service.organizationName,
    servicePointType: service.servicePointType,
    classification: service.classification,
    visibility: service.visibility,
    verificationStatus: service.verificationStatus,
    region: service.region,
    district: service.district,
    council: service.council,
    ward: service.ward,
    physicalLocation: service.visibility === "confidential" ? undefined : service.physicalLocation,
    serviceCoverageRegions: service.serviceCoverageRegions,
    issueCategories: service.issueCategories,
    serviceTypes: service.serviceTypes,
    jurisdiction: service.jurisdiction,
    referralCapability: service.referralCapability,
    openingHours: service.openingHours,
    appointmentRequired: service.appointmentRequired,
    remoteSupport: service.remoteSupport,
    phoneSupport: service.phoneSupport,
    phone: service.visibility === "confidential" ? undefined : service.phone,
    currentIntakeState: service.currentIntakeState,
    capacity: service.capacity,
    emergencyCapability: service.emergencyCapability,
    languages: service.languages,
    disabilityAccess: service.disabilityAccess,
    privacyAvailable: service.privacyAvailable,
    genderSensitive: service.genderSensitive,
  };
}

function referralLinkProjection(referral: Doc<"referrals"> | null) {
  if (!referral) return null;
  return {
    _id: referral._id,
    publicId: referral.publicId,
    status: referral.status,
    createdAt: referral.createdAt,
  };
}

async function addReferralEvent(
  ctx: Parameters<typeof writeAudit>[0],
  args: {
    referralId: Parameters<typeof ctx.db.get<"referrals">>[0];
    caseId: Parameters<typeof ctx.db.get<"cases">>[0];
    actorId: Parameters<typeof ctx.db.get<"users">>[0];
    type: string;
    publicLabelKey?: string;
    note?: string;
    metadata?: Record<string, unknown>;
  },
) {
  await ctx.db.insert("referral_events", {
    ...args,
    occurredAt: Date.now(),
  });
}

export const generateConsentUploadUrl = mutation({
  args: { caseId: v.id("cases") },
  handler: async (ctx, args) => {
    const { user } = await requireCaseWorker(ctx, args.caseId);
    const uploadUrl = await issueManagedUpload(ctx, user._id, "referral_consent", args.caseId);
    await writeAudit(ctx, user._id, "referral.consent_upload_url_generated", "case", args.caseId, {
      caseId: args.caseId,
      changedFieldNames: ["consentEvidenceStorageId"],
    });
    return uploadUrl;
  },
});

export const listForCase = query({
  args: { caseId: v.id("cases") },
  handler: async (ctx, args) => {
    const access = await requireCaseAccess(ctx, args.caseId);
    const roles = await getActorRoleSet(ctx, access.user._id);
    const isBeneficiary = access.caseRecord.beneficiaryId === access.user._id;
    const canSeeOperationalDetails = !isBeneficiary || roles.has("admin") || roles.has("staff") || roles.has("supervisor") || roles.has("safeguarding_officer");
    const referrals = await ctx.db
      .query("referrals")
      .withIndex("by_case", (q) => q.eq("caseId", args.caseId))
      .collect();
    const visibleReferrals = referrals.filter((referral) => referral.status !== "awaiting_beneficiary_consent" || referral.createdBy === access.user._id || isBeneficiary || roles.has("admin") || roles.has("staff") || roles.has("supervisor") || roles.has("safeguarding_officer"));
    return await Promise.all(visibleReferrals.map(async (referral) => {
      const [destinationService, destinationUser, sourceService, parentReferral, onwardReferral, consent, events] = await Promise.all([
        ctx.db.get(referral.destinationServiceId),
        referral.destinationUserId ? ctx.db.get(referral.destinationUserId) : null,
        referral.sourceServiceId ? ctx.db.get(referral.sourceServiceId) : null,
        referral.parentReferralId ? ctx.db.get(referral.parentReferralId) : null,
        referral.onwardReferralId ? ctx.db.get(referral.onwardReferralId) : null,
        referral.consentId ? ctx.db.get(referral.consentId) : null,
        ctx.db
        .query("referral_events")
        .withIndex("by_referral_time", (q) => q.eq("referralId", referral._id))
        .collect(),
      ]);
      return {
        _id: referral._id,
        _creationTime: referral._creationTime,
        publicId: referral.publicId,
        caseId: referral.caseId,
        requestId: referral.requestId,
        status: referral.status,
        reason: referral.reason,
        informationShared: referral.informationShared,
        consentCollectedAt: referral.consentCollectedAt,
        declineReason: referral.status === "declined" || canSeeOperationalDetails ? referral.declineReason : undefined,
        finalDisposition: referral.finalDisposition,
        createdAt: referral.createdAt,
        updatedAt: referral.updatedAt,
        closedAt: referral.closedAt,
        destinationService: canSeeOperationalDetails ? workerServiceProjection(destinationService) : publicServiceProjection(destinationService),
        sourceService: canSeeOperationalDetails ? workerServiceProjection(sourceService) : publicServiceProjection(sourceService),
        destinationUser: canSeeOperationalDetails && destinationUser ? {
          _id: destinationUser._id,
          name: destinationUser.name,
          role: destinationUser.role,
        } : null,
        parentReferral: referralLinkProjection(parentReferral),
        onwardReferral: referralLinkProjection(onwardReferral),
        consent: consent ? {
          _id: consent._id,
          granted: consent.granted,
          method: consent.method,
          reviewStatus: consent.reviewStatus,
          recordedAt: consent.recordedAt,
          informationShared: consent.informationShared,
        } : null,
        events: events.map((event) => ({
          _id: event._id,
          type: event.type,
          publicLabelKey: event.publicLabelKey,
          note: canSeeOperationalDetails ? event.note : undefined,
          occurredAt: event.occurredAt,
        })),
      };
    }));
  },
});

export const staffQueue = query({
  args: { status: v.optional(referralStatus) },
  handler: async (ctx, args) => {
    await requireAnyRole(ctx, ["admin", "staff", "supervisor"]);
    const records = args.status
      ? await ctx.db.query("referrals").withIndex("by_status", (q) => q.eq("status", args.status!)).collect()
      : await ctx.db.query("referrals").order("desc").take(100);
    return await Promise.all(records.map(async (referral) => {
      const consent = referral.consentId ? await ctx.db.get(referral.consentId) : null;
      const evidence = await consentEvidenceDelivery(ctx, consent);
      const destinationService = await ctx.db.get(referral.destinationServiceId);
      const destinationOrganisation = destinationService?.organizationId ? await ctx.db.get(destinationService.organizationId) : null;
      return {
        referral,
        case: await ctx.db.get(referral.caseId),
        beneficiary: await ctx.db.get(referral.beneficiaryId),
        destinationService,
        destinationUnavailable: !destinationService?.active || destinationService.verificationStatus !== "verified" || isReferralOrganisationBlocked(destinationOrganisation?.verificationStatus),
        destinationUser: referral.destinationUserId ? await ctx.db.get(referral.destinationUserId) : null,
        parentReferral: referral.parentReferralId ? await ctx.db.get(referral.parentReferralId) : null,
        onwardReferral: referral.onwardReferralId ? await ctx.db.get(referral.onwardReferralId) : null,
        consent,
        consentEvidenceUrl: evidence.url,
        consentEvidenceDownload: evidence.download,
      };
    }));
  },
});

export const getForStaff = query({
  args: { referralId: v.id("referrals") },
  handler: async (ctx, args) => {
    await requireAnyRole(ctx, ["admin", "staff", "supervisor"]);
    const referral = await ctx.db.get(args.referralId);
    if (!referral) return null;
    const consent = referral.consentId ? await ctx.db.get(referral.consentId) : null;
    const evidence = await consentEvidenceDelivery(ctx, consent);
    const destinationService = await ctx.db.get(referral.destinationServiceId);
    const destinationOrganisation = destinationService?.organizationId ? await ctx.db.get(destinationService.organizationId) : null;
    return {
      referral,
      case: await ctx.db.get(referral.caseId),
      beneficiary: await ctx.db.get(referral.beneficiaryId),
      destinationService,
      destinationUnavailable: !destinationService?.active || destinationService.verificationStatus !== "verified" || isReferralOrganisationBlocked(destinationOrganisation?.verificationStatus),
      destinationUser: referral.destinationUserId ? await ctx.db.get(referral.destinationUserId) : null,
      consent,
      consentEvidenceUrl: evidence.url,
      consentEvidenceDownload: evidence.download,
      events: await ctx.db.query("referral_events").withIndex("by_referral_time", (q) => q.eq("referralId", referral._id)).collect(),
    };
  },
});

export const staffConsentEvidenceQueue = query({
  args: { status: v.optional(consentReviewStatus) },
  handler: async (ctx, args) => {
    await requireAnyRole(ctx, ["admin", "staff", "supervisor"]);
    const status = args.status ?? "pending_review";
    const consents = await ctx.db
      .query("consents")
      .withIndex("by_type_review", (q) => q.eq("type", "referral").eq("reviewStatus", status))
      .order("desc")
      .take(100);
    return await Promise.all(consents.filter((consent) => Boolean(consent.evidenceStorageId)).map(async (consent) => {
      const referral = consent.relatedReferralId ? await ctx.db.get(consent.relatedReferralId) : null;
      return {
        consent,
        referral,
        case: consent.relatedCaseId ? await ctx.db.get(consent.relatedCaseId) : null,
        beneficiary: await ctx.db.get(consent.userId),
        destinationService: consent.destinationServiceId ? await ctx.db.get(consent.destinationServiceId) : null,
        recordedBy: consent.recordedBy ? await ctx.db.get(consent.recordedBy) : null,
        ...(await consentEvidenceDelivery(ctx, consent)),
      };
    }));
  },
});

export const myDestinationQueue = query({
  args: { status: v.optional(referralStatus) },
  handler: async (ctx, args) => {
    const { user, assignments } = await requireAnyRole(ctx, ["paralegal", "provider_staff"]);
    const statuses = args.status ? [args.status] : destinationOpenStatuses;
    const records = (await Promise.all(statuses.map((status) =>
      ctx.db
        .query("referrals")
        .withIndex("by_destination_user_status", (q) => q.eq("destinationUserId", user._id).eq("status", status))
        .collect(),
    ))).flat();

    const visible = await Promise.all(records.filter((referral) => referral.status !== "awaiting_beneficiary_consent").map(async (referral) => {
      const consent = referral.consentId ? await ctx.db.get(referral.consentId) : null;
      if (!consent?.granted) return null;
      const destinationService = await ctx.db.get(referral.destinationServiceId);
      if (!destinationScopeValid(destinationService, assignments)) return null;
      const destinationOrganisation = destinationService?.organizationId ? await ctx.db.get(destinationService.organizationId) : null;
      if (isReferralOrganisationBlocked(destinationOrganisation?.verificationStatus)) return null;
      return {
        referral,
        ...await destinationCaseSummary(ctx, referral.caseId),
        destinationService,
        onwardReferral: referral.onwardReferralId ? await ctx.db.get(referral.onwardReferralId) : null,
        consent: referral.consentId ? await ctx.db.get(referral.consentId) : null,
        events: await ctx.db.query("referral_events").withIndex("by_referral_time", (q) => q.eq("referralId", referral._id)).collect(),
      };
    }));
    return visible.filter((item) => item !== null);
  },
});

/** Destination access includes history; status alone never grants access. */
export const getForDestination = query({
  args: { referralId: v.id("referrals") },
  handler: async (ctx, args) => {
    const { user, assignments } = await requireAnyRole(ctx, ["paralegal", "provider_staff"]);
    const referral = await ctx.db.get(args.referralId);
    if (!referral || referral.destinationUserId !== user._id || referral.status === "awaiting_beneficiary_consent") return null;
    const consent = referral.consentId ? await ctx.db.get(referral.consentId) : null;
    if (!consent?.granted) return null;
    const destinationService = await ctx.db.get(referral.destinationServiceId);
    if (!destinationScopeValid(destinationService, assignments)) return null;
    const organization = destinationService?.organizationId ? await ctx.db.get(destinationService.organizationId) : null;
    if (isReferralOrganisationBlocked(organization?.verificationStatus)) return null;
    return { referral, ...await destinationCaseSummary(ctx, referral.caseId), destinationService,
      onwardReferral: referral.onwardReferralId ? await ctx.db.get(referral.onwardReferralId) : null,
      consent: referral.consentId ? await ctx.db.get(referral.consentId) : null,
      events: await ctx.db.query("referral_events").withIndex("by_referral_time", q => q.eq("referralId", referral._id)).collect() };
  },
});

export const reviewConsentEvidence = mutation({
  args: {
    consentId: v.id("consents"),
    status: consentReviewStatus,
    reviewNotes: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAnyRole(ctx, ["admin", "staff", "supervisor"]);
    const consent = await ctx.db.get(args.consentId);
    if (!consent || consent.type !== "referral") {
      throw new ConvexError("Referral consent evidence not found.");
    }
    if (!consent.evidenceStorageId) {
      throw new ConvexError("Only uploaded consent evidence can be reviewed here.");
    }
    if (args.status === "pending_review") {
      throw new ConvexError("Choose accepted or rejected.");
    }
    const now = Date.now();
    await ctx.db.patch(consent._id, {
      reviewStatus: args.status,
      reviewedBy: user._id,
      reviewedAt: now,
      reviewNotes: args.reviewNotes?.trim().slice(0, 1000),
    });
    await writeAudit(ctx, user._id, "referral.consent_evidence_reviewed", "consent", consent._id, {
      caseId: consent.relatedCaseId,
      referralId: consent.relatedReferralId,
      changedFieldNames: ["reviewStatus", "reviewNotes"],
      from: consent.reviewStatus,
      to: args.status,
    });
    if (consent.relatedReferralId && consent.relatedCaseId) {
      await addReferralEvent(ctx, {
        referralId: consent.relatedReferralId,
        caseId: consent.relatedCaseId,
        actorId: user._id,
        type: `consent_evidence_${args.status}`,
        publicLabelKey: "case.timeline.consentEvidenceReviewed",
        metadata: { consentId: consent._id, reviewStatus: args.status },
      });
    }
    return { status: args.status };
  },
});

export const expireConsentEvidenceRetention = internalMutation({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    const now = Date.now();
    const limit = Math.min(Math.max(Math.trunc(args.limit ?? CONSENT_RETENTION_BATCH_LIMIT), 1), 250);
    const consents = await ctx.db
      .query("consents")
      .withIndex("by_type_retention", (q) => q.eq("type", "referral").eq("retentionStatus", "active").lte("retentionUntil", now))
      .take(limit);
    for (const consent of consents) {
      await ctx.db.patch(consent._id, {
        retentionStatus: "expired",
      });
      if (consent.recordedBy) {
        await writeAudit(ctx, consent.recordedBy, "referral.consent_evidence_retention_expired", "consent", consent._id, {
          caseId: consent.relatedCaseId,
          referralId: consent.relatedReferralId,
          changedFieldNames: ["retentionStatus"],
          from: "active",
          to: "expired",
        });
      }
    }
    return { expiredCount: consents.length };
  },
});

/** Referral options are case scoped; synthetic services never appear in the public directory. */
export const destinations = query({
  args: { caseId: v.id("cases"), parentReferralId: v.optional(v.id("referrals")) },
  handler: async (ctx, args) => {
    const actor = args.parentReferralId ? await requireAnyRole(ctx, ["paralegal", "provider_staff"]) : await requireCaseWorker(ctx, args.caseId);
    if (args.parentReferralId) {
      const parent = await ctx.db.get(args.parentReferralId);
      if (!parent || parent.caseId !== args.caseId || parent.destinationUserId !== actor.user._id || !["accepted", "scheduled", "service_delivered"].includes(parent.status)) throw new ConvexError("Onward referral access is unavailable.");
      const source = await ctx.db.get(parent.destinationServiceId);
      const consent = parent.consentId ? await ctx.db.get(parent.consentId) : null;
      const organisation = source?.organizationId ? await ctx.db.get(source.organizationId) : null;
      const assignments = await ctx.db.query("role_assignments").withIndex("by_user_status", q => q.eq("userId", actor.user._id).eq("status", "active")).collect();
      if (!destinationScopeValid(source, assignments) || !consent?.granted || isReferralOrganisationBlocked(organisation?.verificationStatus)) throw new ConvexError("Onward referral access is unavailable.");
    }
    const qa = process.env.CONVEX_SITE_URL === "https://joyous-spaniel-5.convex.site" && actor.user.email.startsWith("haki-qa-") && actor.user.email.endsWith("+clerk_test@example.com");
    const services = await ctx.db.query("justice_services").withIndex("by_active_visibility", q => q.eq("active", true).eq("visibility", "public")).collect();
    return services.filter(service => service.verificationStatus === "verified" && service.referralCapability && service.servicePointType !== "safe_house" && (!service.nextReviewAt || service.nextReviewAt > Date.now()) && (!service.syntheticDevelopmentFixture || qa)).map(service => ({ _id: service._id, name: service.name, district: service.district, referralCapability: service.referralCapability }));
  },
});

export const destinationProviders = query({
  args: { caseId: v.id("cases"), destinationServiceId: v.id("justice_services"), parentReferralId: v.optional(v.id("referrals")) },
  handler: async (ctx, args) => {
    if (args.parentReferralId) {
      const { user, assignments } = await requireAnyRole(ctx, ["paralegal", "provider_staff"]);
      const parent = await ctx.db.get(args.parentReferralId);
      if (!parent || parent.caseId !== args.caseId || parent.destinationUserId !== user._id || !["accepted", "scheduled", "service_delivered"].includes(parent.status)) throw new ConvexError("Onward referral access is unavailable.");
      const source = await ctx.db.get(parent.destinationServiceId);
      const consent = parent.consentId ? await ctx.db.get(parent.consentId) : null;
      const sourceOrganisation = source?.organizationId ? await ctx.db.get(source.organizationId) : null;
      if (isReferralOrganisationBlocked(sourceOrganisation?.verificationStatus) || !destinationScopeValid(source, assignments) || !consent?.granted) throw new ConvexError("Onward referral access is unavailable.");
    } else await requireCaseWorker(ctx, args.caseId);
    const service = await ctx.db.get(args.destinationServiceId);
    if (!service?.organizationId || !service.active || service.verificationStatus !== "verified" || service.visibility !== "public" || !service.referralCapability) return [];
    const assignments = await ctx.db.query("role_assignments").filter(q => q.and(q.eq(q.field("organizationId"), service.organizationId), q.eq(q.field("status"), "active"))).collect();
    const ids = [...new Set(assignments.filter(item => ["paralegal", "provider_staff"].includes(item.role)).map(item => item.userId))];
    const users = await Promise.all(ids.map(id => ctx.db.get(id)));
    return users.filter(user => user && !user.isDeleted).map(user => ({ _id: user!._id, name: user!.name }));
  },
});

export const createForCase = mutation({
  args: {
    caseId: v.id("cases"),
    clientActionId: v.optional(v.string()),
    requestId: v.optional(v.id("legal_help_requests")),
    sourceServiceId: v.optional(v.id("justice_services")),
    destinationServiceId: v.id("justice_services"),
    destinationUserId: v.optional(v.id("users")),
    reason: v.string(),
    informationShared: v.array(v.string()),
    consentMethod: v.optional(consentMethod),
    consentStatement: v.optional(v.string()),
    consentEvidenceNote: v.optional(v.string()),
    consentEvidenceStorageId: v.optional(v.id("_storage")),
    consentEvidenceFileName: v.optional(v.string()),
    consentEvidenceFileType: v.optional(v.string()),
    consentEvidenceFileSize: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { user, caseRecord } = await requireCaseWorker(ctx, args.caseId);
    const clientActionId = args.clientActionId?.trim();
    if (clientActionId && (clientActionId.length > 100 || !/^[A-Za-z0-9:_-]+$/.test(clientActionId))) throw new ConvexError("Invalid referral action identity.");
    if (clientActionId) {
      const prior = await ctx.db.query("referrals").withIndex("by_case", q => q.eq("caseId",args.caseId))
        .filter(q => q.eq(q.field("createdBy"),user._id)).filter(q => q.eq(q.field("clientActionId"),clientActionId)).unique();
      if (prior) {
        if (prior.destinationServiceId !== args.destinationServiceId || prior.destinationUserId !== args.destinationUserId || prior.reason !== args.reason.trim() || JSON.stringify(prior.informationShared) !== JSON.stringify(args.informationShared.map(item=>item.trim())) || prior.requestId !== args.requestId || prior.sourceServiceId !== args.sourceServiceId) throw new ConvexError("Referral retry must match the original request.");
        return { referralId:prior._id,publicId:prior.publicId,consentId:prior.consentId };
      }
    }
    if (["resolved", "closed_unresolved", "closed"].includes(caseRecord.status)) throw new ConvexError("A referral cannot be created after a case outcome or closure.");
    if (args.consentEvidenceStorageId) await requireCleanOwnedUpload(ctx, args.consentEvidenceStorageId, user._id, "referral_consent", args.caseId);
    const destination = await ctx.db.get(args.destinationServiceId);
    if (!destination || !destination.active || destination.verificationStatus !== "verified") {
      throw new ConvexError("Referral destination must be an active verified service.");
    }
    if (destination.visibility !== "public") {
      throw new ConvexError("Non-public services require a safeguarding-specific referral workflow.");
    }
    if (!destination.referralCapability) {
      throw new ConvexError("Destination is not configured to receive referrals.");
    }
    // Recheck AI destination readiness in the committing transaction, after the review step.
    if (clientActionId?.startsWith("saada:")) {
      const organisation = destination.organizationId ? await ctx.db.get(destination.organizationId) : null;
      if (destination.servicePointType === "safe_house" || !hasCurrentServiceReview(destination.nextReviewAt, Date.now()) || !organisation || organisation.verificationStatus !== "verified" || organisation.referralAgreementStatus !== "active" || !organisation.safeguardingReady || !organisation.dataSharingAgreementVersion?.trim()) throw new ConvexError("This destination is no longer ready for AI referrals.");
      const qa = process.env.CONVEX_SITE_URL === "https://joyous-spaniel-5.convex.site" && user.email.startsWith("haki-qa-") && user.email.endsWith("+clerk_test@example.com");
      if (destination.syntheticDevelopmentFixture && !qa) throw new ConvexError("Development service unavailable.");
    }
    const existingProposals = await ctx.db.query("referrals").withIndex("by_case", (q) => q.eq("caseId", args.caseId)).collect();
    if (existingProposals.some((item) => item.destinationServiceId === args.destinationServiceId && item.status === "awaiting_beneficiary_consent")) {
      throw new ConvexError("A referral to this service already awaits the beneficiary's decision.");
    }
    if (args.destinationUserId) {
      if (!destination.organizationId) throw new ConvexError("The destination must have an organisation before a provider can be selected.");
      const memberships = await ctx.db.query("role_assignments").withIndex("by_user_status", q => q.eq("userId", args.destinationUserId!).eq("status", "active")).collect();
      if (!memberships.some(item => item.organizationId === destination.organizationId && ["paralegal", "provider_staff"].includes(item.role))) throw new ConvexError("Select a provider from the destination organisation.");
      const destinationUser = await ctx.db.get(args.destinationUserId);
      if (!destinationUser || destinationUser.isDeleted) {
        throw new ConvexError("Destination provider account is unavailable.");
      }
      const roles = await getActiveRoles(ctx, destinationUser._id);
      if (!roles.includes("paralegal") && !roles.includes("provider_staff")) {
        throw new ConvexError("Destination user must be an active provider or paralegal.");
      }
    }
    const now = Date.now();
    const sourceRequest = await ctx.db.get(caseRecord.sourceRequestId);
    const normalizedInformationShared = args.informationShared.map((item) => normalize(item, "Information shared", 160));
    const selectedConsentMethod = args.consentMethod ?? "documented_verbal";
    if (args.consentEvidenceFileSize && args.consentEvidenceFileSize > MAX_CONSENT_EVIDENCE_BYTES) {
      throw new ConvexError("Consent evidence file must be 10MB or smaller.");
    }
    if (selectedConsentMethod === "signed_document" && !args.consentEvidenceStorageId) {
      throw new ConvexError("Signed document consent requires an uploaded evidence file.");
    }
    if (args.consentEvidenceStorageId) {
      const storedFile = await ctx.db.system.get(args.consentEvidenceStorageId);
      if (!storedFile) {
        throw new ConvexError("Uploaded consent evidence file was not found.");
      }
    }
    const consentRecordId = await ctx.db.insert("consents", {
      userId: caseRecord.beneficiaryId,
      type: "referral",
      version: "2026-09-referral-consent-v1",
      granted: false,
      locale: sourceRequest?.locale ?? "en",
      method: selectedConsentMethod,
      statement: normalize(
        args.consentStatement ?? "Beneficiary consented to share minimum necessary information for this referral.",
        "Consent statement",
        1200,
      ),
      evidenceNote: args.consentEvidenceNote?.trim().slice(0, 1200),
      evidenceStorageId: args.consentEvidenceStorageId,
      evidenceFileName: args.consentEvidenceFileName?.trim().slice(0, 180),
      evidenceFileType: args.consentEvidenceFileType?.trim().slice(0, 120),
      evidenceFileSize: args.consentEvidenceFileSize,
      retentionUntil: now + CONSENT_EVIDENCE_RETENTION_YEARS * 365 * 24 * 60 * 60 * 1000,
      retentionStatus: "active",
      reviewStatus: "pending_review",
      informationShared: normalizedInformationShared,
      relatedCaseId: args.caseId,
      destinationServiceId: args.destinationServiceId,
      recordedBy: user._id,
      recordedAt: now,
    });
    const referralId = await ctx.db.insert("referrals", {
      publicId: "pending",
      caseId: args.caseId,
      requestId: args.requestId,
      sourceServiceId: args.sourceServiceId,
      destinationServiceId: args.destinationServiceId,
      destinationUserId: args.destinationUserId,
      parentReferralId: undefined,
      createdBy: user._id,
      ...(clientActionId ? {clientActionId} : {}),
      beneficiaryId: caseRecord.beneficiaryId,
      reason: normalize(args.reason, "Referral reason", 2000),
      informationShared: normalizedInformationShared,
      consentId: consentRecordId,
      status: "awaiting_beneficiary_consent",
      createdAt: now,
      updatedAt: now,
    });
    const publicId = publicReference("HYR", referralId, now);
    await ctx.db.patch(consentRecordId, { relatedReferralId: referralId });
    await ctx.db.patch(referralId, { publicId });
    await addReferralEvent(ctx, {
      referralId,
      caseId: args.caseId,
      actorId: user._id,
      type: "referral_consent_requested",
      publicLabelKey: "case.timeline.referralCreated",
      metadata: { destinationServiceId: args.destinationServiceId, destinationUserId: args.destinationUserId, consentId: consentRecordId, informationShared: normalizedInformationShared },
    });
    await ctx.db.insert("case_events", {
      caseId: args.caseId,
      actorId: user._id,
      type: "referral_consent_requested",
      audience: "all",
      publicLabelKey: "case.timeline.referralCreated",
      metadata: { referralId, destinationServiceId: args.destinationServiceId, destinationUserId: args.destinationUserId, consentId: consentRecordId },
      occurredAt: now,
    });
    await createNotification(ctx, {
      userId: caseRecord.beneficiaryId,
      type: "referral.consent_requested",
      titleKey: "notifications.update.title",
      bodyKey: "notifications.referralConsentRequested.body",
      resourceType: "case",
      resourceId: args.caseId,
    });
    await writeAudit(ctx, user._id, "referral.consent_requested", "referral", referralId, {
      caseId: args.caseId,
      destinationServiceId: args.destinationServiceId,
      destinationUserId: args.destinationUserId,
      consentId: consentRecordId,
      changedFieldNames: ["status", "informationShared", "consentId"],
    });
    return { referralId, publicId, consentId: consentRecordId };
  },
});

export const decideBeneficiaryConsent = mutation({
  args: { referralId: v.id("referrals"), decision: v.union(v.literal("approved"), v.literal("declined")) },
  handler: async (ctx, args) => {
    const { user } = await requireAuthenticatedUser(ctx);
    const referral = await ctx.db.get(args.referralId);
    if (!referral || referral.beneficiaryId !== user._id) throw new ConvexError("Referral access denied.");
    if (referral.status !== "awaiting_beneficiary_consent") throw new ConvexError("This referral no longer awaits your decision.");
    const consent = referral.consentId ? await ctx.db.get(referral.consentId) : null;
    if (!consent || consent.userId !== user._id || consent.relatedReferralId !== referral._id) throw new ConvexError("Consent record is unavailable.");
    const destination = await ctx.db.get(referral.destinationServiceId);
    if (args.decision === "approved" && (!destination || !destination.active || destination.verificationStatus !== "verified" || destination.visibility !== "public" || !destination.referralCapability)) {
      throw new ConvexError("This service is no longer available for referral. Ask LSF for another option.");
    }
    const parent = referral.parentReferralId ? await ctx.db.get(referral.parentReferralId) : null;
    if (args.decision === "approved" && referral.parentReferralId && (!parent || parent.onwardReferralId || !["accepted", "scheduled", "service_delivered"].includes(parent.status))) {
      throw new ConvexError("The previous referral has changed. Ask LSF to review the proposed onward referral.");
    }
    const now = Date.now();
    const approved = args.decision === "approved";
    await ctx.db.patch(consent._id, {
      granted: approved,
      method: "in_app",
      statement: consent.locale === "sw"
        ? approved
          ? "Nimekagua mtoa huduma aliyetajwa na taarifa zitakazoshirikiwa; ninakubali rufaa hii."
          : "Nimekagua mtoa huduma aliyetajwa na taarifa zitakazoshirikiwa; sikubali rufaa hii."
        : approved
          ? "I reviewed the named destination and listed information and agree to this referral."
          : "I reviewed the named destination and listed information and declined this referral.",
      recordedBy: user._id,
      recordedAt: now,
      reviewStatus: consent.evidenceStorageId ? consent.reviewStatus : approved ? "accepted" : "rejected",
    });
    await ctx.db.patch(referral._id, {
      status: approved ? "created" : "declined",
      consentCollectedAt: approved ? now : undefined,
      declineReason: approved ? undefined : "Beneficiary declined information sharing",
      updatedAt: now,
    });
    const caseRecord = await ctx.db.get(referral.caseId);
    if (approved && caseRecord && ["under_review", "assignment_pending", "assigned", "assistance_underway"].includes(caseRecord.status)) {
      assertCaseTransition(caseRecord.status, "referred");
      await ctx.db.patch(caseRecord._id, { status: "referred", version: caseRecord.version + 1, updatedAt: now });
    }
    if (approved && parent) {
      await ctx.db.patch(parent._id, { status: "referred_onward", onwardReferralId: referral._id, updatedAt: now });
    }
    await addReferralEvent(ctx, {
      referralId: referral._id, caseId: referral.caseId, actorId: user._id,
      type: approved ? "referral_consent_approved" : "referral_consent_declined",
      publicLabelKey: approved ? "case.timeline.referralCreated" : "case.timeline.referralDeclined",
      metadata: { decision: args.decision },
    });
    await ctx.db.insert("case_events", {
      caseId: referral.caseId, actorId: user._id,
      type: approved ? "referral_consent_approved" : "referral_consent_declined",
      audience: "all", publicLabelKey: approved ? "case.timeline.referralCreated" : "case.timeline.referralDeclined",
      metadata: { referralId: referral._id }, occurredAt: now,
    });
    if (approved && referral.destinationUserId) {
      await createNotification(ctx, { userId: referral.destinationUserId, type: "referral.created", titleKey: "notifications.update.title", bodyKey: "notifications.referralCreated.body", resourceType: "referral", resourceId: referral._id });
    }
    await createNotification(ctx, { userId: referral.createdBy, type: "referral.updated", titleKey: "notifications.update.title", bodyKey: "notifications.referralUpdated.body", resourceType: parent ? "referral" : "case", resourceId: parent ? parent._id : referral.caseId });
    await writeAudit(ctx, user._id, approved ? "referral.consent_approved" : "referral.consent_declined", "referral", referral._id, { caseId: referral.caseId, destinationServiceId: referral.destinationServiceId, changedFieldNames: ["status", "consentCollectedAt"] });
    return { status: approved ? "created" as const : "declined" as const };
  },
});

export const createOnwardReferral = mutation({
  args: {
    parentReferralId: v.id("referrals"),
    destinationServiceId: v.id("justice_services"),
    destinationUserId: v.optional(v.id("users")),
    reason: v.string(),
    informationShared: v.array(v.string()),
    consentMethod: v.optional(consentMethod),
    consentStatement: v.optional(v.string()),
    consentEvidenceNote: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const actor = await requireAnyRole(ctx, ["admin", "staff", "supervisor", "paralegal", "provider_staff"]);
    const roles = new Set([actor.user.role, ...actor.assignments.map((assignment) => assignment.role)]);
    const isStaff = roles.has("admin") || roles.has("staff") || roles.has("supervisor");
    const parent = await ctx.db.get(args.parentReferralId);
    if (!parent) throw new ConvexError("Parent referral not found.");
    if (!isStaff && parent.destinationUserId !== actor.user._id) {
      throw new ConvexError("Only the assigned destination provider can create an onward referral.");
    }
    if (!isStaff) {
      const source = await ctx.db.get(parent.destinationServiceId);
      const consent = parent.consentId ? await ctx.db.get(parent.consentId) : null;
      if (!destinationScopeValid(source, actor.assignments) || !consent?.granted) throw new ConvexError("Onward referral access is no longer active.");
      const organisation = source?.organizationId ? await ctx.db.get(source.organizationId) : null;
      if (isReferralOrganisationBlocked(organisation?.verificationStatus)) throw new ConvexError("The source organisation cannot refer onward.");
    }
    if (!["accepted", "scheduled", "service_delivered"].includes(parent.status)) {
      throw new ConvexError("Only accepted, scheduled, or delivered referrals can be referred onward.");
    }
    if (parent.onwardReferralId) {
      throw new ConvexError("This referral already has an onward referral.");
    }
    const pendingOnward = await ctx.db.query("referrals").withIndex("by_parent", (q) => q.eq("parentReferralId", parent._id)).collect();
    if (pendingOnward.some((item) => item.status === "awaiting_beneficiary_consent")) {
      throw new ConvexError("An onward referral is already awaiting beneficiary consent.");
    }
    const destination = await ctx.db.get(args.destinationServiceId);
    if (!destination || !destination.active || destination.verificationStatus !== "verified") {
      throw new ConvexError("Onward destination must be an active verified service.");
    }
    if (destination.visibility !== "public") {
      throw new ConvexError("Non-public services require a safeguarding-specific referral workflow.");
    }
    if (!destination.referralCapability) {
      throw new ConvexError("Destination is not configured to receive referrals.");
    }
    if (args.destinationUserId) {
      if (!destination.organizationId) throw new ConvexError("The destination must have an organisation before a provider can be selected.");
      const memberships = await ctx.db.query("role_assignments").withIndex("by_user_status", q => q.eq("userId", args.destinationUserId!).eq("status", "active")).collect();
      if (!memberships.some(item => item.organizationId === destination.organizationId && ["paralegal", "provider_staff"].includes(item.role))) throw new ConvexError("Select a provider from the destination organisation.");
      const destinationUser = await ctx.db.get(args.destinationUserId);
      if (!destinationUser || destinationUser.isDeleted) {
        throw new ConvexError("Destination provider account is unavailable.");
      }
      const destinationRoles = await getActiveRoles(ctx, destinationUser._id);
      if (!destinationRoles.includes("paralegal") && !destinationRoles.includes("provider_staff")) {
        throw new ConvexError("Destination user must be an active provider or paralegal.");
      }
    }
    const caseRecord = await ctx.db.get(parent.caseId);
    if (!caseRecord) throw new ConvexError("Linked case not found.");
    const sourceRequest = await ctx.db.get(caseRecord.sourceRequestId);
    const now = Date.now();
    const normalizedInformationShared = args.informationShared.map((item) => normalize(item, "Information shared", 160));
    const consentRecordId = await ctx.db.insert("consents", {
      userId: parent.beneficiaryId,
      type: "referral",
      version: "2026-09-referral-onward-consent-v1",
      granted: false,
      locale: sourceRequest?.locale ?? "en",
      method: args.consentMethod ?? "documented_verbal",
      statement: normalize(
        args.consentStatement ?? "Beneficiary consented to onward referral and minimum necessary information sharing.",
        "Consent statement",
        1200,
      ),
      evidenceNote: args.consentEvidenceNote?.trim().slice(0, 1200),
      informationShared: normalizedInformationShared,
      relatedCaseId: parent.caseId,
      destinationServiceId: args.destinationServiceId,
      recordedBy: actor.user._id,
      recordedAt: now,
      retentionStatus: "active",
      reviewStatus: "pending_review",
    });
    const referralId = await ctx.db.insert("referrals", {
      publicId: "pending",
      caseId: parent.caseId,
      requestId: parent.requestId,
      sourceServiceId: parent.destinationServiceId,
      destinationServiceId: args.destinationServiceId,
      destinationUserId: args.destinationUserId,
      parentReferralId: parent._id,
      createdBy: actor.user._id,
      beneficiaryId: parent.beneficiaryId,
      reason: normalize(args.reason, "Onward referral reason", 2000),
      informationShared: normalizedInformationShared,
      consentId: consentRecordId,
      status: "awaiting_beneficiary_consent",
      createdAt: now,
      updatedAt: now,
    });
    const publicId = publicReference("HYR", referralId, now);
    await ctx.db.patch(consentRecordId, { relatedReferralId: referralId });
    await ctx.db.patch(referralId, { publicId });
    await addReferralEvent(ctx, {
      referralId: parent._id,
      caseId: parent.caseId,
      actorId: actor.user._id,
      type: "referral_onward_consent_requested",
      publicLabelKey: "case.timeline.referral.referred_onward",
      note: args.reason.trim().slice(0, 1200),
      metadata: { onwardReferralId: referralId, destinationServiceId: args.destinationServiceId },
    });
    await addReferralEvent(ctx, {
      referralId,
      caseId: parent.caseId,
      actorId: actor.user._id,
      type: "referral_consent_requested",
      publicLabelKey: "case.timeline.referralCreated",
      metadata: { parentReferralId: parent._id, sourceServiceId: parent.destinationServiceId, destinationServiceId: args.destinationServiceId, consentId: consentRecordId },
    });
    await ctx.db.insert("case_events", {
      caseId: parent.caseId,
      actorId: actor.user._id,
      type: "referral_onward_consent_requested",
      audience: "all",
      publicLabelKey: "case.timeline.referral.referred_onward",
      metadata: { parentReferralId: parent._id, onwardReferralId: referralId, destinationServiceId: args.destinationServiceId, consentId: consentRecordId },
      occurredAt: now,
    });
    await createNotification(ctx, {
      userId: parent.beneficiaryId,
      type: "referral.consent_requested",
      titleKey: "notifications.update.title",
      bodyKey: "notifications.referralConsentRequested.body",
      resourceType: "case",
      resourceId: parent.caseId,
    });
    await writeAudit(ctx, actor.user._id, "referral.onward_consent_requested", "referral", parent._id, {
      caseId: parent.caseId,
      changedFieldNames: ["status"],
      from: parent.status,
      to: "awaiting_beneficiary_consent",
      proposedOnwardReferralId: referralId,
    });
    return { referralId, publicId, parentReferralId: parent._id, consentId: consentRecordId };
  },
});

export const respondAsDestination = mutation({
  args: {
    referralId: v.id("referrals"),
    status: v.union(
      v.literal("accepted"),
      v.literal("declined"),
      v.literal("scheduled"),
      v.literal("service_delivered"),
      v.literal("returned"),
      v.literal("closed"),
    ),
    expectedUpdatedAt: v.optional(v.number()),
    note: v.optional(v.string()),
    declineReason: v.optional(v.string()),
    finalDisposition: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { user, assignments } = await requireAnyRole(ctx, ["paralegal", "provider_staff"]);
    const referral = await ctx.db.get(args.referralId);
    if (!referral) throw new ConvexError("Referral not found.");
    if (referral.destinationUserId !== user._id) {
      throw new ConvexError("Referral destination access denied.");
    }
    if (args.expectedUpdatedAt !== undefined && args.expectedUpdatedAt !== referral.updatedAt) throw new ConvexError("This referral has changed. Review its latest status before saving.");
    const destinationService = await ctx.db.get(referral.destinationServiceId);
    if (!destinationScopeValid(destinationService, assignments)) throw new ConvexError("Your destination organisation access is no longer active.");
    const consent = referral.consentId ? await ctx.db.get(referral.consentId) : null;
    if (!consent?.granted) throw new ConvexError("Beneficiary approval is required before a destination response.");
    const destinationOrganisation = destinationService?.organizationId ? await ctx.db.get(destinationService.organizationId) : null;
    if (isReferralOrganisationBlocked(destinationOrganisation?.verificationStatus)) {
      throw new ConvexError("This organisation is suspended or retired. LSF must review this referral before further provider action.");
    }
    if (!allowedTransitions[referral.status]?.includes(args.status)) {
      throw new ConvexError(`Referral cannot move from ${referral.status} to ${args.status}.`);
    }
    if (args.status === "declined" && !args.declineReason?.trim() && !args.note?.trim()) {
      throw new ConvexError("Decline reason is required.");
    }
    const now = Date.now();
    await ctx.db.patch(referral._id, {
      status: args.status,
      declineReason: args.status === "declined" ? (args.declineReason?.trim() || args.note?.trim()) : referral.declineReason,
      finalDisposition: args.finalDisposition?.trim(),
      updatedAt: now,
      closedAt: args.status === "closed" ? now : referral.closedAt,
    });
    await addReferralEvent(ctx, {
      referralId: referral._id,
      caseId: referral.caseId,
      actorId: user._id,
      type: `referral_${args.status}`,
      publicLabelKey: `case.timeline.referral.${args.status}`,
      note: args.note?.trim(),
      metadata: { from: referral.status, to: args.status, actor: "destination" },
    });
    await createNotification(ctx, {
      userId: referral.beneficiaryId,
      type: "referral.updated",
      titleKey: "notifications.update.title",
      bodyKey: "notifications.referralCreated.body",
      resourceType: "case",
      resourceId: referral.caseId,
    });
    await writeAudit(ctx, user._id, "referral.destination_status_changed", "referral", referral._id, {
      caseId: referral.caseId,
      changedFieldNames: ["status"],
      from: referral.status,
      to: args.status,
    });
    return { referralId: referral._id, status: args.status };
  },
});

export const updateStatus = mutation({
  args: {
    referralId: v.id("referrals"),
    status: referralStatus,
    note: v.optional(v.string()),
    declineReason: v.optional(v.string()),
    finalDisposition: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const referral = await ctx.db.get(args.referralId);
    if (!referral) throw new ConvexError("Referral not found.");
    const { user } = await requireCaseWorker(ctx, referral.caseId);
    if (!allowedTransitions[referral.status]?.includes(args.status)) {
      throw new ConvexError(`Referral cannot move from ${referral.status} to ${args.status}.`);
    }
    if (args.status === "declined" && !args.declineReason?.trim()) {
      throw new ConvexError("Decline reason is required.");
    }
    const now = Date.now();
    await ctx.db.patch(referral._id, {
      status: args.status,
      declineReason: args.declineReason?.trim(),
      finalDisposition: args.finalDisposition?.trim(),
      updatedAt: now,
      closedAt: args.status === "closed" ? now : referral.closedAt,
    });
    await addReferralEvent(ctx, {
      referralId: referral._id,
      caseId: referral.caseId,
      actorId: user._id,
      type: `referral_${args.status}`,
      publicLabelKey: `case.timeline.referral.${args.status}`,
      note: args.note?.trim(),
      metadata: { from: referral.status, to: args.status },
    });
    await writeAudit(ctx, user._id, "referral.status_changed", "referral", referral._id, {
      caseId: referral.caseId,
      changedFieldNames: ["status"],
      from: referral.status,
      to: args.status,
    });
    return { referralId: referral._id, status: args.status };
  },
});

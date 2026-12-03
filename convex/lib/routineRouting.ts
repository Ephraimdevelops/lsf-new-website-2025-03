import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { getActorRoleSet } from "./hakiYangu";
import { isParalegalReady } from "./paralegalAccess";
import { hasCurrentServiceReview } from "./directoryLifecycle";
import {
  routingFit,
  type RoutingNeed,
  DEFAULT_ROUTING_OFFER_MS,
} from "../../shared/providerRouting";
import { distanceKm, validPoint, type Point } from "./geography";
import { workerMatchingPoint } from "./workerMatching";
import {
  parseHelpContext,
  assertHelpContextMatchesSubmission,
} from "../../shared/confirmedHelpContext";
import { socialTriage } from "./socialTriage";
type Ctx = QueryCtx | MutationCtx;
export function routineRequestHold(request: {
  description?: string;
  desiredHelp?: string;
  urgency?: string;
  issueCategory?: string;
}) {
  const signal = socialTriage(
    [request.description, request.desiredHelp].filter(Boolean).join("\n"),
  );
  if (
    request.urgency === "immediate_safety" ||
    request.issueCategory === "safety" ||
    signal === "urgent_safety" ||
    signal === "sensitive_case"
  )
    return "specialist_support" as const;
  if (signal === "human_request") return "human_requested" as const;
  return null;
}

export function requireRoutineRoutingEnabled() {
  if (process.env.HAKI_ROUTINE_ROUTING_ENABLED !== "true")
    throw new Error(
      "Automatic provider routing is not enabled in this environment.",
    );
}
export async function routingAffiliation(
  ctx: Ctx,
  profile: Pick<Doc<"provider_routing_profiles">, "userId" | "organizationId">,
) {
  const user = await ctx.db.get(profile.userId);
  if (!user || user.isDeleted) return null;
  const roles = await getActorRoleSet(ctx, user._id);
  const professional = await ctx.db
    .query("role_assignments")
    .withIndex("by_user_status", (q) =>
      q.eq("userId", user._id).eq("status", "active"),
    )
    .collect();
  const application = await ctx.db
    .query("paralegal_applications")
    .withIndex("by_email", (q) => q.eq("email", user.email.toLowerCase()))
    .order("desc")
    .first();
  // Public-directory fixtures cannot become real referral recipients merely
  // because their synthetic identity/certificate fields satisfy the setup shape.
  if(application?.syntheticDevelopmentFixture===true)return null;
  if (profile.organizationId) {
    const organization = await ctx.db.get(profile.organizationId);
    if (
      !organization ||
      organization.verificationStatus !== "verified" ||
      organization.referralAgreementStatus !== "active" ||
      !organization.safeguardingReady ||
      !organization.dataSharingAgreementVersion?.trim()
    )
      return null;
    const affiliation = professional.find(
      (a) =>
        a.organizationId === profile.organizationId &&
        (a.role === "provider_staff" || a.role === "paralegal"),
    );
    if (
      !affiliation ||
      !roles.has(affiliation.role) ||
      (affiliation.role === "paralegal" && !isParalegalReady(application))
    )
      return null;
    return {
      user,
      role: affiliation.role as "paralegal" | "provider_staff",
      organizationName: organization.name,
      organizationAgreementVersion: organization.dataSharingAgreementVersion,
    };
  }
  if (
    user.role !== "paralegal" ||
    !roles.has("paralegal") ||
    !isParalegalReady(application) ||
    professional.some(
      (a) =>
        (a.role === "paralegal" || a.role === "provider_staff") &&
        a.organizationId,
    )
  )
    return null;
  return {
    user,
    role: "paralegal" as const,
    organizationName: undefined,
    organizationAgreementVersion: undefined,
  };
}

// Outstanding, unexpired offers reserve capacity. Counting only accepted work
// would allow many requests to race for the same final slot.
export async function routingCapacity(
  ctx: Ctx,
  profile: Pick<
    Doc<"provider_routing_profiles">,
    "userId" | "maxActiveRequests" | "availability"
  >,
  ignoreAssignmentId?: Id<"case_assignments">,
  now = Date.now(),
) {
  const [accepted, offered] = await Promise.all([
    ctx.db
      .query("case_assignments")
      .withIndex("by_assignee_status", (q) =>
        q.eq("assigneeId", profile.userId).eq("status", "accepted"),
      )
      .collect(),
    ctx.db
      .query("case_assignments")
      .withIndex("by_assignee_status", (q) =>
        q.eq("assigneeId", profile.userId).eq("status", "offered"),
      )
      .collect(),
  ]);
  const rows = [
    ...accepted,
    ...offered.filter(
      (a) => (a.expiresAt ?? a.offeredAt + DEFAULT_ROUTING_OFFER_MS) > now,
    ),
  ].filter((a) => a._id !== ignoreAssignmentId);
  const active = await Promise.all(
    rows.map(async (assignment) => {
      const record = await ctx.db.get(assignment.caseId);
      return record &&
        !["resolved", "closed_unresolved", "closed"].includes(record.status)
        ? assignment
        : null;
    }),
  );
  const unique = new Map(
    active
      .filter((a): a is NonNullable<typeof a> => !!a)
      .map((a) => [a.caseId, a]),
  );
  const activeLoad = [...unique.values()].filter(
    (a) => a.status === "accepted",
  ).length;
  const reservedLoad = unique.size - activeLoad;
  const validLimit =
    Number.isInteger(profile.maxActiveRequests) &&
    profile.maxActiveRequests >= 0 &&
    profile.maxActiveRequests <= 50;
  const remainingCapacity = validLimit
    ? Math.max(0, profile.maxActiveRequests - unique.size)
    : 0;
  return {
    activeLoad,
    reservedLoad,
    remainingCapacity,
    canOffer:
      ["accepting", "limited"].includes(profile.availability) &&
      remainingCapacity > 0,
  };
}

export async function approvedRoutingProvider(
  ctx: Ctx,
  profile: Doc<"provider_routing_profiles">,
  need: RoutingNeed,
  options: {
    ignoreAssignmentId?: Id<"case_assignments">;
    origin?: Point;
    now?: number;
  } = {},
) {
  const now = options.now ?? Date.now();
  if (
    profile.status !== "approved" ||
    !profile.reviewedBy ||
    profile.availabilityDeclaredBy !== profile.userId ||
    !profile.availabilityDeclaredAt ||
    profile.availabilityDeclaredAt > now ||
    !profile.reviewExpiresAt ||
    profile.reviewExpiresAt <= now
  )
    return null;
  const fit = routingFit(profile.scope, need);
  if (!fit.eligible) return null;
  const [affiliation, capacity] = await Promise.all([
    routingAffiliation(ctx, profile),
    routingCapacity(ctx, profile, options.ignoreAssignmentId, now),
  ]);
  if (!affiliation || !capacity.canOffer) return null;
  const office = profile.publicMeetingServiceId
    ? await ctx.db.get(profile.publicMeetingServiceId)
    : null;
  const validOffice =
    office &&
    office.active &&
    office.visibility === "public" &&
    office.classification !== "restricted" &&
    office.verificationStatus === "verified" &&
    office.servicePointType !== "safe_house" &&
    (!profile.organizationId ||
      office.organizationId === profile.organizationId) &&
    hasCurrentServiceReview(office.nextReviewAt, now);
  const matchingPoint = options.origin
    ? await workerMatchingPoint(
        ctx,
        profile.userId,
        validOffice ? office._id : undefined,
        now,
      )
    : { point: null, source: "unknown" as const };
  const distance =
    options.origin && matchingPoint.point
      ? distanceKm(options.origin, matchingPoint.point)
      : options.origin && validOffice && validPoint(office)
        ? distanceKm(options.origin, office)
        : null;
  const distanceKind =
    distance === null
      ? ("area_only" as const)
      : matchingPoint.source === "current_location"
        ? ("approximate_live_area" as const)
        : ("straight_line_to_public_office" as const);
  return {
    profileId: profile._id,
    providerId: profile.userId,
    scopeVersion: profile.scopeVersion,
    organizationId: profile.organizationId,
    organizationName: affiliation.organizationName,
    organizationAgreementVersion: affiliation.organizationAgreementVersion,
    name: profile.publicName,
    role: affiliation.role,
    reasons: fit.reasons,
    meetingServiceId: validOffice ? office._id : undefined,
    score: fit.score,
    ...capacity,
    distanceKm: distance === null ? null : matchingPoint.source === "current_location" ? Math.round(distance) : Math.round(distance * 10) / 10,
    distanceKind,
  };
}

// Initial brief access is an offer permission, not accepted case participation.
// Recheck it when rendering an inbox, including changes after notification.
export async function readableRoutineOffer(
  ctx: Ctx,
  assignment: Doc<"case_assignments">,
  userId: Id<"users">,
) {
  if (
    !assignment.routingConsentId ||
    assignment.assigneeId !== userId ||
    assignment.status !== "offered"
  )
    return null;
  const [consent, record] = await Promise.all([
    ctx.db.get(assignment.routingConsentId),
    ctx.db.get(assignment.caseId),
  ]);
  if (
    !consent ||
    consent.status !== "offered" ||
    consent.providerId !== userId ||
    consent.assignmentId !== assignment._id ||
    consent.caseId !== assignment.caseId ||
    consent.organizationId !== assignment.organizationId ||
    consent.expiresAt <= Date.now() ||
    (assignment.expiresAt ?? 0) <= Date.now() ||
    !record ||
    record.creationSource !== "automatic" ||
    record.status !== "assignment_pending"
  )
    return null;
  const [request, profile] = await Promise.all([
    ctx.db.get(consent.requestId),
    ctx.db.get(consent.providerProfileId),
  ]);
  if (
    !request ||
    request.status !== "converted_to_case" ||
    request.ownerId !== consent.ownerId ||
    record.beneficiaryId !== consent.ownerId ||
    record.sourceRequestId !== request._id ||
    !profile ||
    profile.scopeVersion !== consent.scopeVersion ||
    routineRequestHold(request)
  )
    return null;
  let context;
  try {
    context = parseHelpContext(request.intakeContext);
    assertHelpContextMatchesSubmission(context, request);
  } catch {
    return null;
  }
  if (
    context.revision !== consent.contextRevision ||
    context.reviewedRevision !== context.revision
  )
    return null;
  const candidate = await approvedRoutingProvider(
    ctx,
    profile,
    {
      region: request.region ?? "",
      district: request.district ?? "",
      issueCategory: request.issueCategory,
      preferredLanguage: request.preferredLanguage,
      urgency: request.urgency,
      jurisdiction: context.facts.find(
        (f) => f.field === "jurisdiction" && f.confirmed,
      )?.value,
    },
    { ignoreAssignmentId: assignment._id },
  );
  return candidate &&
    candidate.providerId === userId &&
    candidate.organizationId === consent.organizationId &&
    candidate.organizationAgreementVersion ===
      consent.organizationAgreementVersion &&
    candidate.role === assignment.assigneeRole
    ? record
    : null;
}

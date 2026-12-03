import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { mutation, query } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { requireAuthenticatedUser, requireAnyRole } from "./lib/auth";
import { normaliseRoutingScope } from "../shared/providerRouting";
import {
  routingScopeValidator,
  routingAvailabilityValidator,
} from "./lib/providerRoutingValidators";
import { routingAffiliation, routingCapacity } from "./lib/routineRouting";
import { normalizeText } from "./lib/security";
import { writeAudit } from "./lib/hakiYangu";
import { hasCurrentServiceReview } from "./lib/directoryLifecycle";
import {
  currentCoordinator,
  requireCoordinator,
} from "./lib/organizationRouting";
import { enforceRateLimit } from "./lib/rateLimits";

// Self-only setup choices. An organisation name or imported contact is never
// enough to create an assignable identity or claim another person's capacity.
export const setupOptions = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await requireAuthenticatedUser(ctx);
    const assignments = await ctx.db
      .query("role_assignments")
      .withIndex("by_user_status", (q) =>
        q.eq("userId", user._id).eq("status", "active"),
      )
      .collect();
    const profiles = await ctx.db
      .query("provider_routing_profiles")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();
    const contexts: {
      key: string;
      organizationId?: Id<"justice_service_organizations">;
      organizationName?: string;
    }[] = [];
    if (await routingAffiliation(ctx, { userId: user._id }))
      contexts.push({ key: "independent" });
    const seen = new Set<string>();
    for (const assignment of assignments) {
      if (
        !assignment.organizationId ||
        !["paralegal", "provider_staff"].includes(assignment.role) ||
        seen.has(assignment.organizationId)
      )
        continue;
      seen.add(assignment.organizationId);
      const organizationId = ctx.db.normalizeId(
        "justice_service_organizations",
        assignment.organizationId,
      );
      if (!organizationId) continue;
      const affiliation = await routingAffiliation(ctx, {
        userId: user._id,
        organizationId,
      });
      if (affiliation)
        contexts.push({
          key: organizationId,
          organizationId,
          organizationName: affiliation.organizationName,
        });
    }
    return { publicName: user.name, contexts, profiles };
  },
});

export const mine = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await requireAuthenticatedUser(ctx);
    return await ctx.db
      .query("provider_routing_profiles")
      .withIndex("by_user", (q) => q.eq("userId", user._id))
      .collect();
  },
});
export const reviewQueue = query({
  args: {
    paginationOpts: paginationOptsValidator,
    status: v.union(
      v.literal("proposed"),
      v.literal("approved"),
      v.literal("suspended"),
    ),
  },
  handler: async (ctx, args) => {
    await requireAnyRole(ctx, ["admin", "staff", "supervisor"]);
    const result = await ctx.db
      .query("provider_routing_profiles")
      .withIndex("by_status", (q) => q.eq("status", args.status))
      .order("desc")
      .paginate(args.paginationOpts);
    return {
      ...result,
      page: await Promise.all(
        result.page.map(async (profile) => {
          const affiliation = await routingAffiliation(ctx, profile);
          return {
            ...profile,
            professionalCurrent: !!affiliation,
            organizationName: affiliation?.organizationName,
          };
        }),
      ),
    };
  },
});

export const propose = mutation({
  args: {
    profileId: v.optional(v.id("provider_routing_profiles")),
    expectedScopeVersion: v.optional(v.number()),
    userId: v.optional(v.id("users")),
    organizationId: v.optional(v.id("justice_service_organizations")),
    publicName: v.string(),
    scope: routingScopeValidator,
    availability: routingAvailabilityValidator,
    maxActiveRequests: v.number(),
    publicMeetingServiceId: v.optional(v.id("justice_services")),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAuthenticatedUser(ctx);
    const userId = args.userId ?? user._id;
    if (userId !== user._id)
      await requireAnyRole(ctx, ["admin", "staff", "supervisor"]);
    const existing = args.profileId ? await ctx.db.get(args.profileId) : null;
    if (args.profileId && (!existing || existing.userId !== userId))
      throw new ConvexError("Provider profile access denied.");
    if (existing && existing.scopeVersion !== args.expectedScopeVersion)
      throw new ConvexError("Open the latest routing profile before editing.");
    if (
      userId !== user._id &&
      (args.availability !== (existing?.availability ?? "unavailable") ||
        args.maxActiveRequests !== (existing?.maxActiveRequests ?? 0))
    )
      throw new ConvexError(
        "The provider must declare their own availability and active-request limit.",
      );
    const affiliation = await routingAffiliation(ctx, {
      userId,
      organizationId: args.organizationId,
    });
    if (!affiliation)
      throw new ConvexError(
        "Complete verified professional onboarding and current organisation permissions first.",
      );
    const all = await ctx.db
      .query("provider_routing_profiles")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    if (
      all.some(
        (p) =>
          p._id !== existing?._id && p.organizationId === args.organizationId,
      )
    )
      throw new ConvexError(
        "Edit the existing profile for this provider and organisation.",
      );
    if (
      !Number.isInteger(args.maxActiveRequests) ||
      args.maxActiveRequests < 0 ||
      args.maxActiveRequests > 50
    )
      throw new ConvexError("Choose an active-request limit from 0 to 50.");
    const scope = normaliseRoutingScope(args.scope),
      publicName = normalizeText(args.publicName, "Public provider name", 120);
    if (publicName.length < 2)
      throw new ConvexError("Enter the public provider name.");
    if (args.publicMeetingServiceId) {
      const office = await ctx.db.get(args.publicMeetingServiceId);
      if (
        !office ||
        !office.active ||
        office.visibility !== "public" ||
        office.classification === "restricted" ||
        office.verificationStatus !== "verified" ||
        office.servicePointType === "safe_house" ||
        !hasCurrentServiceReview(office.nextReviewAt, Date.now()) ||
        (args.organizationId && office.organizationId !== args.organizationId)
      )
        throw new ConvexError(
          "Choose a current verified public meeting service for this organisation.",
        );
    }
    await enforceRateLimit(ctx, `routing-profile:${user._id}`, 15, 3600000);
    const now = Date.now(),
      scopeVersion = (existing?.scopeVersion ?? 0) + 1;
    const fields = {
      userId,
      organizationId: args.organizationId,
      publicName,
      scope,
      scopeVersion,
      status: "proposed" as const,
      availability: args.availability,
      maxActiveRequests: args.maxActiveRequests,
      availabilityDeclaredBy:
        userId === user._id ? user._id : existing?.availabilityDeclaredBy,
      availabilityDeclaredAt:
        userId === user._id ? now : existing?.availabilityDeclaredAt,
      publicMeetingServiceId: args.publicMeetingServiceId,
      proposedBy: user._id,
      reviewedBy: undefined,
      reviewedAt: undefined,
      reviewExpiresAt: undefined,
      reviewNote: undefined,
      updatedAt: now,
    };
    const profileId = existing
      ? existing._id
      : await ctx.db.insert("provider_routing_profiles", fields);
    if (existing) await ctx.db.patch(existing._id, fields);
    await writeAudit(
      ctx,
      user._id,
      "provider_routing.proposed",
      "provider_routing_profile",
      profileId,
      { scopeVersion },
    );
    return { profileId, scopeVersion };
  },
});

export const review = mutation({
  args: {
    profileId: v.id("provider_routing_profiles"),
    expectedScopeVersion: v.number(),
    decision: v.union(v.literal("approve"), v.literal("suspend")),
    note: v.string(),
    reviewExpiresAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAnyRole(ctx, [
      "admin",
      "staff",
      "supervisor",
    ]);
    const profile = await ctx.db.get(args.profileId);
    if (!profile) throw new ConvexError("Routing profile not found.");
    if (profile.scopeVersion !== args.expectedScopeVersion)
      throw new ConvexError(
        "The provider's scope changed. Review the latest version.",
      );
    const note = normalizeText(args.note, "Routing review reason", 1000);
    if (note.length < 10)
      throw new ConvexError(
        "Record the scope checks or suspension reason in at least 10 characters.",
      );
    const now = Date.now();
    if (args.decision === "approve") {
      if (user._id === profile.proposedBy || user._id === profile.userId)
        throw new ConvexError(
          "A different LSF reviewer must approve the provider routing scope.",
        );
      if (
        !args.reviewExpiresAt ||
        args.reviewExpiresAt <= now ||
        args.reviewExpiresAt > now + 366 * 86400000
      )
        throw new ConvexError("Set a review expiry within the next year.");
      normaliseRoutingScope(profile.scope);
      if (!(await routingAffiliation(ctx, profile)))
        throw new ConvexError(
          "Professional verification or organisation intake permissions are not current.",
        );
    }
    await ctx.db.patch(profile._id, {
      status: args.decision === "approve" ? "approved" : "suspended",
      reviewedBy: user._id,
      reviewedAt: now,
      reviewExpiresAt: args.decision === "approve" ? args.reviewExpiresAt : now,
      reviewNote: note,
      updatedAt: now,
    });
    await writeAudit(
      ctx,
      user._id,
      `provider_routing.${args.decision}`,
      "provider_routing_profile",
      profile._id,
      {
        scopeVersion: profile.scopeVersion,
        reviewExpiresAt: args.reviewExpiresAt,
      },
    );
    return { status: args.decision === "approve" ? "approved" : "suspended" };
  },
});

export const setAvailability = mutation({
  args: {
    profileId: v.id("provider_routing_profiles"),
    availability: routingAvailabilityValidator,
    maxActiveRequests: v.number(),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAuthenticatedUser(ctx);
    const profile = await ctx.db.get(args.profileId);
    if (!profile || profile.userId !== user._id)
      throw new ConvexError("Provider profile access denied.");
    if (
      !Number.isInteger(args.maxActiveRequests) ||
      args.maxActiveRequests < 0 ||
      args.maxActiveRequests > 50
    )
      throw new ConvexError("Choose an active-request limit from 0 to 50.");
    await ctx.db.patch(profile._id, {
      availability: args.availability,
      maxActiveRequests: args.maxActiveRequests,
      updatedAt: Date.now(),
      availabilityDeclaredBy: user._id,
      availabilityDeclaredAt: Date.now(),
    });
    await writeAudit(
      ctx,
      user._id,
      "provider_routing.availability_changed",
      "provider_routing_profile",
      profile._id,
      {
        availability: args.availability,
        maxActiveRequests: args.maxActiveRequests,
      },
    );
  },
});

export const coordinatorGrant = query({
  args: { profileId: v.id("provider_routing_profiles") },
  handler: async (ctx, args) => {
    const { user } = await requireAnyRole(ctx, ["admin", "supervisor"]);
    const profile = await ctx.db.get(args.profileId);
    if (!profile?.organizationId) return null;
    const grant = await ctx.db.query("organization_coordinator_grants").withIndex("by_organization_user", q => q.eq("organizationId", profile.organizationId!).eq("userId", profile.userId)).unique();
    return { organizationId: profile.organizationId, userId: profile.userId, status: grant?.status ?? "none", validUntil: grant?.validUntil ?? null, updatedAt: grant?.updatedAt ?? 0, current: !!(await currentCoordinator(ctx, profile.userId, profile.organizationId)), canGrant: user._id !== profile.userId && !!(await routingAffiliation(ctx, profile)) };
  },
});

export const coordinatorAuthority = mutation({
  args: {
    organizationId: v.id("justice_service_organizations"),
    userId: v.id("users"),
    decision: v.union(v.literal("grant"), v.literal("revoke")),
    validUntil: v.optional(v.number()),
    expectedUpdatedAt: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAnyRole(ctx, ["admin", "supervisor"]);
    const existing = await ctx.db
      .query("organization_coordinator_grants")
      .withIndex("by_organization_user", (q) =>
        q.eq("organizationId", args.organizationId).eq("userId", args.userId),
      )
      .unique();
    if (args.expectedUpdatedAt !== undefined && args.expectedUpdatedAt !== (existing?.updatedAt ?? 0))
      throw new ConvexError("Coordinator authority changed. Review its current status before deciding again.");
    if (args.decision === "grant") {
      if (args.userId === user._id)
        throw new ConvexError(
          "A different authorised LSF manager must grant coordinator authority.",
        );
      if (
        !args.validUntil ||
        args.validUntil <= Date.now() ||
        args.validUntil > Date.now() + 366 * 86400000
      )
        throw new ConvexError(
          "Set coordinator authority expiry within the next year.",
        );
      if (
        !(await routingAffiliation(ctx, {
          userId: args.userId,
          organizationId: args.organizationId,
        }))
      )
        throw new ConvexError(
          "Current verified organisation membership and intake permissions are required.",
        );
    }
    if (!existing && args.decision === "revoke")
      return { status: "revoked" as const };
    const fields = {
      organizationId: args.organizationId,
      userId: args.userId,
      status:
        args.decision === "grant" ? ("active" as const) : ("revoked" as const),
      grantedBy: args.decision === "grant" ? user._id : existing!.grantedBy,
      validUntil:
        args.decision === "grant" ? args.validUntil! : existing!.validUntil,
      updatedAt: Math.max(Date.now(), (existing?.updatedAt ?? 0) + 1),
    };
    const id = existing
      ? existing._id
      : await ctx.db.insert("organization_coordinator_grants", fields);
    if (existing) await ctx.db.patch(id, fields);
    await writeAudit(
      ctx,
      user._id,
      `organization_coordinator.${args.decision}`,
      "organization_coordinator_grant",
      id,
      { organizationId: args.organizationId, userId: args.userId },
    );
    return { status: fields.status };
  },
});
export const coordinatorContexts = query({
  args: {},
  handler: async (ctx) => {
    const { user } = await requireAuthenticatedUser(ctx),
      grants = await ctx.db
        .query("organization_coordinator_grants")
        .withIndex("by_user", (q) => q.eq("userId", user._id))
        .collect();
    const contexts = [];
    for (const grant of grants) {
      const current = await currentCoordinator(
        ctx,
        user._id,
        grant.organizationId,
      );
      if (current)
        contexts.push({
          organizationId: grant.organizationId,
          name: current.affiliation.organizationName!,
          validUntil: grant.validUntil,
        });
    }
    return contexts;
  },
});
export const teamScopes = query({
  args: {
    organizationId: v.id("justice_service_organizations"),
    paginationOpts: paginationOptsValidator,
  },
  handler: async (ctx, args) => {
    const { user } = await requireAuthenticatedUser(ctx);
    await requireCoordinator(ctx, user._id, args.organizationId);
    // Profiles are operational capability records, not beneficiary/case projections.
    const page = await ctx.db
      .query("provider_routing_profiles")
      .withIndex("by_organization", (q) =>
        q.eq("organizationId", args.organizationId),
      )
      .paginate(args.paginationOpts);
    return {
      ...page,
      page: await Promise.all(
        page.page.map(async (profile) => {
          const [affiliation, capacity] = await Promise.all([
            routingAffiliation(ctx, profile),
            routingCapacity(ctx, profile),
          ]);
          return {
            profileId: profile._id,
            scopeVersion: profile.scopeVersion,
            name: profile.publicName,
            scope: profile.scope,
            status: profile.status,
            reviewExpiresAt: profile.reviewExpiresAt,
            availability: profile.availability,
            maxActiveRequests: profile.maxActiveRequests,
            availabilityDeclared:
              profile.availabilityDeclaredBy === profile.userId &&
              !!profile.availabilityDeclaredAt &&
              profile.availabilityDeclaredAt <= Date.now(),
            current: !!affiliation,
            activeLoad: capacity.activeLoad,
            reservedLoad: capacity.reservedLoad,
            remainingCapacity: capacity.remainingCapacity,
          };
        }),
      ),
    };
  },
});

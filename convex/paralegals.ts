import { internal } from "./_generated/api";
import { readPublishedParalegals, type PublishedParalegal } from "./lib/publishedParalegals";
import { matchesParalegalArea, normalizeDirectoryArea } from "./lib/paralegalSearch";
import { normalizeOptionalText } from "./lib/security";
import { enforceRateLimit } from "./lib/rateLimits";
import {globallySuspendedReferences,referenceExcluded} from "./lib/aiCorrections";
import { workerMatchingPoint } from "./lib/workerMatching";
import { isCurrentPublicService } from "./lib/directoryLifecycle";
import { validPoint, distanceKm, requireNearbyInput } from "./lib/geography";
import { visiblePresence } from "./lib/presence";
import { ConvexError, v } from "convex/values";
import { action, mutation, query } from "./_generated/server";
import { requireAnyRole, requireAuthenticatedUser, getActiveRoles } from "./lib/auth";
import { isParalegalReady } from "./lib/paralegalAccess";
import { requireCaseWorker, writeAudit } from "./lib/hakiYangu";
import { createNotification } from "./lib/notifications";

// ==========================================
// PARALEGAL MANAGEMENT
// ==========================================

// Get all approved paralegals (from applications)
export const listApprovedParalegals = query({
    args: {
        origin: v.optional(v.object({ latitude: v.number(), longitude: v.number() })),
        radiusKm: v.optional(v.number()),
        refresh: v.optional(v.number()),
        region: v.optional(v.string()),
        verifiedOnly: v.optional(v.boolean()),
        includePrivate: v.optional(v.boolean()),
    },
    handler: async (ctx, args) => {
        requireNearbyInput(args.origin, args.radiusKm);
        const includePrivate = args.includePrivate === true;
        if (includePrivate) {
            await requireAnyRole(ctx, ["admin", "staff"]);
        }

        let paralegals = await ctx.db
            .query("paralegal_applications")
            .withIndex("by_status", (q) => q.eq("status", "approved"))
            .collect();

        if (args.region) {
            const searchRegion = args.region.toLowerCase();
            paralegals = paralegals.filter((p) => p.region.toLowerCase().includes(searchRegion));
        }

        if (args.verifiedOnly) {
            paralegals = paralegals.filter((p) => p.isVerified === true);
        }

        if (includePrivate) return paralegals.map(p => ({ ...p, presence: "unavailable" as const, meetingPoint: null, distanceKm: null, distanceSource: "unknown" as const }));

        const suspended=await globallySuspendedReferences(ctx);
        paralegals = paralegals.filter(p => !referenceExcluded(suspended,"paralegal:"+p._id,p.phone) && !p.syntheticDevelopmentFixture && isParalegalReady(p));

        return (await Promise.all(paralegals.map(async (paralegal) => {
          const office = paralegal.publicMeetingServiceId ? await ctx.db.get(paralegal.publicMeetingServiceId) : null;
          const meeting = office && !referenceExcluded(suspended,"service:"+office._id,office.phone) && isCurrentPublicService(office) ? office : null;
          const account = await ctx.db.query("users").withIndex("by_email", q => q.eq("email", paralegal.email.toLowerCase())).first();
          const active = account && (await getActiveRoles(ctx, account._id)).includes("paralegal");
          const location = active ? await workerMatchingPoint(ctx, account!._id, paralegal.publicMeetingServiceId) : { point: validPoint(meeting) ? meeting : null, source: meeting && validPoint(meeting) ? "office" as const : "unknown" as const };
          const matchingPoint = location.point;
          return ({
            distanceSource: location.source,
            presence: account && (await getActiveRoles(ctx, account._id)).includes("paralegal") ? await visiblePresence(ctx, account) : "unavailable",
            meetingPoint: meeting ? { id: meeting._id, name: meeting.name, latitude: meeting.latitude, longitude: meeting.longitude } : null,
            distanceKm: args.origin && matchingPoint ? location.source === "current_location" ? Math.round(distanceKm(args.origin, matchingPoint)) : distanceKm(args.origin, matchingPoint) : null,
            _id: paralegal._id,
            _creationTime: paralegal._creationTime,
            fullName: paralegal.fullName,
            phone: paralegal.phone,
            region: paralegal.region,
            district: paralegal.district,
            ward: paralegal.ward,
            bio: paralegal.bio,
            photoUrl: paralegal.photoUrl,
            specializations: paralegal.specializations ?? [],
            isVerified: paralegal.isVerified === true,
            languages: paralegal.languages ?? [],
            availabilityStatus: paralegal.availabilityStatus ?? "unknown",
        }); }))).filter(item => args.radiusKm === undefined || item.distanceKm !== null && item.distanceKm <= args.radiusKm).sort((a, b) => (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity));
    },
});

export const listPublishedDirectory = query({
    args: {},
    handler: async (ctx) => {
        const suspended = await globallySuspendedReferences(ctx);
        const paralegals = await ctx.db
            .query("paralegal_applications")
            .withIndex("by_status", (q) => q.eq("status", "approved"))
            .collect();
        return paralegals
            .filter((p) => p.isVerified === true && !p.syntheticDevelopmentFixture && !referenceExcluded(suspended, "paralegal:" + p._id, p.phone))
            .map((p) => ({
                _id: p._id,
                fullName: p.fullName,
                phone: p.phone,
                region: p.region,
                district: p.district,
                ward: p.ward,
            }));
    },
});

// Get paralegal by ID
export const getParalegal = query({
    args: { id: v.id("paralegal_applications") },
    handler: async (ctx, args) => {
        const paralegal = await ctx.db.get(args.id);
        if (!paralegal || paralegal.syntheticDevelopmentFixture) return null;
        if (paralegal.status === "approved" && !isParalegalReady(paralegal)) return null;
        if (paralegal.status !== "approved") {
            await requireAnyRole(ctx, ["admin", "staff"]);
            return paralegal;
        }
        return {
            _id: paralegal._id,
            _creationTime: paralegal._creationTime,
            fullName: paralegal.fullName,
            phone: paralegal.phone,
            region: paralegal.region,
            district: paralegal.district,
            ward: paralegal.ward,
            bio: paralegal.bio,
            photoUrl: paralegal.photoUrl,
            specializations: paralegal.specializations ?? [],
            isVerified: paralegal.isVerified === true,
            languages: paralegal.languages ?? [],
            availabilityStatus: paralegal.availabilityStatus ?? "unknown",
            workingHours: paralegal.workingHours,
        };
    },
});

// Get paralegal by email (for dashboard)
export const getParalegalByEmail = query({
    args: { email: v.string() },
    handler: async (ctx, args) => {
        const actor = await requireAuthenticatedUser(ctx);
        const isStaff = ["admin", "staff"].includes(actor.user.role);
        const isSelf = actor.identity.email?.toLowerCase() === args.email.toLowerCase();
        if (!isStaff && !isSelf) throw new Error("Forbidden");

        return await ctx.db
            .query("paralegal_applications")
            .filter((q) => q.eq(q.field("email"), args.email.toLowerCase()))
            .first();
    },
});

export const getMyApplication = query({
    args: {},
    handler: async (ctx) => {
        const actor = await requireAuthenticatedUser(ctx);
        const email = actor.identity.email?.trim().toLowerCase();
        if (!email) return null;
        return await ctx.db
            .query("paralegal_applications")
            .withIndex("by_email", (q) => q.eq("email", email))
            .order("desc")
            .first();
    },
});

export const getMyPerformance = query({
    args: {},
    handler: async (ctx) => {
        const { user } = await requireAnyRole(ctx, ["paralegal", "provider_staff"]);
        const assignments = await ctx.db.query("case_assignments").withIndex("by_assignee_status", (q) => q.eq("assigneeId", user._id).eq("status", "accepted")).collect();
        const cases = await Promise.all(assignments.map((assignment) => ctx.db.get(assignment.caseId)));
        const outcomes = await Promise.all(assignments.map((assignment) => ctx.db.query("case_outcomes").withIndex("by_case", (q) => q.eq("caseId", assignment.caseId)).unique()));
        const feedback = await Promise.all(assignments.map((assignment) => ctx.db.query("case_feedback").withIndex("by_case", (q) => q.eq("caseId", assignment.caseId)).unique()));
        const rated = feedback.filter((item): item is NonNullable<typeof item> => item !== null);
        const resolved = cases.filter((item, index) => item?.status === "resolved" || (item?.status === "closed" && outcomes[index]?.resolution !== "closed_unresolved")).length;
        return {
            casesHandled: assignments.length,
            activeCases: cases.filter((item) => item && !["resolved", "closed", "closed_unresolved"].includes(item.status)).length,
            resolvedCases: resolved,
            outcomesRecorded: outcomes.filter(Boolean).length,
            feedbackCount: rated.length,
            averageRating: rated.length ? Math.round((rated.reduce((sum, item) => sum + item.rating, 0) / rated.length) * 10) / 10 : null,
            generatedAt: Date.now(),
        };
    },
});

export const mySupportRequests = query({
    args: {},
    handler: async (ctx) => {
        const { user } = await requireAnyRole(ctx, ["paralegal", "provider_staff"]);
        const rows=await ctx.db.query("paralegal_support_requests").withIndex("by_user_status", (q) => q.eq("userId", user._id)).order("desc").take(50);
        const visible=[];
        for(const row of rows){
            if(row.caseId){try{await requireCaseWorker(ctx,row.caseId);}catch(error){
                if(error instanceof ConvexError&&typeof error.data==='object'&&error.data&&'code' in error.data&&['FORBIDDEN','NOT_FOUND'].includes(String(error.data.code)))continue;
                throw error;
            }}
            visible.push(row);
        }
        return visible;
    },
});

export const requestSupport = mutation({
    args: {
        type: v.union(v.literal("supervisor"), v.literal("peer_support"), v.literal("wellbeing"), v.literal("challenging_case"), v.literal("payment")),
        note: v.string(),
        caseId: v.optional(v.id("cases")),
        clientActionId: v.optional(v.string()),
    },
    handler: async (ctx, args) => {
        const { user } = await requireAnyRole(ctx, ["paralegal", "provider_staff"]);
        const note = args.note.trim();
        if (note.length < 5 || note.length > 2000) throw new Error("Support note must be between 5 and 2000 characters.");
        if(args.caseId){
            const {caseRecord}=await requireCaseWorker(ctx,args.caseId);
            if(caseRecord.beneficiaryId===user._id)throw new Error("Use your beneficiary review options for your own case.");
            if(!["supervisor","challenging_case"].includes(args.type))throw new Error("Only case guidance can be linked to a case.");
        }
        const clientActionId=normalizeOptionalText(args.clientActionId,"Action identity",100);
        if(clientActionId){
            const prior=await ctx.db.query("paralegal_support_requests").withIndex("by_user_client",q=>q.eq("userId",user._id).eq("clientActionId",clientActionId)).unique();
            if(prior){if(prior.caseId!==args.caseId||prior.type!==args.type||prior.note!==note)throw new Error("Support retry must match the original request.");return prior._id;}
        }
        if(args.caseId){
            const rows=await ctx.db.query("paralegal_support_requests").withIndex("by_case_user",q=>q.eq("caseId",args.caseId).eq("userId",user._id)).collect();
            if(rows.some(row=>["submitted","in_review"].includes(row.status)))throw new Error("A guidance request is already open for this case. Read its progress before sending another.");
        }
        await enforceRateLimit(ctx,`professional-support:${user._id}`,10,60*60*1000);
        const now = Date.now();
        const id = await ctx.db.insert("paralegal_support_requests", { userId: user._id, type: args.type, note, ...(args.caseId?{caseId:args.caseId}:{}), ...(clientActionId?{clientActionId}:{}), status: "submitted", createdAt: now, updatedAt: now });
        await writeAudit(ctx, user._id, "paralegal.support_requested", "paralegal_support_request", id, { type: args.type });
        const [staff, supervisors, admins] = await Promise.all([
            ctx.db.query("role_assignments").withIndex("by_role_status", (q) => q.eq("role", "staff").eq("status", "active")).collect(),
            ctx.db.query("role_assignments").withIndex("by_role_status", (q) => q.eq("role", "supervisor").eq("status", "active")).collect(),
            ctx.db.query("role_assignments").withIndex("by_role_status", (q) => q.eq("role", "admin").eq("status", "active")).collect(),
        ]);
        for (const recipientId of new Set([...staff, ...supervisors, ...admins].map((assignment) => String(assignment.userId)))) {
            await createNotification(ctx, { userId: recipientId as typeof user._id, type: "paralegal.support_requested", titleKey: "notifications.update.title", bodyKey: "notifications.paralegalSupportRequested.body", resourceType: "paralegal_support_request", resourceId: id });
        }
        return id;
    },
});

export const staffSupportQueue = query({
    args: { status: v.optional(v.union(v.literal("submitted"), v.literal("in_review"), v.literal("responded"), v.literal("closed"))) },
    handler: async (ctx, args) => {
        await requireAnyRole(ctx, ["admin", "staff", "supervisor"]);
        const requests = args.status
            ? await ctx.db.query("paralegal_support_requests").withIndex("by_status", (q) => q.eq("status", args.status!)).order("desc").take(100)
            : await ctx.db.query("paralegal_support_requests").withIndex("by_status", (q) => q.eq("status", "submitted")).order("desc").take(100);
        return await Promise.all(requests.map(async (request) => ({ request, user: await ctx.db.get(request.userId) })));
    },
});

export const getStaffSupportRequest = query({
    args: { id: v.id("paralegal_support_requests") },
    handler: async (ctx, args) => {
        await requireAnyRole(ctx, ["admin", "staff", "supervisor"]);
        const request = await ctx.db.get(args.id);
        if (!request) return null;
        return { request, user: await ctx.db.get(request.userId) };
    },
});

export const respondToSupportRequest = mutation({
    args: {
        id: v.id("paralegal_support_requests"),
        status: v.union(v.literal("in_review"), v.literal("responded"), v.literal("closed")),
        responseNote: v.optional(v.string()),
        expectedUpdatedAt: v.optional(v.number()),
    },
    handler: async (ctx, args) => {
        const { user } = await requireAnyRole(ctx, ["admin", "staff", "supervisor"]);
        const request = await ctx.db.get(args.id);
        if (!request) throw new Error("Support request not found.");
        if (args.expectedUpdatedAt !== undefined && args.expectedUpdatedAt !== request.updatedAt) throw new Error("This request changed. Reload it before saving your reply.");
        const now = Date.now();
        const responseNote = args.responseNote?.trim();
        if (responseNote && responseNote.length > 3000) throw new Error("Keep the reply within 3000 characters.");
        if (args.status === "responded" && (!responseNote || responseNote.length < 10)) throw new Error("Write a useful reply of at least 10 characters before marking this request replied.");
        if (args.status === "closed" && (request.status !== "responded" || (request.responseNote?.trim().length ?? 0) < 10)) throw new Error("Reply to the paralegal before closing this request.");
        if (request.status === "closed") throw new Error("This support request is already closed.");
        if (args.status === "in_review" && request.status !== "submitted") throw new Error("Only a new support request can start review.");
        await ctx.db.patch(args.id, { status: args.status, responseNote: responseNote || request.responseNote, updatedAt: now, respondedAt: args.status === "responded" || args.status === "closed" ? now : request.respondedAt });
        await writeAudit(ctx, user._id, "paralegal.support_updated", "paralegal_support_request", args.id, { status: args.status, changedFieldNames: ["status", "responseNote"] });
        await createNotification(ctx, { userId: request.userId, type: "paralegal.support_updated", titleKey: "notifications.update.title", bodyKey: "notifications.paralegalSupportUpdated.body", resourceType: "paralegal_support_request", resourceId: args.id });
        return { status: args.status };
    },
});

// Increment profile views
export const incrementProfileViews = mutation({
    args: { id: v.id("paralegal_applications") },
    handler: async (ctx, args) => {
        const paralegal = await ctx.db.get(args.id);
        if (paralegal && paralegal.status === "approved") {
            await ctx.db.patch(args.id, {
                profileViews: (paralegal.profileViews || 0) + 1,
            });
        }
    },
});

// Toggle verified status (admin only)
export const toggleVerified = mutation({
    args: { id: v.id("paralegal_applications") },
    handler: async (ctx, args) => {
        const { user } = await requireAnyRole(ctx, ["admin"]);

        const paralegal = await ctx.db.get(args.id);
        if (paralegal) {
            if (paralegal.status !== "approved") throw new Error("Only approved paralegals can change verification status.");
            if (!paralegal.isVerified && (!paralegal.reviewedBy || !(paralegal.idDocumentStorageId || paralegal.idDocumentUrl) || !paralegal.certificateStorageId)) throw new Error("Identity and credential review must be recorded before verification.");
            await ctx.db.patch(args.id, {
                isVerified: !paralegal.isVerified,
            });
            await writeAudit(ctx, user._id, "paralegal.verification_changed", "paralegal_application", args.id, { verified: !paralegal.isVerified });
        }
        return { success: true };
    },
});

// Update paralegal profile
export const updateParalegalProfile = mutation({
    args: {
        id: v.id("paralegal_applications"),
        acceptsDirectMessages: v.optional(v.boolean()),
        fullName: v.optional(v.string()),
        phone: v.optional(v.string()),
        region: v.optional(v.string()),
        district: v.optional(v.string()),
        ward: v.optional(v.string()),
        bio: v.optional(v.string()),
        photoUrl: v.optional(v.string()),
        specializations: v.optional(v.array(v.string())),
        availabilityStatus: v.optional(v.union(
            v.literal("accepting_cases"),
            v.literal("limited"),
            v.literal("paused"),
            v.literal("unavailable"),
        )),
        weeklyCapacity: v.optional(v.number()),
        workingHours: v.optional(v.string()),
        availabilityNotes: v.optional(v.string()),
        hasJoinedHakiYangu: v.optional(v.boolean()),
        onboardingCompleted: v.optional(v.boolean()),
    },
    handler: async (ctx, args) => {
        const paralegal = await ctx.db.get(args.id);
        if (!paralegal) throw new Error("Paralegal not found");

        const actor = await requireAuthenticatedUser(ctx);
        const isStaff = ["admin", "staff"].includes(actor.user.role);
        const isSelf = actor.identity.email?.toLowerCase() === paralegal.email.toLowerCase();
        if (!isStaff && !isSelf) throw new Error("Forbidden");
        if (args.onboardingCompleted !== undefined || args.hasJoinedHakiYangu !== undefined) throw new Error("Use the governed onboarding completion flow.");

        const { id, ...updates } = args;
        if (updates.weeklyCapacity !== undefined) {
            updates.weeklyCapacity = Math.max(0, Math.min(50, Math.floor(updates.weeklyCapacity)));
        }
        await ctx.db.patch(id, updates);
        return { success: true };
    },
});

export const completeMyOnboarding = mutation({
    args: {
        id: v.id("paralegal_applications"),
        ethicsAccepted: v.boolean(),
        codeOfConductAccepted: v.boolean(),
        safeguardingTrainingCompleted: v.boolean(),
    },
    handler: async (ctx, args) => {
        const actor = await requireAuthenticatedUser(ctx);
        const application = await ctx.db.get(args.id);
        if (!application || actor.identity.email?.toLowerCase() !== application.email.toLowerCase()) throw new Error("Forbidden");
        if (application.status !== "approved" || !application.isVerified) throw new Error("LSF approval and verification are required.");
        if (!application.bio?.trim() || !application.specializations?.length) throw new Error("Complete your public profile first.");
        if (!application.availabilityStatus || !application.workingHours?.trim()) throw new Error("Set your availability and working hours first.");
        if (!args.ethicsAccepted || !args.codeOfConductAccepted || !args.safeguardingTrainingCompleted) throw new Error("Complete all ethics, conduct, and safeguarding declarations.");
        const now = Date.now();
        const training = await ctx.db.query("paralegal_training_modules").withIndex("by_status", (q) => q.eq("status", "approved")).collect();
        const required = training.filter((item) => item.required && item.reviewDueAt > now);
        if (!required.length) throw new Error("LSF must publish a current required training module before onboarding can finish.");
        for (const module of required) {
            const completion = await ctx.db.query("paralegal_training_completions").withIndex("by_user_module", (q) => q.eq("userId", actor.user._id).eq("moduleId", module._id)).unique();
            if (completion?.moduleVersion !== module.version) throw new Error("Review and acknowledge each required LSF training module first.");
        }
        await ctx.db.patch(application._id, { ethicsAcceptedAt: now, codeOfConductAcceptedAt: now, safeguardingTrainingCompletedAt: now, onboardingCompleted: true, hasJoinedHakiYangu: true });
        await ctx.db.insert("audit_logs", { action: "paralegal.onboarding_completed", entityType: "paralegal_application", entityId: application._id, userId: actor.user._id, timestamp: now, metadata: { changedFieldNames: ["ethicsAcceptedAt", "codeOfConductAcceptedAt", "safeguardingTrainingCompletedAt", "onboardingCompleted"] } });
        return { success: true };
    },
});

// Deactivate paralegal
export const deactivateParalegal = mutation({
    args: { id: v.id("paralegal_applications") },
    handler: async (ctx, args) => {
        const { user: actor } = await requireAnyRole(ctx, ["admin", "staff"]);
        const paralegal = await ctx.db.get(args.id);
        if (!paralegal) throw new Error("Paralegal not found");

        await ctx.db.patch(args.id, {
            status: "rejected",
            isVerified: false,
            onboardingCompleted: false,
            availabilityStatus: "unavailable",
            reviewNotes: "Access revoked by LSF staff.",
            reviewedBy: actor._id,
            reviewedAt: Date.now(),
        });
        const matchingUser = await ctx.db.query("users").withIndex("by_email", (q) => q.eq("email", paralegal.email.toLowerCase())).unique();
        if (matchingUser) {
            const assignments = await ctx.db.query("role_assignments").withIndex("by_user_status", (q) => q.eq("userId", matchingUser._id).eq("status", "active")).collect();
            for (const assignment of assignments.filter((assignment) => assignment.role === "paralegal")) await ctx.db.patch(assignment._id, { status: "revoked", revokedAt: Date.now() });
            if (matchingUser.role === "paralegal") await ctx.db.patch(matchingUser._id, { role: "user" });
            await createNotification(ctx, { userId: matchingUser._id, type: "access.revoked", titleKey: "notifications.update.title", bodyKey: "notifications.accessRevoked.body", resourceType: "profile", resourceId: matchingUser._id });
            await writeAudit(ctx, actor._id, "paralegal.access_revoked", "user", matchingUser._id, { applicationId: args.id, changedFieldNames: ["role", "role_assignments", "profile_status"] });
        }
        return { success: true, userId: matchingUser?._id ?? null };
    },
});

// Get paralegal stats for admin
export const getParalegalStats = query({
    handler: async (ctx) => {
        await requireAnyRole(ctx, ["admin", "staff"]);

        const all = await ctx.db.query("paralegal_applications").collect();
        const approved = all.filter((p) => p.status === "approved");

        // Group by region
        const byRegion: Record<string, number> = {};
        approved.forEach((p) => {
            byRegion[p.region] = (byRegion[p.region] || 0) + 1;
        });

        return {
            total: approved.length,
            verified: approved.filter((p) => p.isVerified).length,
            pending: all.filter((p) => p.status === "pending").length,
            byRegion,
        };
    },
});

// Get paralegal dashboard data
export const getDashboardData = query({
    args: { email: v.string() },
    handler: async (ctx, args) => {
        const actor = await requireAuthenticatedUser(ctx);
        const isStaff = ["admin", "staff"].includes(actor.user.role);
        const isSelf = actor.identity.email?.toLowerCase() === args.email.toLowerCase();
        if (!isStaff && !isSelf) throw new Error("Forbidden");

        const paralegal = await ctx.db
            .query("paralegal_applications")
            .filter((q) => q.eq(q.field("email"), args.email.toLowerCase()))
            .first();

        if (!paralegal || paralegal.status !== "approved") {
            return null;
        }

        // Get all approved paralegals for ranking
        const allApproved = await ctx.db
            .query("paralegal_applications")
            .withIndex("by_status", (q) => q.eq("status", "approved"))
            .collect();

        const rank = allApproved
            .sort((a, b) => (b.profileViews || 0) - (a.profileViews || 0))
            .findIndex((p) => p._id === paralegal._id) + 1;

        return {
            paralegal,
            stats: {
                profileViews: paralegal.profileViews || 0,
                rank,
                totalParalegals: allApproved.length,
                isVerified: paralegal.isVerified || false,
            },
        };
    },
});

// Admin ONLY: Add Paralegal Manually
export const addParalegalManually = mutation({
    args: {
        fullName: v.string(),
        email: v.string(),
        phone: v.string(),
        region: v.string(),
        district: v.string(),
        specializations: v.optional(v.array(v.string())),
    },
    handler: async (ctx, args) => {
        const { user } = await requireAnyRole(ctx, ["admin", "staff"]);
        const now = Date.now();
        const email = args.email.trim().toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.endsWith(".local")) throw new Error("A real email address is required so the applicant can complete verification.");

        // Check if an application for this email already exists
        const existing = await ctx.db
            .query("paralegal_applications")
            .filter((q) => q.eq(q.field("email"), email))
            .first();

        if (existing) {
            throw new Error("A paralegal with this email already exists.");
        }

        // A staff-created record is an invitation to apply, not a verified worker.
        const id = await ctx.db.insert("paralegal_applications", {
            fullName: args.fullName.trim(),
            email,
            phone: args.phone,
            region: args.region,
            district: args.district,
            education: "Manual Entry",
            experience: "Manual Entry",
            motivation: "Added by Admin",
            specializations: args.specializations || [],
            isVerified: false,
            status: "pending",
            intakeOrigin: "manual_invitation",
            submittedAt: now,
            profileViews: 0,
            hasJoinedHakiYangu: false,
            onboardingCompleted: false,
        });
        await writeAudit(ctx, user._id, "paralegal.invitation_created", "paralegal_application", id, { intakeOrigin: "manual_invitation" });
        return { success: true, id };
    },
});

// ==========================================
// BULK CSV IMPORT
// ==========================================
export const importParalegalsBatch = mutation({
    args: {
        records: v.array(
            v.object({
                fullName: v.string(),
                email: v.string(),
                phone: v.string(),
                region: v.string(),
                district: v.string(),
                bio: v.optional(v.string()),
            })
        ),
    },
    handler: async (ctx, args) => {
        const { user } = await requireAnyRole(ctx, ["admin", "staff"]);

        let imported = 0;
        let duplicates = 0;
        const errors: string[] = [];

        for (const record of args.records) {
            try {
                const email = record.email.trim().toLowerCase();
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.endsWith(".local")) throw new Error("A real email address is required.");
                // Skip if email already exists
                const existing = await ctx.db
                    .query("paralegal_applications")
                    .filter((q) => q.eq(q.field("email"), email))
                    .first();

                if (existing) {
                    duplicates++;
                    continue;
                }

                const now = Date.now();
                const id = await ctx.db.insert("paralegal_applications", {
                    fullName: record.fullName.trim(),
                    email,
                    phone: record.phone.trim(),
                    region: record.region.trim(),
                    district: record.district.trim(),
                    bio: record.bio || undefined,
                    education: "CSV Import",
                    experience: "CSV Import",
                    motivation: "Imported from CSV",
                    isVerified: false,
                    status: "pending",
                    intakeOrigin: "csv_invitation",
                    submittedAt: now,
                    profileViews: 0,
                    hasJoinedHakiYangu: false,
                    onboardingCompleted: false,
                });
                await writeAudit(ctx, user._id, "paralegal.invitation_imported", "paralegal_application", id, { intakeOrigin: "csv_invitation" });
                imported++;
            } catch (e: any) {
                errors.push(`${record.fullName}: ${e.message}`);
            }
        }

        return { imported, duplicates, errors };
    },
});

export const myMeetingPoint = query({ args: {}, handler: async ctx => {
  const { user } = await requireAuthenticatedUser(ctx);
  if (!(await getActiveRoles(ctx, user._id)).includes("paralegal")) return null;
  const profile = await ctx.db.query("paralegal_applications").withIndex("by_email", q => q.eq("email", user.email.toLowerCase())).collect();
  const ready = profile.find(p => !p.syntheticDevelopmentFixture && isParalegalReady(p));
  return ready ? { profileId: ready._id, serviceId: ready.publicMeetingServiceId ?? null } : null;
}});
export const setMeetingPoint = mutation({ args: { serviceId: v.union(v.id("justice_services"), v.null()) }, handler: async (ctx, args) => {
  const { user, identity } = await requireAuthenticatedUser(ctx);
  if (identity.emailVerified !== true) throw new Error("Verify your email before choosing a public meeting point.");
  const profiles = await ctx.db.query("paralegal_applications").withIndex("by_email", q => q.eq("email", user.email.toLowerCase())).collect();
  const profile = profiles.find(p => !p.syntheticDevelopmentFixture && isParalegalReady(p));
  if (!profile || !(await getActiveRoles(ctx, user._id)).includes("paralegal")) throw new Error("An active, verified paralegal profile is required.");
  if (args.serviceId) {
    const office = await ctx.db.get(args.serviceId);
    if (!office || !isCurrentPublicService(office) || !validPoint(office)) throw new Error("Choose a current verified public office with valid coordinates.");
  }
  await ctx.db.patch(profile._id, { publicMeetingServiceId: args.serviceId ?? undefined });
  await ctx.db.insert("audit_logs", { action: "paralegal.public_meeting_point_changed", entityType: "paralegal_application", entityId: profile._id, userId: user._id, timestamp: Date.now() });
}});

// Fixed public publisher only: search arguments stay in this backend and are
// never forwarded to the publisher. Contact data does not grant work access.
export const searchPublishedDirectory = action({
  args: { region: v.string(), district: v.optional(v.string()), search: v.optional(v.string()), offset: v.optional(v.number()) },
  handler: async (ctx, args): Promise<{available:boolean;contacts:PublishedParalegal[];nextOffset:number|null;total:number}> => {
    if (!args.region.trim() || args.region.length > 100 || (args.district?.length ?? 0) > 100 || (args.search?.length ?? 0) > 100) throw new ConvexError("Choose an area and a short search.");
    const offset = args.offset ?? 0;
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > 20000) throw new ConvexError("Invalid page.");
    const directory = await readPublishedParalegals();
    if (!directory.available) return { available: false, contacts: [], nextOffset: null, total: 0 };
    const excluded = new Set<string>(await ctx.runQuery(internal.aiCorrections.getGlobalExclusions, {}));
    if (excluded.size >= 1000) return { available: false, contacts: [], nextOffset: null, total: 0 };
    const needle = normalizeDirectoryArea(args.search ?? "");
    const rows = directory.contacts.filter(person => !referenceExcluded(excluded, 'published-paralegal:' + person.sourceId, person.phone)
      && matchesParalegalArea(person, args.region, args.district)
      && (!needle || normalizeDirectoryArea([person.fullName, person.region, person.district, person.ward ?? ""].join(" ")).includes(needle)));
    const contacts = rows.slice(offset, offset + 30);
    return { available: true, contacts, nextOffset: offset + contacts.length < rows.length ? offset + contacts.length : null, total: rows.length };
  },
});

export const getPublishedProfile = action({
  args: { sourceId: v.string() },
  handler: async (ctx, args): Promise<{available:boolean;profile:PublishedParalegal|null}> => {
    if (!/^[a-zA-Z0-9_-]{1,100}$/.test(args.sourceId)) throw new ConvexError("Invalid public profile.");
    const directory = await readPublishedParalegals();
    if (!directory.available) return {available:false,profile:null};
    const excluded = new Set<string>(await ctx.runQuery(internal.aiCorrections.getGlobalExclusions, {}));
    if (excluded.size >= 1000) return {available:false,profile:null};
    const person = directory.contacts.find(row=>row.sourceId===args.sourceId);
    return {available:true,profile:person&&!referenceExcluded(excluded,'published-paralegal:'+person.sourceId,person.phone)?person:null};
  },
});

// Beneficiary profile projection: never return application evidence or account details.
export const getPublicProfile = query({
  args: { id: v.optional(v.id("paralegal_applications")) },
  handler: async (ctx, args) => {
    if (!args.id) return null;
    const person = await ctx.db.get(args.id);
    if (!person || person.syntheticDevelopmentFixture || !isParalegalReady(person)) return null;
    const excluded = await globallySuspendedReferences(ctx);
    if (excluded.size >= 1000 || referenceExcluded(excluded,'paralegal:'+person._id,person.phone)) return null;
    const office = person.publicMeetingServiceId ? await ctx.db.get(person.publicMeetingServiceId) : null;
    const meeting = office && isCurrentPublicService(office) && !referenceExcluded(excluded,'service:'+office._id,office.phone) ? office : null;
    const account = person.email ? await ctx.db.query("users").withIndex("by_email", q => q.eq("email", person.email.toLowerCase())).first() : null;
    const active = account && !account.isDeleted && (await getActiveRoles(ctx, account._id)).includes("paralegal");
    const assignments = active
      ? await ctx.db.query("case_assignments").withIndex("by_assignee_status", q => q.eq("assigneeId", account._id).eq("status", "accepted")).take(200)
      : [];
    const cases = await Promise.all([...new Set(assignments.map(item=>item.caseId))].map(id=>ctx.db.get(id)));
    const finished = cases.filter(item=>item && ["resolved","closed","closed_unresolved"].includes(item.status));
    const feedback = (await Promise.all(finished.map(async item=>{
      const helpers = await ctx.db.query("case_assignments").withIndex("by_case",q=>q.eq("caseId",item!._id)).collect();
      if (helpers.some(helper=>helper.status==="accepted"&&helper.assigneeId!==account?._id)) return null;
      return ctx.db.query("case_feedback").withIndex("by_case",q=>q.eq("caseId",item!._id)).unique();
    })))
      .filter(item=>item && Number.isFinite(item.rating) && item.rating>=1 && item.rating<=5);
    const rating = feedback.length >= 3 ? Math.round(feedback.reduce((sum,item)=>sum+item!.rating,0)/feedback.length*10)/10 : null;
    return {_id:person._id,acceptsDirectMessages:!!active&&person.acceptsDirectMessages===true,presence:active?await visiblePresence(ctx,account):"unavailable" as const,completedCases:finished.length,reviewCount:rating===null?0:feedback.length,rating,fullName:person.fullName,phone:person.phone,region:person.region,district:person.district,ward:person.ward,bio:person.bio,photoUrl:person.photoUrl,specializations:person.specializations??[],languages:person.languages??[],isVerified:person.isVerified===true,meetingPoint:meeting?{id:meeting._id,name:meeting.name}:null};
  },
});

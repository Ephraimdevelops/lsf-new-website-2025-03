import { ConvexError, v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { requireAnyRole } from "./lib/auth";
import { requireCaseWorker, writeAudit } from "./lib/hakiYangu";

const deliveryMilestone = v.union(
  v.literal("contact_attempted"),
  v.literal("person_reached"),
  v.literal("help_delivered"),
  v.literal("unreachable"),
);
const deliveryChannel = v.union(
  v.literal("in_app"),
  v.literal("phone"),
  v.literal("sms"),
  v.literal("in_person"),
  v.literal("other"),
);

const gender = v.union(
  v.literal("woman"),
  v.literal("man"),
  v.literal("another_identity"),
  v.literal("prefer_not_to_say"),
);
const ageBand = v.union(
  v.literal("under_18"),
  v.literal("18_24"),
  v.literal("25_34"),
  v.literal("35_49"),
  v.literal("50_64"),
  v.literal("65_plus"),
  v.literal("prefer_not_to_say"),
);

export const snapshot = query({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) => {
    await requireAnyRole(ctx, ["admin", "supervisor"]);
    const record = await ctx.db.get(caseId);
    if (!record) return null;
    const [person, request, demographics, outcome, referrals] =
      await Promise.all([
        ctx.db.get(record.beneficiaryId),
        ctx.db.get(record.sourceRequestId),
        ctx.db
          .query("case_reporting_demographics")
          .withIndex("by_case", (q) => q.eq("caseId", caseId))
          .unique(),
        ctx.db
          .query("case_outcomes")
          .withIndex("by_case", (q) => q.eq("caseId", caseId))
          .unique(),
        ctx.db
          .query("referrals")
          .withIndex("by_case", (q) => q.eq("caseId", caseId))
          .order("desc")
          .take(20),
      ]);
    const referral = referrals.find(
      (row) => !["draft", "awaiting_beneficiary_consent"].includes(row.status),
    );
    const service = referral
      ? await ctx.db.get(referral.destinationServiceId)
      : null;
    return {
      name: person && !person.isDeleted ? person.name : undefined,
      region: request?.region,
      district: request?.district,
      gender: person && !person.isDeleted ? demographics?.gender : undefined,
      ageBand: person && !person.isDeleted ? demographics?.ageBand : undefined,
      revision: demographics?.revision ?? 0,
      canRecord: Boolean(person && !person.isDeleted),
      status: record.status,
      outcome: outcome?.outcomeCode,
      resolution: outcome?.resolution,
      referral: referral
        ? {
            status: referral.status,
            organisation:
              service?.classification === "restricted" ||
              service?.servicePointType === "safe_house"
                ? undefined
                : service?.organizationName || service?.name,
          }
        : null,
    };
  },
});

export const updateDemographics = mutation({
  args: {
    caseId: v.id("cases"),
    gender: v.optional(gender),
    ageBand: v.optional(ageBand),
    expectedRevision: v.number(),
  },
  handler: async (ctx, { caseId, gender, ageBand, expectedRevision }) => {
    const actor = await requireAnyRole(ctx, ["admin", "supervisor"]);
    const record = await ctx.db.get(caseId);
    const person = record && (await ctx.db.get(record.beneficiaryId));
    if (!record || !person || person.isDeleted)
      throw new ConvexError("Case details are unavailable.");
    const existing = await ctx.db
      .query("case_reporting_demographics")
      .withIndex("by_case", (q) => q.eq("caseId", caseId))
      .unique();
    if ((existing?.revision ?? 0) !== expectedRevision)
      throw new ConvexError(
        "These details have changed. Reopen the editor before saving.",
      );
    if (existing?.gender === gender && existing?.ageBand === ageBand) return;
    const revision = expectedRevision + 1;
    if (existing)
      await ctx.db.patch(existing._id, { gender, ageBand, revision });
    else
      await ctx.db.insert("case_reporting_demographics", {
        caseId,
        ...(gender ? { gender } : {}),
        ...(ageBand ? { ageBand } : {}),
        revision,
      });
    await writeAudit(
      ctx,
      actor.user._id,
      "case.reporting_demographics_updated",
      "case",
      caseId,
    );
  },
});

export const workerDeliveryState = query({
  args: { caseId: v.id("cases") },
  handler: async (ctx, { caseId }) => {
    const { caseRecord } = await requireCaseWorker(ctx, caseId);
    const [person, demographics, events] = await Promise.all([
      ctx.db.get(caseRecord.beneficiaryId),
      ctx.db
        .query("case_reporting_demographics")
        .withIndex("by_case", (q) => q.eq("caseId", caseId))
        .unique(),
      ctx.db
        .query("case_events")
        .withIndex("by_case_time", (q) => q.eq("caseId", caseId))
        .collect(),
    ]);
    const milestones = events
      .filter((event) => event.type === "delivery_milestone" && typeof event.metadata?.milestone === "string")
      .map((event) => ({
        milestone: event.metadata.milestone as "contact_attempted" | "person_reached" | "help_delivered" | "unreachable",
        channel: typeof event.metadata.channel === "string" ? event.metadata.channel : undefined,
        recordedAt: event.occurredAt,
      }));
    const active = Boolean(person && !person.isDeleted);
    return {
      canRecord: active,
      gender: active ? demographics?.gender : undefined,
      ageBand: active ? demographics?.ageBand : undefined,
      revision: demographics?.revision ?? 0,
      milestones,
      latestMilestone: milestones.length ? milestones[milestones.length - 1] : null,
    };
  },
});

export const recordDeliveryStep = mutation({
  args: {
    caseId: v.id("cases"),
    milestone: v.optional(deliveryMilestone),
    channel: v.optional(deliveryChannel),
    gender: v.optional(gender),
    ageBand: v.optional(ageBand),
    expectedRevision: v.optional(v.number()),
  },
  handler: async (ctx, { caseId, milestone, channel, gender: nextGender, ageBand: nextAgeBand, expectedRevision }) => {
    const actor = await requireCaseWorker(ctx, caseId);
    const person = await ctx.db.get(actor.caseRecord.beneficiaryId);
    if (!person || person.isDeleted) throw new ConvexError("Case details are unavailable.");
    const now = Date.now();
    if (milestone) {
      await ctx.db.insert("case_events", {
        caseId,
        type: "delivery_milestone",
        actorId: actor.user._id,
        audience: "workers",
        metadata: { milestone, ...(channel ? { channel } : {}) },
        occurredAt: now,
      });
      await writeAudit(ctx, actor.user._id, "case.delivery_milestone_recorded", "case", caseId, { milestone });
    }
    if (expectedRevision !== undefined) {
      const existing = await ctx.db
        .query("case_reporting_demographics")
        .withIndex("by_case", (q) => q.eq("caseId", caseId))
        .unique();
      if ((existing?.revision ?? 0) !== expectedRevision) {
        throw new ConvexError("These details have changed. Reopen the editor before saving.");
      }
      if (existing?.gender !== nextGender || existing?.ageBand !== nextAgeBand) {
        const revision = expectedRevision + 1;
        if (existing) await ctx.db.patch(existing._id, { gender: nextGender, ageBand: nextAgeBand, revision });
        else await ctx.db.insert("case_reporting_demographics", { caseId, ...(nextGender ? { gender: nextGender } : {}), ...(nextAgeBand ? { ageBand: nextAgeBand } : {}), revision });
        await writeAudit(ctx, actor.user._id, "case.reporting_demographics_updated", "case", caseId);
      }
    }
    return { ok: true, recordedAt: now };
  },
});

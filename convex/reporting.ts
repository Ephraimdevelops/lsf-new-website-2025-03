import { ConvexError, v } from "convex/values";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { getActiveRoles, requireAnyRole } from "./lib/auth";
import { externalImpactBreakdowns, externalImpactValues, impactReportingVersion } from "../shared/impactReporting";

const MILLIS_PER_DAY = 24 * 60 * 60 * 1000;
const DEFAULT_SUPPRESSION_THRESHOLD = 5;
const REPORTING_DEFINITION_VERSION = impactReportingVersion;

function clampDays(days: number | undefined) {
  return Math.min(Math.max(Math.trunc(days ?? 30), 1), 366);
}

function percentage(numerator: number, denominator: number) {
  if (!denominator) return 0;
  return Math.round((numerator / denominator) * 1000) / 10;
}

function donorSafePercentage(numerator: number, denominator: number) {
  if (denominator < DEFAULT_SUPPRESSION_THRESHOLD) return null;
  const remainder = denominator - numerator;
  if ((numerator > 0 && numerator < DEFAULT_SUPPRESSION_THRESHOLD) || (remainder > 0 && remainder < DEFAULT_SUPPRESSION_THRESHOLD)) return null;
  return percentage(numerator, denominator);
}

function average(values: number[]) {
  if (!values.length) return 0;
  return Math.round((values.reduce((sum, value) => sum + value, 0) / values.length) * 10) / 10;
}

function suppressSmallCell(value: number, threshold = DEFAULT_SUPPRESSION_THRESHOLD) {
  return value > 0 && value < threshold ? null : value;
}

function suppressBreakdown(counts: Record<string, number>, threshold = DEFAULT_SUPPRESSION_THRESHOLD): Record<string, number | null> {
  const entries = Object.entries(counts).filter(([, count]) => count > 0);
  const suppressed: Record<string, number | null> = {};
  let hiddenCount = 0;
  for (const [key, count] of entries) {
    if (count < threshold) {
      suppressed[key] = null;
      hiddenCount += 1;
    } else {
      suppressed[key] = count;
    }
  }
  if (hiddenCount === 1 && entries.length >= 2) {
    const smallestVisible = entries
      .filter(([key]) => suppressed[key] !== null)
      .sort((a, b) => a[1] - b[1])[0];
    if (smallestVisible) suppressed[smallestVisible[0]] = null;
  }
  return suppressed;
}

const ACTIVITY_LIMIT = 5_000;

async function messageAndAiActivity(ctx: QueryCtx, from: number, until: number) {
  const [requests, cases, direct, calls] = await Promise.all([
    ctx.db.query("request_messages").withIndex("by_creation_time", q => q.gte("_creationTime", from).lte("_creationTime", until)).take(ACTIVITY_LIMIT + 1),
    ctx.db.query("case_messages").withIndex("by_creation_time", q => q.gte("_creationTime", from).lte("_creationTime", until)).take(ACTIVITY_LIMIT + 1),
    ctx.db.query("paralegal_chat_messages").withIndex("by_creation_time", q => q.gte("_creationTime", from).lte("_creationTime", until)).take(ACTIVITY_LIMIT + 1),
    ctx.db.query("ai_usage_calls").withIndex("by_creation_time", q => q.gte("_creationTime", from).lte("_creationTime", until)).take(ACTIVITY_LIMIT + 1),
  ]);
  const settledCalls = calls.filter(call => call.status === "settled");
  const totalMicroUsd = settledCalls.reduce((sum, call) => sum + (call.costMicroUsd ?? 0), 0);
  const unpricedAiCalls = settledCalls.filter(call => !call.priced || call.costMicroUsd === undefined).length;
  return {
    helpMessages: [requests, cases, direct].some(rows => rows.length > ACTIVITY_LIMIT)
      ? undefined : requests.length + cases.filter(message => message.type !== "system").length + direct.length,
    aiCalls: calls.length > ACTIVITY_LIMIT ? undefined : settledCalls.length,
    aiCostUsd: calls.length > ACTIVITY_LIMIT ? undefined : Math.round((totalMicroUsd / 1_000_000) * 100) / 100,
    unpricedAiCalls: calls.length > ACTIVITY_LIMIT ? undefined : unpricedAiCalls,
  };
}

function countReferralsWithEvent(events: { type: string; referralId: string }[], eventType: string) {
  return new Set(events.filter(event => event.type === eventType).map(event => event.referralId)).size;
}

function incrementBucket(map: Record<string, number>, key: string | undefined, fallback = "unrecorded") {
  const normalized = key?.trim() || fallback;
  map[normalized] = (map[normalized] ?? 0) + 1;
}

export const operationsActivity = query({
  args: {},
  handler: async ctx => {
    await requireAnyRole(ctx, ["admin", "staff", "supervisor"]);
    const now = Date.now();
    const from = now - 30 * MILLIS_PER_DAY;
    const [activity, requests, cases, outcomes, notifications, milestoneEvents] = await Promise.all([
      messageAndAiActivity(ctx, from, now),
      ctx.db.query("legal_help_requests").withIndex("by_submitted_at", q => q.gte("submittedAt", from).lte("submittedAt", now)).take(ACTIVITY_LIMIT + 1),
      ctx.db.query("cases").withIndex("by_creation_time", q => q.gte("_creationTime", from).lte("_creationTime", now)).take(ACTIVITY_LIMIT + 1),
      ctx.db.query("case_outcomes").withIndex("by_creation_time", q => q.gte("_creationTime", from).lte("_creationTime", now)).take(ACTIVITY_LIMIT + 1),
      ctx.db.query("referral_events").withIndex("by_occurred_at", q => q.gte("occurredAt", from).lte("occurredAt", now)).take(ACTIVITY_LIMIT + 1),
      ctx.db.query("case_events").withIndex("by_creation_time", q => q.gte("_creationTime", from).lte("_creationTime", now)).take(ACTIVITY_LIMIT + 1),
    ]);
    const caseBeneficiaries = new Map<string, string>();
    for (const c of cases) caseBeneficiaries.set(String(c._id), String(c.beneficiaryId));
    const missingCaseIds = new Set<string>();
    for (const o of outcomes) if (!caseBeneficiaries.has(String(o.caseId))) missingCaseIds.add(String(o.caseId));
    for (const e of milestoneEvents) if (e.type === "delivery_milestone" && !caseBeneficiaries.has(String(e.caseId))) missingCaseIds.add(String(e.caseId));
    if (missingCaseIds.size > 0 && missingCaseIds.size <= 500) {
      const extraCases = await Promise.all([...missingCaseIds].map(id => ctx.db.get(id as any)));
      for (const c of extraCases) if (c && "beneficiaryId" in c) caseBeneficiaries.set(String(c._id), String(c.beneficiaryId));
    }
    const reachedSet = new Set<string>();
    const helpedSet = new Set<string>();
    for (const e of milestoneEvents) {
      if (e.type !== "delivery_milestone") continue;
      const person = caseBeneficiaries.get(String(e.caseId));
      if (!person) continue;
      const m = e.metadata?.milestone;
      if (m === "person_reached" || m === "help_delivered") reachedSet.add(person);
      if (m === "help_delivered") helpedSet.add(person);
    }
    for (const o of outcomes) {
      if (o.resolution === "resolved") {
        const person = caseBeneficiaries.get(String(o.caseId));
        if (person) helpedSet.add(person);
      }
    }
    const deliveredRefIds = new Set(notifications.filter(e => e.type === "referral_service_delivered").map(e => e.referralId));
    if (deliveredRefIds.size > 0 && deliveredRefIds.size <= 500) {
      const deliveredRefs = await Promise.all([...deliveredRefIds].map(id => ctx.db.get(id)));
      for (const ref of deliveredRefs) {
        if (!ref) continue;
        let person = caseBeneficiaries.get(String(ref.caseId));
        if (!person) {
          const c = await ctx.db.get(ref.caseId);
          if (c) { person = String(c.beneficiaryId); caseBeneficiaries.set(String(c._id), person); }
        }
        if (person) helpedSet.add(person);
      }
    }
    const withinCap = cases.length <= ACTIVITY_LIMIT && outcomes.length <= ACTIVITY_LIMIT && milestoneEvents.length <= ACTIVITY_LIMIT && notifications.length <= ACTIVITY_LIMIT;
    return {
      ...activity,
      uniquePeopleReached: withinCap ? reachedSet.size : undefined,
      uniquePeopleHelped: withinCap ? helpedSet.size : undefined,
      requestsSubmitted: requests.length <= ACTIVITY_LIMIT ? requests.filter(row => row.status !== "draft").length : undefined,
      casesCreated: cases.length <= ACTIVITY_LIMIT ? cases.length : undefined,
      helpRecorded: outcomes.length <= ACTIVITY_LIMIT ? outcomes.length : undefined,
      requestsWaiting: requests.length <= ACTIVITY_LIMIT ? requests.filter(row => row.status === "waiting_for_information").length : undefined,
      outcomesUnresolved: outcomes.length <= ACTIVITY_LIMIT ? outcomes.filter(row => row.resolution === "closed_unresolved").length : undefined,
      outcomesResolved: outcomes.length <= ACTIVITY_LIMIT ? outcomes.filter(row => row.resolution === "resolved").length : undefined,
      referralsSent: notifications.length <= ACTIVITY_LIMIT ? countReferralsWithEvent(notifications, "referral_destination_notified") : undefined,
      referralServicesDelivered: notifications.length <= ACTIVITY_LIMIT ? deliveredRefIds.size : undefined,
    };
  },
});

export const operationsReport = query({
  args: {
    days: v.optional(v.number()),
    region: v.optional(v.string()),
    issueCategory: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    await requireAnyRole(ctx, ["admin", "staff", "supervisor"]);
    const days = clampDays(args.days);
    const now = Date.now();
    const periodStart = now - days * MILLIS_PER_DAY;
    const regionFilter = args.region?.trim().toLowerCase() || "";
    const issueFilter = args.issueCategory?.trim().toLowerCase() || "";

    const [requests, cases, demographics, assignments, referrals, referralEvents, outcomes, events, users, activity] = await Promise.all([
      ctx.db.query("legal_help_requests").collect(),
      ctx.db.query("cases").collect(),
      ctx.db.query("case_reporting_demographics").collect(),
      ctx.db.query("case_assignments").collect(),
      ctx.db.query("referrals").collect(),
      ctx.db.query("referral_events").collect(),
      ctx.db.query("case_outcomes").collect(),
      ctx.db.query("case_events").collect(),
      ctx.db.query("users").collect(),
      messageAndAiActivity(ctx, periodStart, now),
    ]);

    const requestById = new Map(requests.map(r => [String(r._id), r]));
    const caseById = new Map(cases.map(c => [String(c._id), c]));
    const demoByCase = new Map(demographics.map(d => [String(d.caseId), d]));
    const userById = new Map(users.map(u => [String(u._id), u]));

    const availableRegions = [...new Set(requests.map(r => r.region?.trim()).filter((v): v is string => Boolean(v)))].sort();
    const availableIssues = [...new Set(requests.map(r => r.issueCategory?.trim()).filter((v): v is string => Boolean(v)))].sort();

    const matchesRequest = (r?: typeof requests[number]) => {
      if (!r) return !regionFilter && !issueFilter;
      if (regionFilter && (r.region?.trim().toLowerCase() ?? "") !== regionFilter) return false;
      if (issueFilter && (r.issueCategory?.trim().toLowerCase() ?? "") !== issueFilter) return false;
      return true;
    };
    const matchesCase = (c?: typeof cases[number]) => {
      if (!c) return false;
      return matchesRequest(requestById.get(String(c.sourceRequestId)));
    };

    const periodRequests = requests.filter(r => r.status !== "draft" && (r.submittedAt ?? r.createdAt) >= periodStart && matchesRequest(r));
    const periodCases = cases.filter(c => c.createdAt >= periodStart && matchesCase(c));
    const periodAssignments = assignments.filter(a => a.offeredAt >= periodStart && matchesCase(caseById.get(String(a.caseId))));
    const periodOutcomes = outcomes.filter(o => o.recordedAt >= periodStart && matchesCase(caseById.get(String(o.caseId))));
    const periodMilestones = events.filter(e => e.type === "delivery_milestone" && e.occurredAt >= periodStart && matchesCase(caseById.get(String(e.caseId))));
    const referralById = new Map(referrals.map(r => [String(r._id), r]));
    const periodReferralEvents = referralEvents.filter(e => {
      if (e.occurredAt < periodStart) return false;
      const ref = referralById.get(String(e.referralId));
      return ref ? matchesCase(caseById.get(String(ref.caseId))) : false;
    });

    const uniqueRequested = new Set(periodRequests.map(r => String(r.ownerId)));
    const contactAttemptedPeople = new Set<string>();
    const reachedPeople = new Set<string>();
    const helpDeliveredPeople = new Set<string>();
    const unreachableRaw = new Set<string>();
    const helpedPeople = new Set<string>();

    for (const e of periodMilestones) {
      const c = caseById.get(String(e.caseId));
      if (!c) continue;
      const person = String(c.beneficiaryId);
      const m = e.metadata?.milestone;
      if (m === "contact_attempted") contactAttemptedPeople.add(person);
      if (m === "person_reached" || m === "help_delivered") reachedPeople.add(person);
      if (m === "help_delivered") { helpDeliveredPeople.add(person); helpedPeople.add(person); }
      if (m === "unreachable") unreachableRaw.add(person);
    }
    for (const o of periodOutcomes) {
      if (o.resolution === "resolved") {
        const c = caseById.get(String(o.caseId));
        if (c) helpedPeople.add(String(c.beneficiaryId));
      }
    }
    const deliveredReferralIds = new Set(periodReferralEvents.filter(e => e.type === "referral_service_delivered").map(e => String(e.referralId)));
    for (const refId of deliveredReferralIds) {
      const ref = referralById.get(refId);
      const c = ref ? caseById.get(String(ref.caseId)) : undefined;
      if (c) helpedPeople.add(String(c.beneficiaryId));
    }
    const unreachablePeople = [...unreachableRaw].filter(p => !reachedPeople.has(p) && !helpedPeople.has(p));

    const byGender: Record<string, number> = {};
    const byAgeBand: Record<string, number> = {};
    const byRegion: Record<string, number> = {};
    const byIssue: Record<string, number> = {};
    let recordedDemoCases = 0;

    for (const r of periodRequests) {
      incrementBucket(byRegion, r.region, "Unrecorded");
      incrementBucket(byIssue, r.issueCategory, "other");
    }
    for (const c of periodCases) {
      const d = demoByCase.get(String(c._id));
      if (d?.gender || d?.ageBand) recordedDemoCases += 1;
      incrementBucket(byGender, d?.gender, "unrecorded");
      incrementBucket(byAgeBand, d?.ageBand, "unrecorded");
    }

    type HelperRow = {
      userId: string; name: string; role: string;
      offersReceived: number; offersAccepted: number; offersDeclinedOrExpired: number;
      responseHours: number[]; reachedSet: Set<string>; deliveredSet: Set<string>;
      outcomesResolved: number; outcomesUnresolved: number; openCases: number;
    };
    const helpers = new Map<string, HelperRow>();
    const ensureHelper = (userId: string, roleHint?: string) => {
      let row = helpers.get(userId);
      if (!row) {
        const u = userById.get(userId);
        row = {
          userId,
          name: u?.name || "Unnamed helper",
          role: roleHint || u?.role || "paralegal",
          offersReceived: 0, offersAccepted: 0, offersDeclinedOrExpired: 0,
          responseHours: [], reachedSet: new Set(), deliveredSet: new Set(),
          outcomesResolved: 0, outcomesUnresolved: 0, openCases: 0,
        };
        helpers.set(userId, row);
      }
      return row;
    };
    for (const a of periodAssignments) {
      const h = ensureHelper(String(a.assigneeId), a.assigneeRole);
      h.offersReceived += 1;
      if (a.status === "accepted") {
        h.offersAccepted += 1;
        if (a.respondedAt) h.responseHours.push((a.respondedAt - a.offeredAt) / 3_600_000);
      } else if (a.status === "declined" || a.status === "expired") {
        h.offersDeclinedOrExpired += 1;
      }
    }
    for (const e of periodMilestones) {
      const c = caseById.get(String(e.caseId));
      if (!c) continue;
      const h = ensureHelper(String(e.actorId));
      const m = e.metadata?.milestone;
      if (m === "person_reached" || m === "help_delivered") h.reachedSet.add(String(c.beneficiaryId));
      if (m === "help_delivered") h.deliveredSet.add(String(c.beneficiaryId));
    }
    for (const o of periodOutcomes) {
      const h = ensureHelper(String(o.recordedBy));
      if (o.resolution === "resolved") h.outcomesResolved += 1;
      else if (o.resolution === "closed_unresolved") h.outcomesUnresolved += 1;
    }
    for (const a of assignments) {
      if (a.status !== "accepted") continue;
      const c = caseById.get(String(a.caseId));
      if (!c || !matchesCase(c) || ["resolved", "closed_unresolved", "closed"].includes(c.status)) continue;
      ensureHelper(String(a.assigneeId), a.assigneeRole).openCases += 1;
    }

    const helperScorecard = [...helpers.values()]
      .map(h => ({
        userId: h.userId,
        name: h.name,
        role: h.role,
        offersReceived: h.offersReceived,
        offersAccepted: h.offersAccepted,
        offersDeclinedOrExpired: h.offersDeclinedOrExpired,
        avgResponseHours: h.responseHours.length ? average(h.responseHours) : null,
        peopleReached: h.reachedSet.size,
        helpDelivered: h.deliveredSet.size,
        outcomesResolved: h.outcomesResolved,
        outcomesUnresolved: h.outcomesUnresolved,
        openCases: h.openCases,
      }))
      .sort((a, b) => b.helpDelivered - a.helpDelivered || b.outcomesResolved - a.outcomesResolved || b.offersReceived - a.offersReceived)
      .slice(0, 50);

    return {
      days,
      periodStart,
      periodEnd: now,
      definitionVersion: REPORTING_DEFINITION_VERSION,
      availableRegions,
      availableIssues,
      funnel: {
        uniquePeopleRequested: uniqueRequested.size,
        requestsSubmitted: periodRequests.length,
        casesCreated: periodCases.length,
        uniquePeopleContactAttempted: contactAttemptedPeople.size,
        uniquePeopleReached: reachedPeople.size,
        uniquePeopleHelpDelivered: helpDeliveredPeople.size,
        uniquePeopleHelped: helpedPeople.size,
        referralsSent: countReferralsWithEvent(periodReferralEvents, "referral_destination_notified"),
        referralServicesDelivered: deliveredReferralIds.size,
      },
      unmetDemand: {
        waitingForInfo: periodRequests.filter(r => r.status === "waiting_for_information").length,
        pendingTriage: periodRequests.filter(r => r.status === "submitted" || r.status === "under_review").length,
        declinedOrExpiredOffers: periodAssignments.filter(a => a.status === "declined" || a.status === "expired").length,
        unreachablePeople: unreachablePeople.length,
        closedUnresolved: periodOutcomes.filter(o => o.resolution === "closed_unresolved").length,
        withdrawnRequests: periodRequests.filter(r => r.status === "withdrawn").length,
      },
      activity,
      demographics: {
        recordedCases: recordedDemoCases,
        totalCases: periodCases.length,
        completionRate: percentage(recordedDemoCases, periodCases.length),
        byGender,
        byAgeBand,
      },
      geography: {
        byRegion,
        byIssue,
      },
      helperScorecard,
    };
  },
});

export const generateDonorSafeSnapshot = mutation({
  args: {
    days: v.optional(v.number()),
    approveImmediately: v.optional(v.boolean()),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAnyRole(ctx, ["admin", "staff", "supervisor"]);
    if (args.approveImmediately) throw new ConvexError("Donor-safe reports require independent approval after generation.");
    const days = clampDays(args.days);
    const now = Date.now();
    const periodStart = now - days * MILLIS_PER_DAY;

    const [requests, cases, demographics, assignments, appointments, referrals, referralEvents, outcomes, feedback, reviewRequests, caseEvents, activity] = await Promise.all([
      ctx.db.query("legal_help_requests").collect(),
      ctx.db.query("cases").collect(),
      ctx.db.query("case_reporting_demographics").collect(),
      ctx.db.query("case_assignments").collect(),
      ctx.db.query("case_appointments").collect(),
      ctx.db.query("referrals").collect(),
      ctx.db.query("referral_events").collect(),
      ctx.db.query("case_outcomes").collect(),
      ctx.db.query("case_feedback").collect(),
      ctx.db.query("case_review_requests").collect(),
      ctx.db.query("case_events").collect(),
      messageAndAiActivity(ctx, periodStart, now),
    ]);

    const periodRequests = requests.filter((request) => (request.submittedAt ?? request.createdAt) >= periodStart);
    const submittedPeriodRequests = periodRequests.filter((request) => request.status !== "draft");
    const periodCases = cases.filter((caseRecord) => caseRecord.createdAt >= periodStart);
    const periodAssignments = assignments.filter((assignment) => assignment.offeredAt >= periodStart);
    const periodAppointments = appointments.filter((appointment) => appointment.createdAt >= periodStart);
    const periodReferrals = referrals.filter((referral) => referral.createdAt >= periodStart);
    const periodReferralEvents = referralEvents.filter(event => event.occurredAt >= periodStart);
    const periodOutcomes = outcomes.filter((outcome) => outcome.recordedAt >= periodStart);
    const periodFeedback = feedback.filter((record) => record.submittedAt >= periodStart);
    const periodReviews = reviewRequests.filter((review) => review.createdAt >= periodStart);
    const periodMilestones = caseEvents.filter((event) => event.type === "delivery_milestone" && event.occurredAt >= periodStart);

    const caseById = new Map(cases.map((c) => [String(c._id), c]));
    const demoByCase = new Map(demographics.map((d) => [String(d.caseId), d]));
    const referralById = new Map(referrals.map((r) => [String(r._id), r]));

    const uniqueRequested = new Set(submittedPeriodRequests.map((r) => String(r.ownerId)));
    const contactAttemptedPeople = new Set<string>();
    const reachedPeople = new Set<string>();
    const helpDeliveredPeople = new Set<string>();
    const unreachableRaw = new Set<string>();
    const helpedPeople = new Set<string>();

    for (const event of periodMilestones) {
      const c = caseById.get(String(event.caseId));
      if (!c) continue;
      const person = String(c.beneficiaryId);
      const m = event.metadata?.milestone;
      if (m === "contact_attempted") contactAttemptedPeople.add(person);
      if (m === "person_reached" || m === "help_delivered") reachedPeople.add(person);
      if (m === "help_delivered") { helpDeliveredPeople.add(person); helpedPeople.add(person); }
      if (m === "unreachable") unreachableRaw.add(person);
    }
    for (const outcome of periodOutcomes) {
      if (outcome.resolution === "resolved") {
        const c = caseById.get(String(outcome.caseId));
        if (c) helpedPeople.add(String(c.beneficiaryId));
      }
    }
    const deliveredReferralIds = new Set(periodReferralEvents.filter((e) => e.type === "referral_service_delivered").map((e) => String(e.referralId)));
    for (const refId of deliveredReferralIds) {
      const ref = referralById.get(refId);
      const c = ref ? caseById.get(String(ref.caseId)) : undefined;
      if (c) helpedPeople.add(String(c.beneficiaryId));
    }
    const unreachablePeopleCount = [...unreachableRaw].filter((p) => !reachedPeople.has(p) && !helpedPeople.has(p)).length;

    const rawByGender: Record<string, number> = {};
    const rawByAgeBand: Record<string, number> = {};
    const rawByRegion: Record<string, number> = {};
    const rawByIssue: Record<string, number> = {};
    for (const r of submittedPeriodRequests) {
      incrementBucket(rawByRegion, r.region, "Unrecorded");
      incrementBucket(rawByIssue, r.issueCategory, "other");
    }
    for (const c of periodCases) {
      const d = demoByCase.get(String(c._id));
      if (d?.gender) incrementBucket(rawByGender, d.gender);
      if (d?.ageBand) incrementBucket(rawByAgeBand, d.ageBand);
    }

    const acceptedAssignments = periodAssignments.filter((assignment) => assignment.status === "accepted");
    const acceptedReferrals = periodReferrals.filter((referral) => ["accepted", "scheduled", "service_delivered", "closed", "referred_onward"].includes(referral.status));
    const completedAppointments = periodAppointments.filter((appointment) => appointment.status === "completed");
    const resolvedCases = periodCases.filter((caseRecord) => ["resolved", "closed"].includes(caseRecord.status));
    const safeguardingCases = periodCases.filter((caseRecord) => caseRecord.priority === "safeguarding");
    const safeguardingReviews = periodReviews.filter((review) => review.reason === "safety_concern");

    const assignmentResponseHours = acceptedAssignments
      .filter((assignment) => assignment.respondedAt)
      .map((assignment) => ((assignment.respondedAt ?? assignment.offeredAt) - assignment.offeredAt) / 3_600_000);
    const responseEventTypes = new Set(["referral_accepted", "referral_declined", "referral_returned", "referral_escalated"]);
    const referralResponseHours = periodReferrals.flatMap((referral) => {
      const firstResponse = referralEvents
        .filter((event) => event.referralId === referral._id && responseEventTypes.has(event.type))
        .sort((a, b) => a.occurredAt - b.occurredAt)[0];
      return firstResponse ? [(firstResponse.occurredAt - referral.createdAt) / 3_600_000] : [];
    });

    const values = {
      periodDays: days,
      uniquePeopleRequested: suppressSmallCell(uniqueRequested.size),
      peopleContactAttempted: suppressSmallCell(contactAttemptedPeople.size),
      uniquePeopleReached: suppressSmallCell(reachedPeople.size),
      peopleHelpDelivered: suppressSmallCell(helpDeliveredPeople.size),
      uniquePeopleHelped: suppressSmallCell(helpedPeople.size),
      peopleUnreachable: suppressSmallCell(unreachablePeopleCount),
      ...(activity.helpMessages === undefined ? {} : { helpMessages: suppressSmallCell(activity.helpMessages) }),
      ...(activity.aiCalls === undefined ? {} : { aiCalls: suppressSmallCell(activity.aiCalls) }),
      ...(activity.aiCostUsd === undefined ? {} : { aiCostUsd: activity.aiCostUsd }),
      helpRecorded: suppressSmallCell(periodOutcomes.length),
      ...(() => {
        const resolved = periodOutcomes.filter(outcome => outcome.resolution === "resolved").length;
        const unresolved = periodOutcomes.filter(outcome => outcome.resolution === "closed_unresolved").length;
        const unknown = periodOutcomes.length - resolved - unresolved;
        const hideBreakdown = [resolved, unresolved, unknown].some(count => count > 0 && count < DEFAULT_SUPPRESSION_THRESHOLD);
        return {
          outcomesResolved: hideBreakdown ? null : resolved,
          outcomesUnresolved: hideBreakdown ? null : unresolved,
        };
      })(),
      requestsWaiting: (() => {
        const waiting = submittedPeriodRequests.filter(request => request.status === "waiting_for_information").length;
        const other = submittedPeriodRequests.length - waiting;
        return other > 0 && other < DEFAULT_SUPPRESSION_THRESHOLD ? null : suppressSmallCell(waiting);
      })(),
      referralsSent: suppressSmallCell(countReferralsWithEvent(periodReferralEvents, "referral_destination_notified")),
      referralServicesDelivered: suppressSmallCell(deliveredReferralIds.size),
      requestsSubmitted: suppressSmallCell(submittedPeriodRequests.length),
      casesCreated: suppressSmallCell(periodCases.length),
      openCases: suppressSmallCell(cases.filter((caseRecord) => !["resolved", "closed_unresolved", "closed"].includes(caseRecord.status)).length),
      resolvedCases: suppressSmallCell(resolvedCases.length),
      safeguardingCases: suppressSmallCell(safeguardingCases.length),
      safeguardingReviewRequests: suppressSmallCell(safeguardingReviews.length),
      assignmentAcceptanceRate: donorSafePercentage(acceptedAssignments.length, periodAssignments.length),
      averageAssignmentResponseHours: assignmentResponseHours.length >= DEFAULT_SUPPRESSION_THRESHOLD ? average(assignmentResponseHours) : null,
      appointmentsKeptRate: donorSafePercentage(completedAppointments.length, periodAppointments.length),
      referralAcceptanceRate: donorSafePercentage(acceptedReferrals.length, periodReferrals.length),
      averageReferralResponseHours: referralResponseHours.length >= DEFAULT_SUPPRESSION_THRESHOLD ? average(referralResponseHours) : null,
      referralCompletionCount: suppressSmallCell(deliveredReferralIds.size),
      feedbackAverageRating: periodFeedback.length >= DEFAULT_SUPPRESSION_THRESHOLD ? average(periodFeedback.map((record) => record.rating)) : null,
      feedbackCount: suppressSmallCell(periodFeedback.length),
      breakdowns: {
        byGender: suppressBreakdown(rawByGender),
        byAgeBand: suppressBreakdown(rawByAgeBand),
        byRegion: suppressBreakdown(rawByRegion),
        byIssue: suppressBreakdown(rawByIssue),
      },
    };

    const qualityFlags = [
      periodRequests.length < DEFAULT_SUPPRESSION_THRESHOLD ? "request_count_below_public_threshold" : "",
      periodCases.length < DEFAULT_SUPPRESSION_THRESHOLD ? "case_count_below_public_threshold" : "",
      periodFeedback.length === 0 ? "no_feedback_in_period" : "",
    ].filter(Boolean);

    const snapshotId = await ctx.db.insert("metric_snapshots", {
      periodStart,
      periodEnd: now,
      generatedBy: user._id,
      generatedAt: now,
      approvalStatus: "draft",
      definitionVersion: REPORTING_DEFINITION_VERSION,
      values,
      qualityFlags,
      publicSummary: "Aggregate Haki Yangu service snapshot. Small cells are suppressed before donor or stakeholder viewing.",
    });

    await ctx.db.insert("audit_logs", { action: "reporting.snapshot_generated", entityType: "metric_snapshot", entityId: snapshotId, userId: user._id, timestamp: now, metadata: { periodDays: days, definitionVersion: REPORTING_DEFINITION_VERSION, changedFieldNames: ["approvalStatus"] } });
    return { snapshotId, approvalStatus: "draft", values, qualityFlags };
  },
});

export const approveSnapshot = mutation({
  args: {
    snapshotId: v.id("metric_snapshots"),
    note: v.string(),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAnyRole(ctx, ["admin", "supervisor"]);
    const snapshot = await ctx.db.get(args.snapshotId);
    if (!snapshot) throw new ConvexError("Metric snapshot not found.");
    if (snapshot.generatedBy === user._id) throw new ConvexError("A different administrator or supervisor must approve this report.");
    if (snapshot.approvalStatus !== "draft") throw new ConvexError("Only draft reports can be approved.");
    if (args.note.trim().length < 10) throw new ConvexError("Record the disclosure review and approval reason.");
    await ctx.db.patch(snapshot._id, {
      approvalStatus: "approved",
      approvedBy: user._id,
      approvedAt: Date.now(),
      reviewNote: args.note.trim(),
    });
    await ctx.db.insert("audit_logs", { action: "reporting.snapshot_approved", entityType: "metric_snapshot", entityId: snapshot._id, userId: user._id, timestamp: Date.now(), metadata: { generatedBy: snapshot.generatedBy, changedFieldNames: ["approvalStatus", "approvedBy", "approvedAt", "reviewNote"] } });
    return { success: true };
  },
});

export const rejectSnapshot = mutation({
  args: { snapshotId: v.id("metric_snapshots"), reason: v.string() },
  handler: async (ctx, args) => {
    const { user } = await requireAnyRole(ctx, ["admin", "supervisor"]);
    const snapshot = await ctx.db.get(args.snapshotId);
    if (!snapshot || snapshot.approvalStatus !== "draft") throw new ConvexError("Only draft reports can be rejected.");
    if (snapshot.generatedBy === user._id) throw new ConvexError("A different reviewer must reject this report.");
    if (args.reason.trim().length < 10) throw new ConvexError("Record the rejection reason.");
    const now = Date.now();
    await ctx.db.patch(snapshot._id, { approvalStatus: "rejected", rejectedBy: user._id, rejectedAt: now, reviewNote: args.reason.trim() });
    await ctx.db.insert("audit_logs", { action: "reporting.snapshot_rejected", entityType: "metric_snapshot", entityId: snapshot._id, userId: user._id, timestamp: now, metadata: { changedFieldNames: ["approvalStatus", "reviewNote"] } });
    return { success: true };
  },
});

export const recordShareInitiated = mutation({
  args: { snapshotId: v.id("metric_snapshots") },
  handler: async (ctx, args) => {
    const { user } = await requireAnyRole(ctx, ["admin", "staff", "supervisor"]);
    const snapshot = await ctx.db.get(args.snapshotId);
    if (!snapshot || snapshot.approvalStatus !== "approved") throw new ConvexError("Only approved reports may be shared.");
    const now = Date.now();
    const id = await ctx.db.insert("report_share_events", { snapshotId: snapshot._id, initiatedBy: user._id, initiatedAt: now, channel: "device_share_sheet" });
    await ctx.db.insert("audit_logs", { action: "reporting.share_initiated", entityType: "metric_snapshot", entityId: snapshot._id, userId: user._id, timestamp: now, metadata: { shareEventId: id } });
    return id;
  },
});

export const listShareEvents = query({
  args: { snapshotId: v.id("metric_snapshots") },
  handler: async (ctx, args) => {
    await requireAnyRole(ctx, ["admin", "staff", "supervisor"]);
    return await ctx.db.query("report_share_events").withIndex("by_snapshot", (q) => q.eq("snapshotId", args.snapshotId)).order("desc").take(20);
  },
});

export const listSnapshots = query({
  args: {
    status: v.optional(v.union(v.literal("draft"), v.literal("approved"), v.literal("rejected"))),
  },
  handler: async (ctx, args) => {
    const actor = await requireAnyRole(ctx, ["admin", "staff", "supervisor", "stakeholder", "donor"]);
    const actorRoles = await getActiveRoles(ctx, actor.user._id);
    const hasOperationsReportingRole = actorRoles.some((role) => ["admin", "staff", "supervisor"].includes(role));
    const hasExternalReportingRole = actorRoles.some((role) => ["stakeholder", "donor"].includes(role));
    const externalReportingOnly = hasExternalReportingRole && !hasOperationsReportingRole;
    const status = externalReportingOnly ? "approved" : args.status ?? "approved";
    const snapshots = await ctx.db
      .query("metric_snapshots")
      .withIndex("by_status_generated", (q) => q.eq("approvalStatus", status))
      .order("desc")
      .take(12);

    return snapshots.map((snapshot) => ({
      _id: snapshot._id,
      periodStart: snapshot.periodStart,
      periodEnd: snapshot.periodEnd,
      generatedAt: snapshot.generatedAt,
      approvalStatus: snapshot.approvalStatus,
      definitionVersion: snapshot.definitionVersion,
      values: externalReportingOnly ? externalImpactValues(snapshot.values) : externalImpactValues(snapshot.values),
      breakdowns: externalImpactBreakdowns(snapshot.values),
      qualityFlags: externalReportingOnly ? snapshot.qualityFlags.filter(flag => ["request_count_below_public_threshold", "case_count_below_public_threshold", "no_feedback_in_period"].includes(flag)) : snapshot.qualityFlags,
      publicSummary: externalReportingOnly ? "Approved summary figures. Small groups are hidden to protect people’s privacy." : snapshot.publicSummary,
      generatedBy: externalReportingOnly ? undefined : snapshot.generatedBy,
      approvedBy: externalReportingOnly ? undefined : snapshot.approvedBy,
      approvedAt: snapshot.approvedAt,
      reviewNote: externalReportingOnly ? undefined : snapshot.reviewNote,
    }));
  },
});

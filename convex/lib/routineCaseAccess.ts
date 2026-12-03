import type { Doc } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { isParalegalReady } from "./paralegalAccess";

type Ctx = MutationCtx | QueryCtx;
// Continuing access is distinct from accepting new work. Paused availability,
// a full capacity limit or an intake review expiry must not silently abandon an
// existing client. Professional suspension and revoked sharing/affiliation do
// stop private access. This helper grants no new participant or manager rights.
export async function hasCurrentRoutineCasePermission(
  ctx: Ctx,
  participant: Doc<"case_participants">,
  record: Doc<"cases">,
) {
  if (
    record.creationSource !== "automatic" ||
    !["paralegal", "provider_staff"].includes(participant.role)
  )
    return true;
  if (participant.status !== "active") return false;
  const user = await ctx.db.get(participant.userId),
    request = await ctx.db.get(record.sourceRequestId);
  if (
    !user ||
    user.isDeleted ||
    !request ||
    request.status !== "converted_to_case" ||
    request.ownerId !== record.beneficiaryId
  )
    return false;
  const consents = await ctx.db
    .query("help_routing_consents")
    .withIndex("by_request", (q) => q.eq("requestId", request._id))
    .collect();
  const consent = consents.find(
    (item) =>
      item.status === "accepted" &&
      item.providerId === participant.userId &&
      item.caseId === record._id &&
      item.ownerId === record.beneficiaryId &&
      item.organizationId === participant.organizationId,
  );
  if (!consent?.assignmentId) return false;
  const [assignment, profile] = await Promise.all([
    ctx.db.get(consent.assignmentId),
    ctx.db.get(consent.providerProfileId),
  ]);
  if (
    !assignment ||
    assignment.status !== "accepted" ||
    assignment.caseId !== record._id ||
    assignment.assigneeId !== participant.userId ||
    assignment.routingConsentId !== consent._id ||
    assignment.assigneeRole !== participant.role ||
    assignment.organizationId !== participant.organizationId ||
    !profile ||
    profile.status === "suspended" ||
    profile.userId !== participant.userId ||
    profile.organizationId !== participant.organizationId
  )
    return false;
  const memberships = await ctx.db
    .query("role_assignments")
    .withIndex("by_user_status", (q) =>
      q.eq("userId", participant.userId).eq("status", "active"),
    )
    .collect();
  if (participant.role === "paralegal") {
    const application = await ctx.db
      .query("paralegal_applications")
      .withIndex("by_email", (q) => q.eq("email", user.email.toLowerCase()))
      .order("desc")
      .first();
    if (!isParalegalReady(application)) return false;
  }
  if (participant.organizationId) {
    const organization = await ctx.db.get(participant.organizationId);
    return (
      !!organization &&
      organization.verificationStatus === "verified" &&
      organization.referralAgreementStatus === "active" &&
      organization.safeguardingReady === true &&
      !!organization.dataSharingAgreementVersion &&
      organization.dataSharingAgreementVersion ===
        consent.organizationAgreementVersion &&
      memberships.some(
        (item) =>
          item.organizationId === participant.organizationId &&
          item.role === participant.role,
      )
    );
  }
  return (
    participant.role === "paralegal" &&
    user.role === "paralegal" &&
    participant.scopeReviewDecision === "independent" &&
    !memberships.some(
      (item) =>
        (item.role === "paralegal" || item.role === "provider_staff") &&
        item.organizationId,
    )
  );
}

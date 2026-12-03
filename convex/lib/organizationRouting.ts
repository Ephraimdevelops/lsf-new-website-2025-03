import { ConvexError } from "convex/values";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import { routingAffiliation } from "./routineRouting";

// Coordinator authority is scoped operational authority, not blanket case access.
export async function currentCoordinator(
  ctx: MutationCtx | QueryCtx,
  userId: Id<"users">,
  organizationId: Id<"justice_service_organizations">,
) {
  const grant = await ctx.db
    .query("organization_coordinator_grants")
    .withIndex("by_organization_user", (q) =>
      q.eq("organizationId", organizationId).eq("userId", userId),
    )
    .unique();
  if (!grant || grant.status !== "active" || grant.validUntil <= Date.now())
    return null;
  const affiliation = await routingAffiliation(ctx, { userId, organizationId });
  return affiliation ? { grant, affiliation } : null;
}
export async function requireCoordinator(
  ctx: MutationCtx | QueryCtx,
  userId: Id<"users">,
  organizationId: Id<"justice_service_organizations">,
) {
  const coordinator = await currentCoordinator(ctx, userId, organizationId);
  if (!coordinator)
    throw new ConvexError(
      "Current organisation coordinator authority is required.",
    );
  return coordinator;
}

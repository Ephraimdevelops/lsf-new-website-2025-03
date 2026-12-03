import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { writeAudit } from "./hakiYangu";
export async function cancelOrdinaryHelpExceptions(
  ctx: MutationCtx,
  requestId: Id<"legal_help_requests">,
  actorId: Id<"users">,
) {
  const rows = await ctx.db
    .query("help_exceptions")
    .withIndex("by_request", (q) => q.eq("requestId", requestId))
    .collect();
  for (const row of rows) {
    if (
      row.scope !== "support" ||
      !["open", "in_progress"].includes(row.status)
    )
      continue;
    await ctx.db.patch(row._id, { status: "cancelled", followUpAt:undefined, updatedAt: Math.max(Date.now(),row.updatedAt+1) });
    await writeAudit(
      ctx,
      actorId,
      "help_exception.cancelled_on_withdrawal",
      "help_exception",
      row._id,
      { requestId },
    );
  }
}

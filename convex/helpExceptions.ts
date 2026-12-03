import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { mutation, query } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { getActiveRoles, requireAnyRole } from "./lib/auth";
import { normalizeText } from "./lib/security";
import { writeAudit } from "./lib/hakiYangu";
import { createNotification } from "./lib/notifications";
const scopeValidator = v.union(v.literal("support"), v.literal("safeguarding"));
async function requireExceptionRole(
  ctx: MutationCtx | QueryCtx,
  scope: "support" | "safeguarding",
) {
  return await requireAnyRole(
    ctx,
    scope === "safeguarding"
      ? ["admin", "supervisor", "safeguarding_officer"]
      : ["admin", "staff", "supervisor"],
  );
}
export const queue = query({
  args: {
    scope: scopeValidator,
    status: v.union(
      v.literal("open"),
      v.literal("in_progress"),
      v.literal("resolved"),
      v.literal("cancelled"),
    ),
    paginationOpts: paginationOptsValidator,
    dueOnly:v.optional(v.boolean()),
    refresh:v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    await requireExceptionRole(ctx, args.scope);
    if(args.dueOnly&&!['open','in_progress'].includes(args.status))throw new ConvexError("Choose an active queue for follow-up work.");
    const checkedAt=Date.now();
    const source=args.dueOnly
      ? ctx.db.query("help_exceptions").withIndex("by_scope_status_follow_up",q=>q.eq("scope",args.scope).eq("status",args.status).gt("followUpAt",0).lte("followUpAt",checkedAt))
      : ctx.db.query("help_exceptions").withIndex("by_scope_status",q=>q.eq("scope",args.scope).eq("status",args.status));
    const page=await source.order("asc").paginate(args.paginationOpts);
    return {
      ...page,
      checkedAt,
      page: await Promise.all(
        page.page.map(async (e) => {
          const request = await ctx.db.get(e.requestId);
          return {
            id: e._id,
            reference: request?.publicId,
            reason: e.reason,
            status: e.status,
            assignedTo: e.assignedTo,
            createdAt: e.createdAt,
            updatedAt: e.updatedAt,
            followUpAt:e.followUpAt,
            followUpDue:typeof e.followUpAt==="number"&&e.followUpAt<=checkedAt&&['open','in_progress'].includes(e.status),
          };
        }),
      ),
    };
  },
});
export const claim = mutation({
  args: { id: v.id("help_exceptions") },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.id);
    if (!row) throw new ConvexError("Support request not found.");
    const { user } = await requireExceptionRole(ctx, row.scope);
    if (row.status !== "open" && row.status !== "in_progress")
      throw new ConvexError("This support request is no longer open.");
    if (row.assignedTo && row.assignedTo !== user._id)
      throw new ConvexError(
        "Another authorised colleague is handling this request.",
      );
    if (!row.assignedTo) {
      await ctx.db.patch(row._id, {
        status: "in_progress",
        assignedTo: user._id,
        updatedAt: Math.max(Date.now(), row.updatedAt + 1),
      });
      await writeAudit(
        ctx,
        user._id,
        "help_exception.claimed",
        "help_exception",
        row._id,
      );
    }
    return { id: row._id };
  },
});
export const detail = query({
  args: { id: v.id("help_exceptions") },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.id);
    if (!row) throw new ConvexError("Support request not found.");
    const { user } = await requireExceptionRole(ctx, row.scope);
    if (row.assignedTo !== user._id)
      throw new ConvexError(
        "Take responsibility for this exception before opening its private details.",
      );
    const request = await ctx.db.get(row.requestId);
    if (row.status === "cancelled" || request?.status === "withdrawn")
      return { exception: row, request: null, withdrawn: true };
    return {
      exception: row,
      withdrawn: false,
      request: request
        ? {
            id: request._id,
            reference: request.publicId,
            description: request.description,
            region: request.region,
            district: request.district,
            preferredLanguage: request.preferredLanguage,
            preferredLanguageOther: request.preferredLanguageOther,
            safeContactMethod: request.safeContactMethod,
            safeContactValue:
              request.safeContactMethod &&
              ["phone", "sms", "email"].includes(request.safeContactMethod)
                ? request.safeContactValue
                : undefined,
            urgency: request.urgency,
            status: request.status,
          }
        : null,
    };
  },
});
export const respond = mutation({
  args: {
    id: v.id("help_exceptions"),
    expectedUpdatedAt: v.number(),
    reply: v.string(),
  },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.id);
    if (!row) throw new ConvexError("Support request not found.");
    const { user } = await requireExceptionRole(ctx, row.scope);
    if (
      row.assignedTo !== user._id ||
      row.status !== "in_progress" ||
      row.updatedAt !== args.expectedUpdatedAt
    )
      throw new ConvexError(
        "Open the latest exception assigned to you before answering.",
      );
    const request = await ctx.db.get(row.requestId);
    if (!request || request.status === "withdrawn")
      throw new ConvexError(
        "The assistance request was withdrawn. Do not send a reply.",
      );
    const reply = normalizeText(args.reply, "Reply to the person", 3000);
    if (reply.length < 10)
      throw new ConvexError("Give a useful reply of at least 10 characters.");
    const now = Math.max(Date.now(), row.updatedAt + 1);
    await ctx.db.patch(row._id, {
      reply,
      status: "resolved",
      resolvedAt: now,
      followUpAt:undefined,
      updatedAt: now,
    });
    await writeAudit(
      ctx,
      user._id,
      "help_exception.answered",
      "help_exception",
      row._id,
      { requestId: row.requestId },
    );
    await createNotification(ctx, {
      userId: row.ownerId,
      type: "request.replied",
      titleKey: "notifications.update.title",
      bodyKey: "notifications.update.body",
      resourceType: "legal_help_request",
      resourceId: row.requestId,
    });
    return { status: "resolved" as const };
  },
});

export const assignees = query({
  args: { scope: scopeValidator },
  handler: async (ctx, args) => {
    await requireAnyRole(ctx, ["admin", "supervisor"]);
    await requireExceptionRole(ctx, args.scope);
    const roles =
      args.scope === "safeguarding"
        ? (["admin", "supervisor", "safeguarding_officer"] as const)
        : (["admin", "staff", "supervisor"] as const);
    const ids = new Set<Id<"users">>();
    let truncated = false;
    for (const role of roles) {
      const roots = role === "supervisor" ? [] : await ctx.db
        .query("users")
        .withIndex("by_role", (q) => q.eq("role", role))
        .take(101);
      const assignments = await ctx.db
        .query("role_assignments")
        .withIndex("by_role_status", (q) =>
          q.eq("role", role).eq("status", "active"),
        )
        .take(101);
      truncated ||= roots.length > 100 || assignments.length > 100;
      roots.slice(0, 100).forEach((user) => ids.add(user._id));
      assignments.slice(0, 100).forEach((item) => ids.add(item.userId));
    }
    const candidates = [];
    for (const id of ids) {
      const user = await ctx.db.get(id);
      if (!user || user.isDeleted) continue;
      const active = await getActiveRoles(ctx, id);
      if (roles.some((role) => active.includes(role)))
        candidates.push({ id: user._id, name: user.name });
    }
    candidates.sort((a, b) => a.name.localeCompare(b.name));
    return {
      candidates: candidates.slice(0, 100),
      truncated: truncated || candidates.length > 100,
    };
  },
});
export const release = mutation({
  args: { id: v.id("help_exceptions"), expectedUpdatedAt: v.number() },
  handler: async (ctx, args) => {
    const row = await ctx.db.get(args.id);
    if (!row) throw new ConvexError("Support request not found.");
    const { user } = await requireExceptionRole(ctx, row.scope);
    if (
      row.status !== "in_progress" ||
      row.assignedTo !== user._id ||
      row.updatedAt !== args.expectedUpdatedAt
    )
      throw new ConvexError(
        "Open the latest exception assigned to you before releasing it.",
      );
    await ctx.db.patch(row._id, {
      status: "open",
      assignedTo: undefined,
      updatedAt: Math.max(Date.now(), row.updatedAt + 1),
    });
    await writeAudit(
      ctx,
      user._id,
      "help_exception.released",
      "help_exception",
      row._id,
      { requestId: row.requestId },
    );
    return { status: "open" as const };
  },
});
export const reassign = mutation({
  args: {
    id: v.id("help_exceptions"),
    expectedUpdatedAt: v.number(),
    assigneeId: v.id("users"),
    reason: v.union(
      v.literal("workload"),
      v.literal("coverage"),
      v.literal("absence"),
      v.literal("specialist"),
      v.literal("conflict"),
    ),
  },
  handler: async (ctx, args) => {
    const { user } = await requireAnyRole(ctx, ["admin", "supervisor"]);
    const row = await ctx.db.get(args.id);
    if (!row) throw new ConvexError("Support request not found.");
    await requireExceptionRole(ctx, row.scope);
    if (
      !["open", "in_progress"].includes(row.status) ||
      row.updatedAt !== args.expectedUpdatedAt
    )
      throw new ConvexError(
        "Open the latest active exception before reassigning it.",
      );
    const assignee = await ctx.db.get(args.assigneeId);
    if (!assignee || assignee.isDeleted)
      throw new ConvexError("The selected colleague is unavailable.");
    const active = await getActiveRoles(ctx, assignee._id),
      roles =
        row.scope === "safeguarding"
          ? ["admin", "supervisor", "safeguarding_officer"]
          : ["admin", "staff", "supervisor"];
    if (!roles.some((role) => active.some((value) => value === role)))
      throw new ConvexError(
        "The selected colleague does not have access to this exception scope.",
      );
    const reason = args.reason;
    if (
      !["workload", "coverage", "absence", "specialist", "conflict"].includes(
        reason,
      )
    )
      throw new ConvexError("Choose a reassignment reason.");
    if (row.assignedTo === assignee._id)
      return { status: "in_progress" as const };
    await ctx.db.patch(row._id, {
      status: "in_progress",
      assignedTo: assignee._id,
      updatedAt: Math.max(Date.now(), row.updatedAt + 1),
    });
    await writeAudit(
      ctx,
      user._id,
      "help_exception.reassigned",
      "help_exception",
      row._id,
      { previousAssignee: row.assignedTo, newAssignee: assignee._id, reason },
    );
    return { status: "in_progress" as const };
  },
});

// Follow-up is an internal work marker, not a service SLA or notification.
export const setFollowUp=mutation({
 args:{id:v.id("help_exceptions"),expectedUpdatedAt:v.number(),delayHours:v.union(v.literal(1),v.literal(4),v.literal(24),v.literal(72),v.null())},
 handler:async(ctx,args)=>{
  const row=await ctx.db.get(args.id);
  if(!row)throw new ConvexError("Support request not found.");
  const {user}=await requireExceptionRole(ctx,row.scope);
  if(row.assignedTo!==user._id||row.status!=="in_progress"||row.updatedAt!==args.expectedUpdatedAt)throw new ConvexError("Open the latest work assigned to you before changing follow-up.");
  const request=await ctx.db.get(row.requestId);
  if(!request||request.status==="withdrawn")throw new ConvexError("This assistance request is no longer available for follow-up.");
  if(args.delayHours!==null&&![1,4,24,72].includes(args.delayHours))throw new ConvexError("Choose a supported follow-up interval.");
  const followUpAt=args.delayHours===null?undefined:Date.now()+args.delayHours*3600000;
  await ctx.db.patch(row._id,{followUpAt,updatedAt:Math.max(Date.now(),row.updatedAt+1)});
  await writeAudit(ctx,user._id,"help_exception.follow_up_changed","help_exception",row._id,{followUpAt:followUpAt??null});
  return {followUpAt:followUpAt??null};
 }
});

import { internalMutation } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { requireAuthenticatedUser } from "./lib/auth";
import { enforceRateLimit } from "./lib/rateLimits";
import { writeAudit } from "./lib/hakiYangu";
export const authorize = internalMutation({
  args: { inquiryId: v.string(), locale: v.union(v.literal("sw"), v.literal("en")) },
  handler: async (ctx, args) => {
    const { user } = await requireAuthenticatedUser(ctx);
    if (typeof args.inquiryId !== "string" || !/^[a-zA-Z0-9_-]{8,100}$/.test(args.inquiryId)) throw new ConvexError("Invalid inquiry identifier");
    if (process.env.HAKI_INTAKE_CLARIFICATION_ENABLED !== "true") return false;
    await enforceRateLimit(ctx, `intake-clarification-hour:${user._id}`, 6, 3600000);
    await enforceRateLimit(ctx, `intake-clarification-day:${user._id}`, 30, 86400000);
    await enforceRateLimit(ctx, `intake-clarification-inquiry:${user._id}:${args.inquiryId}`, 3, 86400000);
    await writeAudit(ctx, user._id, "intake.ai_assistance_requested", "user", user._id, { version: "intake-clarification-v1", locale: args.locale });
    return true;
  },
});

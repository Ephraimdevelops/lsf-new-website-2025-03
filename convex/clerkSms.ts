import { v } from "convex/values";
import { internal } from "./_generated/api";
import { httpAction, internalMutation } from "./_generated/server";
import { clerkSmsEvent, validClerkSmsSignature } from "./lib/clerkSms";
import { submitNextSms, tanzanianSmsRecipient } from "./lib/nextSms";

export const claim = internalMutation({
  args: { reference: v.string() },
  handler: async (ctx, { reference }) => {
    const existing = await ctx.db.query("clerk_sms_attempts")
      .withIndex("by_reference", (q) => q.eq("reference", reference)).unique();
    if (existing) return null;
    const now = Date.now();
    const recent = await ctx.db.query("clerk_sms_attempts")
      .withIndex("by_created", (q) => q.gte("createdAt", now - 86_400_000)).take(20);
    if (recent.length >= 20) return null;
    return ctx.db.insert("clerk_sms_attempts", { reference, createdAt: now, status: "sending" });
  },
});

export const finish = internalMutation({
  args: {
    attempt: v.id("clerk_sms_attempts"),
    status: v.union(v.literal("submitted"), v.literal("rejected"), v.literal("unconfirmed")),
  },
  handler: async (ctx, { attempt, status }) => { await ctx.db.patch(attempt, { status }); },
});

export const purge = internalMutation({
  args: {},
  handler: async (ctx) => {
    const expired = await ctx.db.query("clerk_sms_attempts")
      .withIndex("by_created", (q) => q.lt("createdAt", Date.now() - 7 * 86_400_000)).take(100);
    for (const attempt of expired) await ctx.db.delete(attempt._id);
  },
});

export const webhook = httpAction(async (ctx, request) => {
  const secret = process.env.HAKI_CLERK_SMS_SIGNING_SECRET;
  const instanceId = process.env.HAKI_CLERK_SMS_INSTANCE_ID;
  const token = process.env.HAKI_NEXTSMS_TOKEN;
  const sender = process.env.HAKI_NEXTSMS_SENDER;
  const recipients: string | undefined = process.env.HAKI_CLERK_SMS_PILOT_RECIPIENTS;
  if (process.env.HAKI_CLERK_SMS_PILOT_ENABLED !== "true" || !secret || !instanceId || !token || !sender || !recipients) {
    return new Response(null, { status: 503 });
  }

  const raw = await request.text();
  if (raw.length > 8192) return new Response(null, { status: 413 });
  if (!await validClerkSmsSignature(secret, raw, request.headers)) return new Response(null, { status: 401 });
  let event;
  try {
    event = clerkSmsEvent(raw, instanceId);
  } catch {
    return new Response(null, { status: 400 });
  }
  if (!event) return new Response(null, { status: 204 });
  const recipient = tanzanianSmsRecipient(event.to);
  if (!recipient || !recipients.split(",").some((number) => tanzanianSmsRecipient(number) === recipient)) {
    return new Response(null, { status: 204 });
  }

  const attempt = await ctx.runMutation(internal.clerkSms.claim, { reference: event.reference });
  if (!attempt) return new Response(null, { status: 204 });
  const result = await submitNextSms({ token, sender, mode: "live" }, event);
  const status = result.status === "submitted" ? "submitted"
    : result.status === "unconfirmed" ? "unconfirmed" : "rejected";
  await ctx.runMutation(internal.clerkSms.finish, { attempt, status });
  return new Response(null, { status: 204 });
});

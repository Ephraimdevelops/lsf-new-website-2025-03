"use node";
import OpenAI from "openai";
import { ConvexError, v } from "convex/values";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import { meteredAi } from "./lib/meteredAi";
import { clarificationPayload, clarificationResult, parseIntakeInterpretation, intakeInterpretationInstructions, INTAKE_INTERPRETATION_SCHEMA, INTAKE_CLARIFICATION_POLICY } from "../shared/intakeClarification";
import type { ClarificationResult } from "../shared/intakeClarification";
export const interpret = action({
  args: { inquiryId: v.string(), context: v.any(), locale: v.union(v.literal("sw"), v.literal("en")), consent: v.boolean(), round: v.number() },
  handler: async (ctx, args): Promise<ClarificationResult> => {
    if (!await ctx.auth.getUserIdentity()) throw new ConvexError("Sign in to use optional AI assistance");
    if (typeof args.inquiryId !== "string" || !/^[a-zA-Z0-9_-]{8,100}$/.test(args.inquiryId)) throw new ConvexError("Invalid inquiry identifier");
    if (!args.consent) throw new ConvexError("AI assistance requires permission");
    if (!Number.isInteger(args.round) || args.round < 0 || args.round >= INTAKE_CLARIFICATION_POLICY.maxRounds) throw new ConvexError("Continue with the short manual form");
    const payload = clarificationPayload(args.context, args.locale), manual = clarificationResult(payload);
    if (process.env.HAKI_INTAKE_CLARIFICATION_ENABLED !== "true" || !process.env.OPENAI_API_KEY) return manual;
    // One supported, priced model. No automatic expensive fallback or retries.
    const model = process.env.HAKI_INTAKE_CLARIFICATION_MODEL || INTAKE_CLARIFICATION_POLICY.model;
    if (model !== INTAKE_CLARIFICATION_POLICY.model) return manual;
    try {
      if (!await ctx.runMutation(internal.intakeClarification.authorize, { inquiryId: args.inquiryId, locale: args.locale })) return manual;
      const request = {model,store:false,service_tier:"default" as const,reasoning:{effort:"none" as const},max_output_tokens:INTAKE_CLARIFICATION_POLICY.maxOutputTokens,instructions:intakeInterpretationInstructions(args.locale),input:JSON.stringify(payload),text:{format:{type:"json_schema" as const,name:"intake_interpretation",strict:true,schema:INTAKE_INTERPRETATION_SCHEMA}}};
      const client = new OpenAI({apiKey:process.env.OPENAI_API_KEY,timeout:INTAKE_CLARIFICATION_POLICY.timeoutMs,maxRetries:0});
      const result = await meteredAi(ctx,{feature:"intake_clarification",model,input:request,maxOutputTokens:INTAKE_CLARIFICATION_POLICY.maxOutputTokens},()=>client.responses.create(request));
      if (result.status !== "completed" || !result.output_text) return manual;
      return clarificationResult(payload,parseIntakeInterpretation(JSON.parse(result.output_text)));
    } catch { return manual; } // No raw text/provider diagnostics in logs or UI.
  },
});

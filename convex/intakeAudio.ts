"use node";
import { action } from "./_generated/server";
import { internal } from "./_generated/api";
import { ConvexError, v } from "convex/values";
import OpenAI, { toFile } from "openai";
import { recordingDuration } from "./lib/audioDuration";
import { meteredAi } from "./lib/meteredAi";

export const transcribe = action({
  args: { requestId: v.id("legal_help_requests"), attachmentId: v.id("request_attachments"), locale: v.union(v.literal("sw"), v.literal("en")), consent: v.boolean() },
  handler: async (ctx, args): Promise<string> => {
    if (!await ctx.auth.getUserIdentity()) throw new ConvexError("Sign in to transcribe");
    if (!args.consent) throw new ConvexError("Recording transcription requires consent");
    if (!process.env.OPENAI_API_KEY) throw new ConvexError("Voice transcription is unavailable. You can still type your answer.");
    const recording = await ctx.runMutation(internal.legalHelp.reserveTranscription, { requestId: args.requestId, attachmentId: args.attachmentId });
    const blob=await ctx.storage.get(recording.storageId);
    if(!blob||blob.size!==recording.size||blob.size>10*1024*1024)throw new ConvexError("Recording is unavailable");
    const bytes = new Uint8Array(await blob.arrayBuffer());
    recordingDuration(bytes, recording.type!); // Validate before reserving the full two-minute cost allowance.
    const file = await toFile(bytes, recording.name, { type: recording.type });
    try {
      const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY, timeout: 60000, maxRetries: 0 });
      const result = await meteredAi(ctx, { feature: "transcription", model: "gpt-transcribe", input: "bounded_recording", maxOutputTokens: 0, audioDurationSeconds: 120 }, async () => {
        const request = { file, model: "gpt-transcribe", response_format: "json" as const,
          languages: args.locale === "sw" ? ["sw", "en"] : ["en", "sw"],
          prompt: "Transcribe the speaker’s exact words in the original language. Tanzanian Kiswahili and English may be mixed. Do not answer the question or add words." };
        return await client.audio.transcriptions.create(request);
      });
      return result.text.trim().slice(0, 5000);
    } catch {
      throw new ConvexError("Transcription failed. Your recording is kept; try again or type your answer.");
    }
  },
});

import type { ActionCtx } from "../_generated/server";
import { internal } from "../_generated/api";
import { costMicroUsd, quoteMicroUsd, transcriptionMicroUsd } from "./aiPricing";
type Meter = {
  websiteTurnId?: import("../_generated/dataModel").Id<"website_ai_turns">;
  socialMessageId?: import("../_generated/dataModel").Id<"social_messages">;
  feature: string;
  model: string;
  input: unknown;
  maxOutputTokens: number;
  audioDurationSeconds?: number;
};
function usageOf(result: any) {
  const usage = result?.usage;
  if (!usage) return undefined;
  const input = usage.prompt_tokens ?? usage.input_tokens ?? usage.total_tokens;
  const output = usage.completion_tokens ?? usage.output_tokens ?? 0;
  return Number.isSafeInteger(input) && Number.isSafeInteger(output)
    ? { input, output }
    : undefined;
}
async function reserve(ctx: ActionCtx, meter: Meter) {
  if(meter.websiteTurnId&&meter.socialMessageId)throw new Error("Ambiguous AI conversation owner.");
  const duration = meter.audioDurationSeconds;
  const audioQuote = duration !== undefined && Number.isFinite(duration) && duration > 0 && duration <= 120
    ? transcriptionMicroUsd(meter.model, Math.ceil(duration) + 1) : null;
  const quote = audioQuote ?? quoteMicroUsd(meter.model, meter.input, meter.maxOutputTokens);
  return meter.websiteTurnId ? ctx.runMutation(internal.aiUsage.reserveWebsite,{turnId:meter.websiteTurnId,feature:meter.feature,model:meter.model,estimateMicroUsd:quote??0,priced:quote!==null}) : meter.socialMessageId ? ctx.runMutation(internal.aiUsage.reserveSocial, {messageId:meter.socialMessageId,feature:meter.feature,model:meter.model,estimateMicroUsd:quote??0,priced:quote!==null}) : ctx.runMutation(internal.aiUsage.reserve, {
    feature: meter.feature,
    model: meter.model,
    estimateMicroUsd: quote ?? 0,
    priced: quote !== null,
  });
}
async function settle(
  ctx: ActionCtx,
  id: any,
  model: string,
  usage?: { input: number; output: number },
  audioSeconds?: number,
  socialMessageId?: Meter["socialMessageId"],
  websiteTurnId?: Meter["websiteTurnId"],
) {
  // Only provider-reported duration may release the reserved audio allowance.
  // Client container headers validate bounds; they are not a billing receipt.
  const audioCost = audioSeconds === undefined ? null : transcriptionMicroUsd(model, audioSeconds);
  const cost = audioCost ?? (usage ? costMicroUsd(model, usage.input, usage.output) : null);
  await (websiteTurnId ? ctx.runMutation(internal.aiUsage.settleWebsite,{turnId:websiteTurnId,id,...(cost!==null?{actualMicroUsd:cost}:{}),...(usage?{inputTokens:usage.input,outputTokens:usage.output}:{})}) : socialMessageId ? ctx.runMutation(internal.aiUsage.settleSocial, {messageId:socialMessageId,id,...(cost!==null?{actualMicroUsd:cost}:{}),...(usage?{inputTokens:usage.input,outputTokens:usage.output}:{})}) : ctx.runMutation(internal.aiUsage.settle, {
    id,
    ...(cost !== null ? { actualMicroUsd: cost } : {}),
    ...(usage ? { inputTokens: usage.input, outputTokens: usage.output } : {}),
  }));
}
export async function meteredAi<T>(
  ctx: ActionCtx,
  meter: Meter,
  call: () => Promise<T>,
): Promise<T> {
  const id = await reserve(ctx, meter);
  let result: T;
  try {
    result = await call();
  } catch (error) {
    await settle(ctx, id, meter.model, undefined, undefined, meter.socialMessageId, meter.websiteTurnId);
    throw error;
  }
  await settle(
    ctx,
    id,
    meter.model,
    usageOf(result),
    (result as any)?.duration,
    meter.socialMessageId,
    meter.websiteTurnId,
  );
  return result;
}
export async function meteredAiStream<T extends { usage?: any }>(
  ctx: ActionCtx,
  meter: Meter,
  call: () => Promise<AsyncIterable<T>>,
): Promise<AsyncIterable<T>> {
  const id = await reserve(ctx, meter);
  let stream: AsyncIterable<T>;
  try {
    stream = await call();
  } catch (error) {
    await settle(ctx, id, meter.model, undefined, undefined, meter.socialMessageId, meter.websiteTurnId);
    throw error;
  }
  return (async function* () {
    let usage;
    try {
      for await (const chunk of stream) {
        if (chunk.usage) usage = usageOf(chunk);
        yield chunk;
      }
    } finally {
      await settle(ctx, id, meter.model, usage, undefined, meter.socialMessageId, meter.websiteTurnId);
    }
  })();
}

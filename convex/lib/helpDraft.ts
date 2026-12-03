import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import { writeAudit } from "./hakiYangu";

type Details = Omit<
  Doc<"legal_help_requests">,
  | "_id"
  | "_creationTime"
  | "publicId"
  | "ownerId"
  | "clientRequestId"
  | "status"
  | "version"
  | "createdAt"
  | "updatedAt"
  | "submittedAt"
  | "triageStartedAt"
  | "consentVersion"
>;

export async function createHelpDraft(
  ctx: MutationCtx,
  ownerId: Id<"users">,
  clientRequestId: string,
  details: Details,
  now = Date.now(),
) {
  const requestId = await ctx.db.insert("legal_help_requests", {
    ...details,
    ownerId,
    clientRequestId,
    status: "draft",
    publicId: "pending",
    version: 1,
    createdAt: now,
    updatedAt: now,
  });
  const publicId = `HYR-${new Date(now).toISOString().slice(0, 10).replaceAll("-", "")}-${requestId.slice(-6).toUpperCase()}`;
  await ctx.db.patch(requestId, { publicId });
  await writeAudit(
    ctx,
    ownerId,
    "help_request.draft_created",
    "legal_help_request",
    requestId,
  );
  return { requestId, publicId, version: 1, status: "draft" as const };
}

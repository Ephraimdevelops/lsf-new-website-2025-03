import type { Id } from "./_generated/dataModel";
import { ConvexError, v } from "convex/values";
import { internalMutation, httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { requireCleanOwnedUpload } from "./lib/managedUploads";
import { requireAnyRole, requireAuthenticatedUser } from "./lib/auth";
import { requireCaseAccess, writeAudit } from "./lib/hakiYangu";
import { enforceRateLimit } from "./lib/rateLimits";
import { privateFileByteLimit } from "../shared/privateFileDelivery";
import {
  permittedPrivateFileOrigin,
  privateFileHeaders,
  readPrivateFileReference,
  privateFileDisposition,
} from "./lib/privateFileHttp";

export const authorize = internalMutation({
  args: {
    kind: v.union(
      v.literal("case_document"),
      v.literal("case_voice"),
      v.literal("personal_document"),
      v.literal("request_attachment"),
      v.literal("referral_consent"),
      v.literal("application_identity"),
      v.literal("application_certificate"),
      v.literal("application_resume"),
      v.literal("ai_source"),
      v.literal("research_original"),
      v.literal("research_indexing"),
    ),
    id: v.string(),
  },
  handler: async (ctx, args) => {
    if (process.env.HAKI_PRIVATE_FILE_DELIVERY_ENABLED !== "true") return null;
    const { user } = await requireAuthenticatedUser(ctx);
    await enforceRateLimit(ctx, `private-file:${user._id}`, 60, 60000);
    try {
      let storageId: Id<"_storage">, name: string, mime: string;
      if (args.kind === "case_document") {
        const id = ctx.db.normalizeId("case_documents", args.id),
          row = id ? await ctx.db.get(id) : null;
        if (!row?.storageId) return null;
        await requireCaseAccess(ctx, row.caseId);
        storageId = row.storageId;
        name = row.name;
        mime = row.type;
      } else if (args.kind === "personal_document") {
        const id = ctx.db.normalizeId("personal_documents", args.id),
          row = id ? await ctx.db.get(id) : null;
        if (!row || row.ownerId !== user._id) return null;
        await requireCleanOwnedUpload(
          ctx,
          row.storageId,
          user._id,
          "personal_document",
        );
        storageId = row.storageId;
        name = row.name;
        mime = row.type;
      } else if (args.kind === "request_attachment") {
        const id = ctx.db.normalizeId("request_attachments", args.id),
          row = id ? await ctx.db.get(id) : null;
        if (!row || row.ownerId !== user._id || row.removedAt !== undefined)
          return null;
        const request = await ctx.db.get(row.requestId);
        if (!request || request.ownerId !== user._id) return null;
        await requireCleanOwnedUpload(
          ctx,
          row.storageId,
          user._id,
          "request_attachment",
        );
        storageId = row.storageId;
        name = row.name;
        mime = row.type;
      } else if (args.kind === "referral_consent") {
        await requireAnyRole(ctx, ["admin", "staff", "supervisor"]);
        const id = ctx.db.normalizeId("consents", args.id), row = id ? await ctx.db.get(id) : null;
        if (!row || row.type !== "referral" || !row.evidenceStorageId || !row.recordedBy || !row.relatedCaseId ||
          row.retentionStatus === "expired" || (row.retentionStatus !== "hold" && (!row.retentionUntil || row.retentionUntil <= Date.now()))) return null;
        await requireCleanOwnedUpload(ctx, row.evidenceStorageId, row.recordedBy, "referral_consent", row.relatedCaseId);
        storageId = row.evidenceStorageId;
        name = row.evidenceFileName ?? "consent-evidence";
        mime = row.evidenceFileType ?? "application/octet-stream";
      } else if (args.kind === "application_identity" || args.kind === "application_certificate" || args.kind === "application_resume") {
        await requireAnyRole(ctx, ["admin", "staff"]);
        const id = ctx.db.normalizeId("paralegal_applications", args.id), row = id ? await ctx.db.get(id) : null;
        const linkedStorage = row && (args.kind === "application_identity" ? row.idDocumentStorageId : args.kind === "application_certificate" ? row.certificateStorageId : row.resumeStorageId);
        if (!linkedStorage) return null;
        // Submission already verified uploader ownership. The immutable linked receipt
        // must still be clean and application-scoped at every subsequent read.
        const receipt = await ctx.db.query("managed_uploads").withIndex("by_storage", q => q.eq("storageId", linkedStorage)).unique();
        if (!receipt) return null;
        await requireCleanOwnedUpload(ctx, linkedStorage, receipt.ownerId, "application");
        storageId = linkedStorage;
        mime = (await ctx.db.system.get(storageId))?.contentType ?? "application/octet-stream";
        name = args.kind + (mime === "image/png" ? ".png" : mime === "image/jpeg" ? ".jpg" : mime === "application/pdf" ? ".pdf" : "");
      } else if (args.kind === "ai_source" || args.kind === "research_original" || args.kind === "research_indexing") {
        await requireAnyRole(ctx, ["admin", "staff"]);
        let linkedStorage: Id<"_storage"> | undefined;
        if (args.kind === "ai_source") {
          const id = ctx.db.normalizeId("documents", args.id), row = id ? await ctx.db.get(id) : null;
          if (!row) return null;
          linkedStorage = row.storageId;
          name = "source.pdf";
        } else {
          const id = ctx.db.normalizeId("saada_research_pdfs", args.id), row = id ? await ctx.db.get(id) : null;
          if (!row) return null;
          linkedStorage = args.kind === "research_original" ? row.storageId : row.indexingDerivative ? row.indexingStorageId : undefined;
          name = args.kind === "research_original" ? "research-original.pdf" : "research-transcription.pdf";
        }
        if (!linkedStorage) return null;
        const receipt = await ctx.db.query("managed_uploads").withIndex("by_storage", q => q.eq("storageId", linkedStorage)).unique();
        if (!receipt) return null;
        await requireCleanOwnedUpload(ctx, linkedStorage, receipt.ownerId, "ai_source");
        const metadata = await ctx.db.system.get(linkedStorage);
        if (metadata?.contentType !== "application/pdf") return null;
        storageId = linkedStorage;
        mime = "application/pdf";
      } else {
        const id = ctx.db.normalizeId("case_messages", args.id),
          row = id ? await ctx.db.get(id) : null;
        if (!row?.storageId || row.type !== "voice") return null;
        const conversation = await ctx.db.get(row.conversationId);
        if (!conversation) return null;
        await requireCaseAccess(ctx, conversation.caseId);
        storageId = row.storageId;
        name = "voice-note";
        mime = row.mimeType ?? "application/octet-stream";
      }
      const metadata = await ctx.db.system.get(storageId);
      if (
        !metadata ||
        metadata.size <= 0 ||
        metadata.size > privateFileByteLimit(args.kind)
      )
        return null;
      const allowed =
        /^(application\/(pdf|msword|vnd\.openxmlformats-officedocument\.wordprocessingml\.document)|image\/(jpeg|png|webp)|text\/plain|audio\/(mp4|m4a|mpeg|webm|wav|x-wav|ogg))$/;
      const contentType = allowed.test(mime)
        ? mime
        : "application/octet-stream";
      if (args.kind === "case_voice" && !contentType.startsWith("audio/"))
        return null;
      await writeAudit(
        ctx,
        user._id,
        "private_file.access_authorized",
        args.kind,
        args.id,
      );
      return { storageId, name, mime: contentType, size: metadata.size };
    } catch (error) {
      if (error instanceof ConvexError) return null;
      throw error;
    }
  },
});
export const preflight = httpAction(async (_ctx, request) => {
  const origin = request.headers.get("Origin");
  if (
    !permittedPrivateFileOrigin(origin, process.env.HAKI_PRIVATE_FILE_ORIGINS)
  )
    return new Response(null, {
      status: 403,
      headers: privateFileHeaders(null),
    });
  const headers = privateFileHeaders(origin);
  headers.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  headers.set("Access-Control-Allow-Headers", "Authorization, Content-Type");
  return new Response(null, { status: 204, headers });
});
export const download = httpAction(async (ctx, request) => {
  const origin = request.headers.get("Origin"),
    headers = privateFileHeaders(origin);
  if (
    !permittedPrivateFileOrigin(origin, process.env.HAKI_PRIVATE_FILE_ORIGINS)
  )
    return new Response("File unavailable.", {
      status: 403,
      headers: privateFileHeaders(null),
    });
  if (process.env.HAKI_PRIVATE_FILE_DELIVERY_ENABLED !== "true")
    return new Response("File service unavailable.", { status: 503, headers });
  if (
    !/^Bearer [^\s]{1,16384}$/.test(
      request.headers.get("Authorization") ?? "",
    ) ||
    !(await ctx.auth.getUserIdentity())
  )
    return new Response("Sign in to open this file.", { status: 401, headers });
  let reference;
  try {
    reference = await readPrivateFileReference(request);
  } catch {
    return new Response("Invalid file request.", { status: 400, headers });
  }
  try {
    const authorized = await ctx.runMutation(
      internal.privateFiles.authorize,
      reference,
    );
    if (!authorized)
      return new Response("File unavailable.", { status: 404, headers });
    const blob = await ctx.storage.get(authorized.storageId);
    if (
      !blob ||
      blob.size !== authorized.size ||
      blob.size > privateFileByteLimit(reference.kind)
    )
      return new Response("File unavailable.", { status: 404, headers });
    headers.set("Content-Type", authorized.mime);
    headers.set("Content-Length", String(blob.size));
    headers.set(
      "Content-Disposition",
      privateFileDisposition(authorized.name, reference.kind === "case_voice"),
    );
    return new Response(blob, { status: 200, headers });
  } catch (error) {
    const rateLimited =
      error instanceof ConvexError &&
      typeof error.data === "object" &&
      error.data !== null &&
      "code" in error.data &&
      error.data.code === "RATE_LIMITED";
    return new Response(
      rateLimited
        ? "Please wait before trying again."
        : "File service unavailable.",
      { status: rateLimited ? 429 : 503, headers },
    );
  }
});

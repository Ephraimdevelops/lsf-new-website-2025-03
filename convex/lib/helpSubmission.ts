import { ConvexError } from "convex/values";
import type { Id } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import {
  parseHelpContext,
  assertHelpContextMatchesSubmission,
  helpContextReadiness,
} from "../../shared/confirmedHelpContext";
import { intakeReadiness } from "../../shared/helpIntakeContract";
import { normalizeText } from "./security";
import { writeAudit } from "./hakiYangu";
import { createNotification } from "./notifications";

// Shared transactional primitive; actor comes from the authenticated adapter,
// never from a client-provided user id or an AI tool argument.
export async function submitConfirmedRequest(
  ctx: MutationCtx,
  args: {
    requestId: Id<"legal_help_requests">;
    expectedVersion: number;
    consentVersion: string;
    actorId: Id<"users">;
  },
) {
  const request = await ctx.db.get(args.requestId);
  if (!request)
    throw new ConvexError({ code: "NOT_FOUND", message: "Request not found" });
  if (request.ownerId !== args.actorId)
    throw new ConvexError({
      code: "FORBIDDEN",
      message: "Request access denied",
    });
  if (request.status === "withdrawn")
    throw new ConvexError({
      code: "CONFLICT",
      message: "A withdrawn request cannot be submitted again",
    });
  if (request.status !== "draft") {
    return {
      requestId: request._id,
      publicId: request.publicId,
      status: request.status,
    };
  }
  if (request.version !== args.expectedVersion) {
    throw new ConvexError({
      code: "CONFLICT",
      message: "Review the latest draft before submitting",
    });
  }
  const context = request.intakeContext
    ? parseHelpContext(request.intakeContext)
    : undefined;
  if (context) {
    assertHelpContextMatchesSubmission(context, request);
    if (context.reviewedRevision !== context.revision)
      throw new ConvexError({
        code: "VALIDATION",
        message: "Review the confirmed request details before sending",
      });
  }
  const readiness = context
    ? helpContextReadiness(context, request.safeContactValue)
    : intakeReadiness(request);
  if (readiness.missing.some((field) => field !== "preferredLanguageOther")) {
    throw new ConvexError({
      code: "VALIDATION",
      message: "Complete all required intake steps",
    });
  }
  if (readiness.missing.includes("preferredLanguageOther")) {
    throw new ConvexError({
      code: "VALIDATION",
      message: "Enter the preferred support language",
    });
  }

  const consentVersion = normalizeText(
    args.consentVersion,
    "Consent version",
    40,
  );
  const now = Date.now();
  await ctx.db.insert("consents", {
    userId: args.actorId,
    type: "service",
    version: consentVersion,
    granted: true,
    locale: request.locale,
    recordedAt: now,
  });
  await ctx.db.patch(request._id, {
    status: "submitted",
    consentVersion,
    submittedAt: now,
    updatedAt: now,
    version: request.version + 1,
  });
  await writeAudit(
    ctx,
    args.actorId,
    "help_request.submitted",
    "legal_help_request",
    request._id,
    {
      changedFieldNames: ["status", "consentVersion", "submittedAt"],
    },
  );
  await createNotification(ctx, {
    userId: args.actorId,
    type: "request.submitted",
    titleKey: "notifications.update.title",
    bodyKey: "notifications.requestSubmitted.body",
    resourceType: "legal_help_request",
    resourceId: request._id,
  });

  return {
    requestId: request._id,
    publicId: request.publicId,
    status: "submitted" as const,
  };
}

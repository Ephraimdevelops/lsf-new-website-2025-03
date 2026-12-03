import type { QueryCtx, MutationCtx } from "../_generated/server";
import type { Id } from "../_generated/dataModel";
import type {
  PrivateFileKind,
  PrivateFileReference,
} from "../../shared/privateFileDelivery";
export async function privateFileDelivery(
  ctx: QueryCtx | MutationCtx,
  kind: PrivateFileKind,
  id: string,
  storageId: Id<"_storage"> | undefined,
) {
  if (!storageId) return { url: null, download: null };
  if (process.env.HAKI_PRIVATE_FILE_DELIVERY_ENABLED === "true")
    return { url: null, download: { kind, id } as PrivateFileReference };
  return { url: await ctx.storage.getUrl(storageId), download: null };
}

// Retention blocks delivery independently of the scheduled retention marker job.
export async function consentEvidenceDelivery(ctx: QueryCtx | MutationCtx, consent: import("../_generated/dataModel").Doc<"consents"> | null) {
  if (!consent || consent.type !== "referral" || consent.retentionStatus === "expired" ||
    (consent.retentionStatus !== "hold" && (!consent.retentionUntil || consent.retentionUntil <= Date.now()))) return { url: null, download: null };
  return privateFileDelivery(ctx, "referral_consent", consent._id, consent.evidenceStorageId);
}

export async function applicationFileProjection(ctx: QueryCtx | MutationCtx, application: import("../_generated/dataModel").Doc<"paralegal_applications">) {
  const [resume, identity, certificate] = await Promise.all([
    privateFileDelivery(ctx, "application_resume", application._id, application.resumeStorageId),
    privateFileDelivery(ctx, "application_identity", application._id, application.idDocumentStorageId),
    privateFileDelivery(ctx, "application_certificate", application._id, application.certificateStorageId),
  ]);
  const protectedMode = process.env.HAKI_PRIVATE_FILE_DELIVERY_ENABLED === "true";
  return { ...application,
    resumeUrl: protectedMode ? undefined : application.resumeUrl,
    idDocumentUrl: protectedMode ? undefined : application.idDocumentUrl,
    resumeDocumentUrl: resume.url ?? (!protectedMode ? application.resumeUrl : null), resumeDownload: resume.download,
    identityDocumentUrl: identity.url ?? (!protectedMode ? application.idDocumentUrl : null), identityDownload: identity.download,
    certificateDocumentUrl: certificate.url, certificateDownload: certificate.download,
  };
}

export async function sourcePdfProjection(ctx: QueryCtx | MutationCtx, document: { _id: Id<"documents">; storageId: Id<"_storage"> }) {
  const file = await privateFileDelivery(ctx, "ai_source", document._id, document.storageId);
  return { sourcePdfUrl: file.url, sourcePdfDownload: file.download };
}

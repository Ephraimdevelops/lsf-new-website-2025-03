import type { QueryCtx } from "../_generated/server";
import {referenceDeliveryState} from "./referenceDeliveryState";

type Reference = { id: string; kind: string };
/** A final DB-snapshot check; it cannot make a later external network send atomic. */
export async function legalEvidenceDelivery(ctx: Pick<QueryCtx,"db">, options: {
  references: readonly Reference[];
  scope: string;
  requireLegal?: boolean;
  now?: number;
}) {
  const ids = [...new Set(options.references.filter(ref =>
    ref.kind === "legal" || ref.id.startsWith("law:") || ref.id.startsWith("guide:")
  ).map(ref => ref.id))];
  if (!ids.length) return { blocked: Boolean(options.requireLegal), rejectedIds: [] as string[] };
  // A corrupt/oversized input must not silently validate its first slice.
  if (!options.scope || ids.length > 100) return { blocked: true, rejectedIds: ids.slice(0,100) };
  const now = options.now ?? Date.now();
  const state=await referenceDeliveryState(ctx,options.references.filter(ref=>ids.includes(ref.id)),options.scope);
  const rejectedIds:string[]=[];
  for (const id of ids) {
    let valid = !state.rejectedIds.includes(id);
    if (id.startsWith("law:")) {
      const docId=ctx.db.normalizeId("documents",id.slice(4));
      const doc=docId ? await ctx.db.get(docId) : null;
      valid = valid && Boolean(doc && doc.sourceType!=="lsf_knowledge" && doc.approvalStatus==="approved" && (doc.reviewDueAt??0)>now);
    } else if (id.startsWith("guide:")) {
      const guideId=ctx.db.normalizeId("legal_guides",id.slice(6));
      const guide=guideId ? await ctx.db.get(guideId) : null;
      valid = valid && Boolean(guide && guide.status==="approved" && guide.reviewDueAt>now);
    } else valid=false;
    if (!valid) rejectedIds.push(id);
  }
  return { blocked: rejectedIds.length>0, rejectedIds };
}

export function legalEvidenceChangedReply(locale: string) {
  return locale === "en"
    ? "I need to recheck a current source before confirming that detail. You can ask me to look again; we can continue here."
    : "Nahitaji kukagua chanzo cha sasa kabla ya kuthibitisha taarifa hiyo. Unaweza kuniomba nitafute tena; tunaweza kuendelea hapa.";
}

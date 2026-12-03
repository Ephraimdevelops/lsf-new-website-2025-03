import type { Id } from "../convex/_generated/dataModel";
export type TeamReason = "workload" | "coverage" | "absence" | "specialist" | "conflict";
export const teamReasons: TeamReason[] = ["workload", "coverage", "absence", "specialist", "conflict"];
export function teamReasonLabel(reason: string, locale: "sw" | "en") {
  const words: Record<string, [string, string]> = {
    workload: ["Mgawanyo wa kazi", "Workload"], coverage: ["Eneo la huduma", "Service coverage"], absence: ["Kutokuwepo kwa msaidizi", "Helper unavailable"], specialist: ["Utaalamu unaohitajika", "Relevant expertise"], conflict: ["Mgongano wa maslahi", "Conflict of interest"],
  };
  return words[reason]?.[locale === "sw" ? 0 : 1] ?? (locale === "sw" ? "Mabadiliko ya msaidizi" : "Change of helper");
}
export type TeamProposal = {
  id: Id<"help_team_proposals">; status: string; name: string; organizationName?: string;
  requestVersion: number; contextRevision: number; scopeVersion: number; reason: string; expiresAt: number; available: boolean;
};
export function teamProposalKey(proposal: TeamProposal) {
  return [proposal.id, proposal.status, proposal.requestVersion, proposal.contextRevision, proposal.scopeVersion, proposal.available].join(":");
}
export function teamHandoverDisclosure(proposal: Pick<TeamProposal, "name" | "organizationName">, locale: "sw" | "en") {
  const recipient = [proposal.name, proposal.organizationName].filter(Boolean).join(" · ");
  return locale === "sw"
    ? `Naruhusu ombi langu litumwe kwa ${recipient}. Akikubali, ataona historia ya kesi, ujumbe, nyaraka na rekodi za sauti, na atatumia njia yangu salama ya mawasiliano. Nikituma, ruhusa ya msaidizi wa sasa kuingia kwenye kesi itaisha. Msaidizi mpya lazima akubali kwanza; hii si ahadi ya miadi au huduma.`
    : `Send my request to ${recipient}. If they accept, they may read the case history, messages, documents and recordings, and use my safe contact method. Sending ends the current helper's access to this case. The new helper must accept first; this does not confirm an appointment or service.`;
}
export function teamConfirmation(proposal: TeamProposal, permission: boolean, clientActionId: string, now = Date.now()) {
  if (!permission || proposal.status !== "proposed" || !proposal.available || proposal.expiresAt <= now)
    throw Error("Review the current proposal and give permission before sending.");
  return { proposalId: proposal.id, expectedVersion: proposal.requestVersion, contextRevision: proposal.contextRevision, scopeVersion: proposal.scopeVersion, clientActionId, disclosureVersion: "provider-sharing-v1" as const };
}

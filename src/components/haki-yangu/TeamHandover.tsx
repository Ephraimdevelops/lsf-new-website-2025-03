import { useLayoutEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { teamConfirmation, teamHandoverDisclosure, teamProposalKey, teamReasonLabel, type TeamProposal } from "../../../shared/teamHandover";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/providers/LanguageProvider";
import { usePlainError } from "@/i18n/usePlainError";
import { routineRoutingEnabled } from "@/lib/routingFeature";
export function TeamHandover({ requestId }: { requestId: Id<"legal_help_requests"> }) {
  const { userId } = useAuth();
  if (!routineRoutingEnabled) return null;
  return <Proposals key={`${userId}:${requestId}`} requestId={requestId} />;
}
function Proposals({ requestId }: { requestId: Id<"legal_help_requests"> }) {
  const proposals = useQuery(api.helpRouting.teamProposals, { requestId });
  return <>{proposals?.filter(item => item.status === "proposed").map(proposal => <Proposal key={teamProposalKey(proposal)} proposal={proposal} />)}</>;
}
function Proposal({ proposal }: { proposal: TeamProposal }) {
  const { locale } = useLanguage(), t = (sw: string, en: string) => locale === "sw" ? sw : en, readError = usePlainError();
  const confirm = useMutation(api.helpRouting.confirmTeamHandover), dismiss = useMutation(api.helpRouting.dismissTeamProposal);
  const [permission, setPermission] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const lock = useRef(false), alive = useRef(true), action = useRef<string | null>(null);
  useLayoutEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  async function decide(send: boolean) {
    if (lock.current || !alive.current || (send && !permission)) return;
    lock.current = true; setBusy(true); setMessage("");
    try {
      if (send) { action.current ??= `handover-${crypto.randomUUID()}`; await confirm(teamConfirmation(proposal, permission, action.current)); }
      else await dismiss({ proposalId: proposal.id });
      if (alive.current) { setPermission(false); setMessage(t("Uamuzi umehifadhiwa. Angalia hali ya ombi.", "Decision saved. Check the request status.")); }
    } catch (error) { if (alive.current) setMessage(readError(error, "Could not confirm the change. Check the request status before retrying.")); }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  }
  return <section className="space-y-3 rounded-xl border border-teal-200 bg-teal-50/50 p-4" aria-busy={busy}>
    <h3 className="text-base font-semibold">{t("Msaidizi mwingine amependekezwa", "Another helper is suggested")}</h3>
    <p className="text-sm font-semibold">{proposal.name}{proposal.organizationName ? ` · ${proposal.organizationName}` : ""}</p>
    <p className="text-sm">{teamReasonLabel(proposal.reason, locale)}</p>
    <p className="text-sm leading-6">{t("Unaweza kukataa na kubaki na mpangilio wa sasa. Hakuna taarifa mpya zilizotumwa kwa msaidizi huyu.", "You may decline and keep the current arrangement. This helper has not received new information from this proposal.")}</p>
    {proposal.available ? <label className="flex items-start gap-3 rounded-lg border bg-white p-3 text-sm leading-6"><input type="checkbox" checked={permission} disabled={busy} onChange={event => setPermission(event.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-primary" />{teamHandoverDisclosure(proposal, locale)}</label> : <p role="status" className="text-sm">{t("Pendekezo hili halipatikani sasa. Mpangilio wako wa sasa haujabadilishwa.", "This proposal is no longer available. Your current arrangement has not been changed.")}</p>}
    <div className="flex flex-wrap gap-3"><Button disabled={busy || !permission || !proposal.available} onClick={() => void decide(true)}>{t("Ruhusu na tuma", "Allow and send")}</Button><Button variant="outline" disabled={busy} onClick={() => void decide(false)}>{t("Baki na mpangilio wa sasa", "Keep current arrangement")}</Button></div>
    {message ? <p role="status" className="text-sm leading-6">{message}</p> : null}
  </section>;
}

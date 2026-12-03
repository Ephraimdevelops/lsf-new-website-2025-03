import { useLayoutEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { teamReasons, teamReasonLabel, type TeamReason } from "../../../shared/teamHandover";
import { useLanguage } from "@/providers/LanguageProvider";
import { usePlainError } from "@/i18n/usePlainError";
import { Button } from "@/components/ui/button";
import { routineRoutingEnabled } from "@/lib/routingFeature";
export function ProviderTeamHandover(props: { consentId: Id<"help_routing_consents">; organizationId: Id<"justice_service_organizations">; onAppointments?: () => void }) {
  const { userId } = useAuth();
  const contexts = useQuery(api.providerRouting.coordinatorContexts, routineRoutingEnabled ? {} : "skip");
  if (!routineRoutingEnabled || !contexts?.some(item => item.organizationId === props.organizationId)) return null;
  return <ProposalForm key={`${userId}:${props.consentId}`} {...props} />;
}
function ProposalForm({ consentId, onAppointments }: { consentId: Id<"help_routing_consents">; onAppointments?: () => void }) {
  const options = useQuery(api.helpRouting.teamOptions, { consentId });
  const propose = useMutation(api.helpRouting.proposeTeamHandover), dismiss = useMutation(api.helpRouting.dismissTeamProposal);
  const { locale } = useLanguage(), t = (sw: string, en: string) => locale === "sw" ? sw : en, readError = usePlainError();
  const [selected, setSelected] = useState(""), [reason, setReason] = useState<TeamReason>("workload"), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const alive = useRef(true), lock = useRef(false), args = useRef<Parameters<typeof propose>[0] | null>(null);
  useLayoutEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const pending = options?.proposals.find(item => item.status === "proposed"), target = options?.candidates.find(item => item.profileId === selected);
  async function act(cancel: boolean) {
    if (lock.current || !alive.current || (cancel ? !pending : !target || !options?.canPropose)) return;
    lock.current = true; setBusy(true); setMessage("");
    try {
      if (cancel && pending) await dismiss({ proposalId: pending.id });
      else if (target) { args.current ??= { consentId, profileId: target.profileId, scopeVersion: target.scopeVersion, reason, clientActionId: `team-${crypto.randomUUID()}` }; await propose(args.current); }
      if (alive.current) setMessage(t("Pendekezo limehifadhiwa. Angalia hali hapa.", "Proposal saved. Check its status here."));
    } catch (error) { if (alive.current) setMessage(readError(error, "Could not confirm the proposal. Check its status before retrying.")); }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  }
  return <details className="my-4 rounded-xl border border-teal-200 bg-white p-4"><summary className="min-h-11 cursor-pointer text-sm font-semibold">{t("Pendekeza msaidizi wa timu", "Suggest a team colleague")}</summary><div className="mt-3 space-y-3" aria-busy={busy}>
    <p className="text-sm leading-6">{t("Pendekezo pekee halitumi taarifa. Mnufaika lazima aruhusu, kisha msaidizi mpya akubali. Usibadilishe msaidizi kwa niaba ya mnufaika.", "A proposal shares no case details. The beneficiary must give permission, then the new helper must accept. You cannot transfer someone on their behalf.")}</p>
    {!options ? <p role="status">{t("Tunapakia…", "Loading…")}</p> : options.blocked ? <><p role="status" className="text-sm">{options.blocked === "appointment" ? t("Kagua miadi iliyopangwa kwanza. Rekodi matokeo halisi au afikiana kufuta miadi kabla ya kupendekeza mabadiliko.", "Review the scheduled appointment first. Record its actual outcome or agree its cancellation before proposing a change.") : t("Mabadiliko haya hayapatikani kwa ruhusa au hali ya sasa.", "Handover is unavailable under the current permissions or case status.")}</p>{options.blocked === "appointment" && onAppointments ? <Button variant="outline" onClick={onAppointments}>{t("Kagua miadi", "Review appointments")}</Button> : null}</> : pending ? <><p className="text-sm font-semibold">{pending.targetName}</p><p className="text-sm">{t("Inasubiri uamuzi wa mnufaika. Bado una jukumu lako la sasa.", "Waiting for the beneficiary's decision. Your current responsibility continues.")}</p><Button variant="outline" disabled={busy} onClick={() => void act(true)}>{t("Ondoa pendekezo", "Cancel proposal")}</Button></> : options.canPropose && options.candidates.length ? <>
      <label className="block text-sm font-medium">{t("Msaidizi anayefaa", "Eligible colleague")}<select value={selected} disabled={busy} onChange={event => { setSelected(event.target.value); args.current = null; setMessage(""); }} className="mt-2 min-h-11 w-full rounded-lg border p-3"><option value="">{t("Chagua msaidizi", "Choose a helper")}</option>{options.candidates.map(item => <option key={item.profileId} value={item.profileId}>{item.name}</option>)}</select></label>
      <label className="block text-sm font-medium">{t("Sababu", "Reason")}<select value={reason} disabled={busy} onChange={event => { setReason(event.target.value as TeamReason); args.current = null; }} className="mt-2 min-h-11 w-full rounded-lg border p-3">{teamReasons.map(value => <option key={value} value={value}>{teamReasonLabel(value, locale)}</option>)}</select></label>
      <Button disabled={busy || !target} onClick={() => void act(false)}>{t("Tuma pendekezo kwa mnufaika", "Send suggestion to beneficiary")}</Button>
    </> : <p role="status" className="text-sm">{t("Hakuna pendekezo jingine linalopatikana sasa. Endelea na msaada wa sasa au tumia njia ya usaidizi inayofaa.", "No further eligible suggestion is available now. Continue the current assistance or use the appropriate support route.")}</p>}
    {message ? <p role="status" className="text-sm">{message}</p> : null}
  </div></details>;
}

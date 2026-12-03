import { useLayoutEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { StyleSheet, Text, View } from "react-native";
import type { Id } from "../../../convex/_generated/dataModel";
import { teamReasons, teamReasonLabel, type TeamReason } from "../../../shared/teamHandover";
import { plainError } from "../../../shared/plainLanguage";
import { api } from "../backend/api";
import { useAuth } from "../auth";
import { Button } from "../components/Button";
import { useLanguage } from "../i18n";
import { colors, radius, type } from "../theme";
import { IntakeSelect } from "../intake/IntakeSelect";
import { routineRoutingEnabled } from "../intake/routingFeature";
export function ProviderTeamHandover(props: { consentId: Id<"help_routing_consents">; organizationId: Id<"justice_service_organizations">; onAppointments: () => void }) {
  const { userId } = useAuth();
  const contexts = useQuery(api.providerRouting.coordinatorContexts, routineRoutingEnabled ? {} : "skip");
  if (!routineRoutingEnabled || !contexts?.some(item => item.organizationId === props.organizationId)) return null;
  return <ProposalForm key={`${userId}:${props.consentId}`} {...props} />;
}
function ProposalForm({ consentId, onAppointments }: { consentId: Id<"help_routing_consents">; onAppointments: () => void }) {
  const options = useQuery(api.helpRouting.teamOptions, { consentId });
  const propose = useMutation(api.helpRouting.proposeTeamHandover), dismiss = useMutation(api.helpRouting.dismissTeamProposal);
  const { locale } = useLanguage(), t = (sw: string, en: string) => locale === "sw" ? sw : en;
  const [open, setOpen] = useState(false), [selected, setSelected] = useState(""), [reason, setReason] = useState<TeamReason>("workload"), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const alive = useRef(true), lock = useRef(false), args = useRef<Parameters<typeof propose>[0] | null>(null);
  useLayoutEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const pending = options?.proposals.find(item => item.status === "proposed"), target = options?.candidates.find(item => item.profileId === selected);
  async function act(cancel: boolean) {
    if (lock.current || !alive.current || (cancel ? !pending : !target || !options?.canPropose)) return;
    lock.current = true; setBusy(true); setMessage("");
    try {
      if (cancel && pending) await dismiss({ proposalId: pending.id });
      else if (target) { args.current ??= { consentId, profileId: target.profileId, scopeVersion: target.scopeVersion, reason, clientActionId: `team-${Date.now()}-${Math.random().toString(36).slice(2)}` }; await propose(args.current); }
      if (alive.current) setMessage(t("Pendekezo limehifadhiwa. Angalia hali hapa.", "Proposal saved. Check its status here."));
    } catch (error) { if (alive.current) setMessage(plainError(error, locale, "Could not confirm the proposal. Check its status before retrying.")); }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  }
  return <View style={styles.panel}><Button variant="secondary" label={t("Pendekeza msaidizi wa timu", "Suggest a team colleague")} onPress={() => setOpen(value => !value)} disabled={busy} />{open ? <View style={styles.content} accessibilityState={{ busy }}><Text style={styles.body}>{t("Pendekezo pekee halitumi taarifa. Mnufaika lazima aruhusu, kisha msaidizi mpya akubali.", "A proposal shares no case details. The beneficiary must give permission, then the new helper must accept.")}</Text>
    {!options ? <Text style={styles.body}>{t("Tunapakia…", "Loading…")}</Text> : options.blocked ? <><Text style={styles.body}>{options.blocked === "appointment" ? t("Kagua miadi iliyopangwa kwanza. Rekodi matokeo halisi au afikiana kufuta miadi kabla ya kupendekeza mabadiliko.", "Review the scheduled appointment first. Record its actual outcome or agree its cancellation before proposing a change.") : t("Mabadiliko hayapatikani kwa ruhusa au hali ya sasa.", "Handover is unavailable under the current permissions or case status.")}</Text>{options.blocked === "appointment" ? <Button variant="secondary" label={t("Kagua miadi", "Review appointments")} onPress={onAppointments} /> : null}</> : pending ? <><Text style={styles.name}>{pending.targetName}</Text><Text style={styles.body}>{t("Inasubiri uamuzi wa mnufaika. Bado una jukumu lako la sasa.", "Waiting for the beneficiary's decision. Your current responsibility continues.")}</Text><Button variant="secondary" disabled={busy} label={t("Ondoa pendekezo", "Cancel proposal")} onPress={() => void act(true)} /></> : options.canPropose && options.candidates.length ? <>
      <IntakeSelect sw={locale === "sw"} disabled={busy} label={t("Msaidizi anayefaa", "Eligible colleague")} value={selected} options={options.candidates.map(item => ({ value: item.profileId, label: item.name }))} onChange={value => { setSelected(value); args.current = null; setMessage(""); }} />
      <IntakeSelect sw={locale === "sw"} disabled={busy} label={t("Sababu", "Reason")} value={reason} options={teamReasons.map(value => ({ value, label: teamReasonLabel(value, locale) }))} onChange={value => { setReason(value as TeamReason); args.current = null; }} />
      <Button disabled={busy || !target} loading={busy} label={t("Tuma pendekezo kwa mnufaika", "Send suggestion to beneficiary")} onPress={() => void act(false)} />
    </> : <Text style={styles.body}>{t("Hakuna pendekezo jingine linalopatikana sasa. Endelea na msaada wa sasa au tumia njia ya usaidizi inayofaa.", "No further eligible suggestion is available now. Continue the current assistance or use the appropriate support route.")}</Text>}{message ? <Text accessibilityRole="alert" style={styles.body}>{message}</Text> : null}
  </View> : null}</View>;
}
const styles = StyleSheet.create({ panel: { borderWidth: 1, borderColor: colors.line, padding: 12, marginVertical: 12, borderRadius: radius.lg, backgroundColor: colors.surface }, content: { gap: 12, paddingTop: 12 }, body: { fontFamily: type.regular, color: colors.ink, fontSize: 14, lineHeight: 22 }, name: { fontFamily: type.medium, color: colors.ink, fontSize: 15 } });

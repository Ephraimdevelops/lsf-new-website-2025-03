import { useLayoutEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { Id } from "../../../convex/_generated/dataModel";
import { teamConfirmation, teamHandoverDisclosure, teamProposalKey, teamReasonLabel, type TeamProposal } from "../../../shared/teamHandover";
import { plainError } from "../../../shared/plainLanguage";
import { api } from "../backend/api";
import { useAuth } from "../auth";
import { Button } from "../components/Button";
import { useLanguage } from "../i18n";
import { colors, radius, type } from "../theme";
import { routineRoutingEnabled } from "./routingFeature";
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
  const { locale } = useLanguage(), t = (sw: string, en: string) => locale === "sw" ? sw : en;
  const confirm = useMutation(api.helpRouting.confirmTeamHandover), dismiss = useMutation(api.helpRouting.dismissTeamProposal);
  const [permission, setPermission] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const lock = useRef(false), alive = useRef(true), action = useRef<string | null>(null);
  useLayoutEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  async function decide(send: boolean) {
    if (lock.current || !alive.current || (send && !permission)) return;
    lock.current = true; setBusy(true); setMessage("");
    try {
      if (send) { action.current ??= `handover-${Date.now()}-${Math.random().toString(36).slice(2)}`; await confirm(teamConfirmation(proposal, permission, action.current)); }
      else await dismiss({ proposalId: proposal.id });
      if (alive.current) { setPermission(false); setMessage(t("Uamuzi umehifadhiwa. Angalia hali ya ombi.", "Decision saved. Check the request status.")); }
    } catch (error) { if (alive.current) setMessage(plainError(error, locale, "Could not confirm the change. Check the request status before retrying.")); }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  }
  return <View style={styles.panel} accessibilityState={{ busy }}><Text accessibilityRole="header" style={styles.title}>{t("Msaidizi mwingine amependekezwa", "Another helper is suggested")}</Text><Text style={styles.name}>{[proposal.name, proposal.organizationName].filter(Boolean).join(" · ")}</Text><Text style={styles.body}>{teamReasonLabel(proposal.reason, locale)}</Text><Text style={styles.body}>{t("Unaweza kukataa na kubaki na mpangilio wa sasa. Pendekezo pekee halitumi taarifa kwa msaidizi huyu.", "You may decline and keep the current arrangement. This proposal alone shares no information with this helper.")}</Text>
    {proposal.available ? <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: permission, disabled: busy }} disabled={busy} onPress={() => setPermission(value => !value)} style={styles.permission}><Ionicons name={permission ? "checkbox" : "square-outline"} size={24} color={colors.burgundy} /><Text style={[styles.body, { flex: 1 }]}>{teamHandoverDisclosure(proposal, locale)}</Text></Pressable> : <Text style={styles.body}>{t("Pendekezo halipatikani sasa. Mpangilio wako haujabadilishwa.", "This proposal is unavailable. Your arrangement has not been changed.")}</Text>}
    <Button disabled={busy || !permission || !proposal.available} loading={busy} label={t("Ruhusu na tuma", "Allow and send")} onPress={() => void decide(true)} /><Button variant="secondary" disabled={busy} label={t("Baki na mpangilio wa sasa", "Keep current arrangement")} onPress={() => void decide(false)} />{message ? <Text accessibilityRole="alert" style={styles.body}>{message}</Text> : null}
  </View>;
}
const styles = StyleSheet.create({ panel: { gap: 12, padding: 16, marginVertical: 12, borderWidth: 1, borderColor: colors.teal, backgroundColor: colors.tealSoft, borderRadius: radius.lg }, title: { fontFamily: type.bold, fontSize: 17, color: colors.ink }, name: { fontFamily: type.medium, fontSize: 15, color: colors.ink }, body: { fontFamily: type.regular, fontSize: 14, lineHeight: 22, color: colors.ink }, permission: { flexDirection: "row", alignItems: "flex-start", gap: 10, padding: 12, backgroundColor: colors.surface, borderRadius: radius.md } });

import { formatImpactValue, impactMetrics, impactPeriod, operationsOverviewKeys } from "../../shared/impactReporting";
import { BrandLoading } from '../src/components/BrandLoading';
import { plainError } from "../../shared/plainLanguage";
import StakeholderWorkspace from './stakeholder-workspace';
import Ionicons from "@expo/vector-icons/Ionicons";
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { Alert, Share, StyleSheet, Text, TextInput, View } from "react-native";
import type { Id } from "../../convex/_generated/dataModel";
import { api } from "../src/backend/api";
import { AppHeader } from "../src/components/AppHeader";
import { Button } from "../src/components/Button";
import { AdminIntro as CivicPageIntro } from "../src/admin/AdminIntro";
import { AdminScreen as Screen } from "../src/admin/AdminScreen";
import { Surface } from "../src/components/Surface";
import { useLanguage } from "../src/i18n";
import { colors, radius, spacing, type } from "../src/theme";
import { useSensitiveScreenProtection } from "../src/useSensitiveScreenProtection";

export default function ReportingScreen() {
  useSensitiveScreenProtection("donor-safe-reporting");
  const { locale } = useLanguage(); const sw = locale === "sw";
  const access = useQuery(api.users.currentAccess); const roles: string[] = access?.roles ?? [];
  const allowed = roles.some((role) => ["admin", "staff", "supervisor", "stakeholder", "donor"].includes(role));
  const canGenerate = roles.some((role) => ["admin", "staff", "supervisor"].includes(role));
  const activity = useQuery(api.reporting.operationsActivity, canGenerate ? {} : "skip");
  const canApprove = roles.some((role) => ["admin", "supervisor"].includes(role));
  const [status, setStatus] = useState<"draft" | "approved" | "rejected">(canGenerate ? "draft" : "approved"); const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<Id<"metric_snapshots"> | null>(null); const [reviewNote, setReviewNote] = useState("");
  const snapshots = useQuery(api.reporting.listSnapshots, allowed ? { status } : "skip");
  const shareEvents = useQuery(api.reporting.listShareEvents, selected && canGenerate ? { snapshotId: selected } : "skip");
  const generate = useMutation(api.reporting.generateDonorSafeSnapshot); const approve = useMutation(api.reporting.approveSnapshot);
  const reject = useMutation(api.reporting.rejectSnapshot); const recordShare = useMutation(api.reporting.recordShareInitiated);
  if (allowed && !canGenerate) return <StakeholderWorkspace />;
  if (access === undefined) return <Screen><BrandLoading compact text={sw ? "Inapakia..." : "Loading..."}/></Screen>;
  if (!allowed) return <Screen><AppHeader back title={sw ? "Taarifa" : "Reporting"} /><Surface tone="orange"><Text style={styles.title}>{sw ? "Ufikiaji haujaruhusiwa" : "Access is not authorised"}</Text></Surface></Screen>;
  async function generateSnapshot() { setBusy(true); try { await generate({ days: 30 }); setStatus("draft"); } catch (error) { Alert.alert(sw ? "Haikuundwa" : "Not generated", plainError(error, locale)); } finally { setBusy(false); } }
  async function decideSnapshot(id: Id<"metric_snapshots">, decision: "approve" | "reject") { if (reviewNote.trim().length < 10) { Alert.alert(sw ? "Sababu inahitajika" : "Review reason required", sw ? "Andika kwa nini unahitaji ripoti hii. Kagua kama inaweza kumtambulisha mtu." : "Record your reason and disclosure check."); return; } setBusy(true); try { if (decision === "approve") await approve({ snapshotId: id, note: reviewNote.trim() }); else await reject({ snapshotId: id, reason: reviewNote.trim() }); setSelected(null); setReviewNote(""); setStatus(decision === "approve" ? "approved" : "rejected"); } catch (error) { Alert.alert(sw ? "Uamuzi haujahifadhiwa" : "Decision not saved", plainError(error, locale)); } finally { setBusy(false); } }
  async function shareSnapshot(id: Id<"metric_snapshots">, message: string) { try { await recordShare({ snapshotId: id }); await Share.share({ message }); } catch (error) { Alert.alert(sw ? "Imeshindikana" : "Could not open sharing", plainError(error, locale)); } }
  function safeText(snapshot: NonNullable<typeof snapshots>[number]) {
    const metrics = impactMetrics
      .filter(metric => snapshot.values[metric.key] !== undefined)
      .map(metric => `${sw ? metric.sw : metric.en}: ${formatImpactValue(snapshot.values[metric.key], metric.unit, sw)}`);
    return [
      sw ? "Muhtasari wa athari" : "Impact summary",
      impactPeriod(snapshot.periodStart, snapshot.periodEnd, sw),
      ...metrics,
    ].join("\n");
  }
  return <Screen>
    <AppHeader back title={sw ? "Taarifa salama kwa wafadhili" : "Donor-safe reporting"} eyebrow="LSF · AGGREGATE ONLY" />
    <CivicPageIntro icon="bar-chart-outline" eyebrow="LSF · PRIVACY · IMPACT" title={sw ? "Onyesha athari bila kufichua watu." : "Show impact without exposing people."} description={sw ? "Takwimu ndogo hufichwa. Msimamizi mwingine hukagua rasimu kabla ya kushirikiwa." : "Small counts are suppressed. Another reviewer approves drafts before sharing."} tone="teal" />
    {canGenerate && <Surface>
      <Text accessibilityRole="header" style={styles.title}>{sw ? "Shughuli za siku 30" : "Activity in the last 30 days"}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {operationsOverviewKeys.map(key => {
          const metric = impactMetrics.find(item => item.key === key)!;
          return <Metric key={key} label={sw ? metric.sw : metric.en} value={activity ? formatImpactValue(activity[key], metric.unit, sw) : "…"} />;
        })}
      </View>
    </Surface>}
    {canGenerate ? <Button label={sw ? "Unda rasimu ya siku 30" : "Generate 30-day draft"} loading={busy} disabled={busy} onPress={() => void generateSnapshot()} /> : null}
    <View style={styles.tabs}><Button label={sw ? "Zilizoidhinishwa" : "Approved"} variant={status === "approved" ? "primary" : "quiet"} onPress={() => setStatus("approved")} />{canGenerate ? <><Button label={sw ? "Rasimu" : "Drafts"} variant={status === "draft" ? "primary" : "quiet"} onPress={() => setStatus("draft")} /><Button label={sw ? "Zilizokataliwa" : "Rejected"} variant={status === "rejected" ? "primary" : "quiet"} onPress={() => setStatus("rejected")} /></> : null}</View>
    {snapshots?.map((snapshot) => <Surface key={snapshot._id} tone={snapshot.approvalStatus === "approved" ? "teal" : "pink"}><View style={styles.row}><View style={styles.icon}><Ionicons name="bar-chart-outline" size={22} color={colors.burgundy} /></View><View style={styles.flex}><Text style={styles.title}>{snapshot.values.periodDays} {sw ? "siku" : "days"}</Text><Text style={styles.muted}>{new Date(snapshot.periodStart).toLocaleDateString(sw ? "sw-TZ" : "en-TZ")} – {new Date(snapshot.periodEnd).toLocaleDateString(sw ? "sw-TZ" : "en-TZ")}</Text></View><Text style={styles.badge}>{snapshot.approvalStatus}</Text></View><View style={styles.metrics}><Metric value={formatImpactValue(snapshot.values.uniquePeopleHelped, "", sw)} label={sw ? "Waliosaidiwa" : "People helped"} /><Metric value={formatImpactValue(snapshot.values.requestsSubmitted, "", sw)} label={sw ? "Maombi" : "Requests"} /><Metric value={formatImpactValue(snapshot.values.referralServicesDelivered, "", sw)} label={sw ? "Rufaa" : "Delivered"} /></View><Text style={styles.muted}>{sw ? "Toleo la hesabu" : "Definition"}: {snapshot.definitionVersion}</Text>{snapshot.qualityFlags.length ? <Text style={styles.flags}>{sw ? "Ukaguzi wa ubora" : "Quality checks"}: {snapshot.qualityFlags.join(" · ")}</Text> : null}{snapshot.reviewNote ? <Text style={styles.muted}>{sw ? "Sababu ya ukaguzi" : "Review record"}: {snapshot.reviewNote}</Text> : null}<Button label={selected === snapshot._id ? (sw ? "Ficha hakikisho" : "Hide preview") : (sw ? "Hakiki muhtasari" : "Preview disclosure")} variant="quiet" onPress={() => { setSelected(selected === snapshot._id ? null : snapshot._id); setReviewNote(""); }} />{selected === snapshot._id ? <Surface tone="white"><Text style={styles.title}>{sw ? "Muhtasari unaoweza kushirikishwa" : "Shareable summary"}</Text><Text style={styles.preview}>{safeText(snapshot)}</Text><Text style={styles.muted}>{sw ? "Thibitisha hesabu, vikundi vidogo vilivyofichwa na kama maelezo yanaweza kutambua mtu kabla ya kuidhinisha." : "Check calculations, suppressed small groups and whether narrative details could identify someone before approval."}</Text>{snapshot.approvalStatus === "draft" && canApprove ? <><TextInput multiline accessibilityLabel={sw ? "Sababu ya ukaguzi" : "Review reason"} placeholder={sw ? "Matokeo ya ukaguzi na sababu..." : "Disclosure review and reason..."} value={reviewNote} onChangeText={setReviewNote} style={styles.input} /><Button label={sw ? "Idhinisha" : "Approve"} disabled={busy || reviewNote.trim().length < 10} onPress={() => void decideSnapshot(snapshot._id, "approve")} /><Button label={sw ? "Kataa rasimu" : "Reject draft"} variant="secondary" disabled={busy || reviewNote.trim().length < 10} onPress={() => void decideSnapshot(snapshot._id, "reject")} /></> : null}{shareEvents ? <Text style={styles.muted}>{sw ? "Majaribio ya kushiriki" : "Share-sheet openings"}: {shareEvents.length}. {sw ? "Hii haithibitishi kupokelewa." : "This does not confirm delivery."}</Text> : null}</Surface> : null}{snapshot.approvalStatus === "approved" && canGenerate ? <Button label={sw ? "Shiriki muhtasari salama" : "Share safe summary"} variant="secondary" onPress={() => void shareSnapshot(snapshot._id, safeText(snapshot))} /> : null}</Surface>)}
    {snapshots?.length === 0 ? <Surface><Text style={styles.muted}>{sw ? "Hakuna taarifa katika hali hii." : "No report is available in this state."}</Text></Surface> : null}
  </Screen>;
}

function Metric({ value, label }: { value: unknown; label: string }) { return <View style={styles.metric}><Text style={styles.metricValue}>{value === null || value === undefined ? "—" : String(value)}</Text><Text style={styles.muted}>{label}</Text></View>; }
const styles = StyleSheet.create({ hero: { backgroundColor: colors.burgundy, borderRadius: radius.xl, padding: spacing.xl, gap: spacing.sm }, kicker: { color: colors.peach, fontFamily: type.bold, fontSize: 11, letterSpacing: 1.2 }, heroTitle: { color: colors.surface, fontFamily: type.bold, fontSize: 27, lineHeight: 32 }, heroBody: { color: "#FAEAF0", fontFamily: type.regular, fontSize: 14, lineHeight: 21 }, tabs: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }, row: { flexDirection: "row", alignItems: "center", gap: spacing.md }, icon: { width: 44, height: 44, borderRadius: 15, backgroundColor: colors.softPink, alignItems: "center", justifyContent: "center" }, flex: { flex: 1 }, title: { color: colors.ink, fontFamily: type.bold, fontSize: 16 }, muted: { color: colors.inkMuted, fontFamily: type.regular, fontSize: 12, lineHeight: 18 }, badge: { color: colors.burgundy, fontFamily: type.bold, fontSize: 11, textTransform: "uppercase" }, metrics: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.md }, metric: { flex: 1, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, padding: spacing.sm }, metricValue: { color: colors.ink, fontFamily: type.bold, fontSize: 20 }, flags: { marginTop: spacing.md, color: colors.orange, fontFamily: type.medium, fontSize: 12, lineHeight: 18 }, preview: { color: colors.ink, fontFamily: type.regular, fontSize: 13, lineHeight: 19 }, input: { minHeight: 88, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, color: colors.ink, padding: spacing.md, textAlignVertical: "top" } });

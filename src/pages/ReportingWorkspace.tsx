import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery } from "convex/react";
import { Download, Printer, ShieldCheck, Users, AlertCircle, BarChart3 } from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import {
  csvCell,
  formatImpactValue,
  impactMetrics,
  impactPeriod,
  type ImpactBreakdownMap,
} from "../../shared/impactReporting";
import { reportedAgeBands, reportedGenders } from "../../shared/caseReportingLabels";
import { useLanguage } from "@/providers/LanguageProvider";
import { usePlainError } from "@/i18n/usePlainError";
import { useCopy } from "@/i18n/useCopy";
import AdminPageIntro from "@/components/admin/AdminPageIntro";
import BrandLoading from "@/components/shared/BrandLoading";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";

const readable = (value: string) => value.replaceAll("_", " ");
const date = (value: number) =>
  new Date(value).toLocaleString("en-TZ", { timeZone: "Africa/Dar_es_Salaam" });

function downloadCsv(filename: string, rows: unknown[][]) {
  const csv = "\uFEFF" + rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function labelForBucket(kind: "gender" | "age" | "region" | "issue", key: string, sw: boolean) {
  if (key === "unrecorded" || key === "Unrecorded") return sw ? "Haijarekodiwa" : "Not recorded";
  if (kind === "gender" && key in reportedGenders) {
    return reportedGenders[key as keyof typeof reportedGenders][Number(sw)];
  }
  if (kind === "age" && key in reportedAgeBands) {
    return reportedAgeBands[key as keyof typeof reportedAgeBands][Number(sw)];
  }
  return readable(key);
}

function BreakdownBars({
  title,
  kind,
  data,
  sw,
}: {
  title: string;
  kind: "gender" | "age" | "region" | "issue";
  data: Record<string, number | null>;
  sw: boolean;
}) {
  const entries = Object.entries(data).sort((a, b) => (b[1] ?? -1) - (a[1] ?? -1));
  const max = Math.max(1, ...entries.map(([, v]) => (typeof v === "number" ? v : 0)));
  return (
    <div className="space-y-2.5">
      <h3 className="text-sm font-semibold text-neutral-800">{title}</h3>
      {!entries.length ? (
        <p className="text-xs text-neutral-500">
          {sw ? "Hakuna taarifa katika kipindi hiki." : "No records in this period."}
        </p>
      ) : (
        <div className="space-y-2">
          {entries.map(([key, value]) => {
            const pct = typeof value === "number" ? Math.max(4, Math.round((value / max) * 100)) : 0;
            return (
              <div key={key} className="space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate font-medium text-neutral-700 capitalize">
                    {labelForBucket(kind, key, sw)}
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-neutral-900">
                    {formatImpactValue(value, "", sw)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                  {typeof value === "number" && value > 0 && (
                    <div
                      className="h-full rounded-full bg-[#238C8C] transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function ReportingWorkspace() {
  const readError = usePlainError();
  const c = useCopy();
  const access = useQuery(api.users.currentAccess);
  const sw = useLanguage().locale === "sw";
  const t = (en: string, kiswahili: string) => (sw ? kiswahili : en);

  const operations = access?.roles.some((role) =>
    ["admin", "staff", "supervisor"].includes(role),
  );
  const canApprove =
    access?.roles.some((role) => role === "admin" || role === "supervisor") ?? false;

  const [days, setDays] = useState(30);
  const [region, setRegion] = useState("");
  const [issueCategory, setIssueCategory] = useState("");
  const [tab, setTab] = useState<"operations" | "scorecard" | "donors">("operations");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const report = useQuery(
    api.reporting.operationsReport,
    operations
      ? {
          days,
          ...(region ? { region } : {}),
          ...(issueCategory ? { issueCategory } : {}),
        }
      : "skip",
  );
  const drafts = useQuery(api.reporting.listSnapshots, { status: "draft" });
  const approved = useQuery(api.reporting.listSnapshots, { status: "approved" });
  const rejected = useQuery(api.reporting.listSnapshots, { status: "rejected" });
  const generate = useMutation(api.reporting.generateDonorSafeSnapshot);
  const approve = useMutation(api.reporting.approveSnapshot);
  const reject = useMutation(api.reporting.rejectSnapshot);

  async function generateDraft() {
    setBusy("generate");
    setError("");
    setNotice("");
    try {
      await generate({ days });
      setNotice(
        t(
          "Draft generated. A different administrator or supervisor must review it before donors can see it.",
          "Rasimu imeundwa. Msimamizi mwingine lazima aikague kabla wafadhili hawajaiona.",
        ),
      );
    } catch (cause) {
      setError(readError(cause, t("Could not prepare the report.", "Ripoti haikuandaliwa.")));
    } finally {
      setBusy(null);
    }
  }

  async function decide(snapshotId: Id<"metric_snapshots">, decision: "approved" | "rejected") {
    setBusy(snapshotId);
    setError("");
    setNotice("");
    try {
      const note = notes[snapshotId]?.trim() ?? "";
      if (decision === "approved") await approve({ snapshotId, note });
      else await reject({ snapshotId, reason: note });
      setNotice(
        decision === "approved"
          ? t("Snapshot approved for donor and stakeholder viewing.", "Muhtasari umeidhinishwa kwa wafadhili na wadau.")
          : t("Snapshot rejected and retained in the review history.", "Rasimu imekataliwa na kuhifadhiwa kwenye historia."),
      );
    } catch (cause) {
      setError(readError(cause, t("Could not record the decision.", "Uamuzi haukuhifadhiwa.")));
    } finally {
      setBusy(null);
    }
  }

  function exportOperationsCsv() {
    if (!report) return;
    const rows: unknown[][] = [
      ["Haki Yangu Operations Report", impactPeriod(report.periodStart, report.periodEnd, sw)],
      ["Definition Version", report.definitionVersion],
      ["Region Filter", region || "All"],
      ["Issue Filter", issueCategory || "All"],
      [],
      ["Section", "Metric", "Value"],
      ["Funnel", "Unique people asking for help", report.funnel.uniquePeopleRequested],
      ["Funnel", "Requests submitted", report.funnel.requestsSubmitted],
      ["Funnel", "Cases opened", report.funnel.casesCreated],
      ["Funnel", "Unique people contact attempted", report.funnel.uniquePeopleContactAttempted],
      ["Funnel", "Unique people reached", report.funnel.uniquePeopleReached],
      ["Funnel", "Unique people legal help delivered", report.funnel.uniquePeopleHelpDelivered],
      ["Funnel", "Unique people helped (delivered / resolved / referral delivered)", report.funnel.uniquePeopleHelped],
      ["Referrals", "Referrals sent", report.funnel.referralsSent],
      ["Referrals", "Referral services delivered", report.funnel.referralServicesDelivered],
      ["Unmet Demand", "Pending triage", report.unmetDemand.pendingTriage],
      ["Unmet Demand", "Waiting for information", report.unmetDemand.waitingForInfo],
      ["Unmet Demand", "Declined or expired offers", report.unmetDemand.declinedOrExpiredOffers],
      ["Unmet Demand", "Unreachable people", report.unmetDemand.unreachablePeople],
      ["Unmet Demand", "Closed unresolved", report.unmetDemand.closedUnresolved],
      ["Unmet Demand", "Withdrawn requests", report.unmetDemand.withdrawnRequests],
      ["Activity", "Help messages", report.activity.helpMessages ?? "Unavailable"],
      ["Activity", "Settled AI calls", report.activity.aiCalls ?? "Unavailable"],
      ["Activity", "Estimated AI cost (USD)", report.activity.aiCostUsd ?? "Unavailable"],
      ["Demographics", "Cases with demographics recorded", report.demographics.recordedCases],
      ["Demographics", "Demographics completion rate (%)", report.demographics.completionRate],
      [],
      ["Gender Breakdown", "Category", "Cases"],
      ...Object.entries(report.demographics.byGender).map(([k, v]) => ["Gender", labelForBucket("gender", k, sw), v]),
      [],
      ["Age Band Breakdown", "Category", "Cases"],
      ...Object.entries(report.demographics.byAgeBand).map(([k, v]) => ["Age Band", labelForBucket("age", k, sw), v]),
      [],
      ["Region Breakdown", "Region", "Requests"],
      ...Object.entries(report.geography.byRegion).map(([k, v]) => ["Region", k, v]),
      [],
      ["Issue Breakdown", "Issue", "Requests"],
      ...Object.entries(report.geography.byIssue).map(([k, v]) => ["Issue", readable(k), v]),
    ];
    downloadCsv(`haki-yangu-operations-${days}d.csv`, rows);
  }

  function exportScorecardCsv() {
    if (!report) return;
    const rows: unknown[][] = [
      ["Haki Yangu Paralegal & Helper Scorecard", impactPeriod(report.periodStart, report.periodEnd, sw)],
      [],
      [
        "Helper Name",
        "Role",
        "Offers Received",
        "Offers Accepted",
        "Declined / Expired",
        "Avg Response (Hours)",
        "People Reached",
        "Help Delivered",
        "Outcomes Resolved",
        "Outcomes Unresolved",
        "Open Cases",
      ],
      ...report.helperScorecard.map((h) => [
        h.name,
        h.role,
        h.offersReceived,
        h.offersAccepted,
        h.offersDeclinedOrExpired,
        h.avgResponseHours ?? "",
        h.peopleReached,
        h.helpDelivered,
        h.outcomesResolved,
        h.outcomesUnresolved,
        h.openCases,
      ]),
    ];
    downloadCsv(`haki-yangu-helper-scorecard-${days}d.csv`, rows);
  }

  function exportDonorSnapshotCsv(snapshot: NonNullable<typeof approved>[number]) {
    const vals = snapshot.values as Record<string, number | null>;
    const b = snapshot.breakdowns as
      | { byGender: ImpactBreakdownMap; byAgeBand: ImpactBreakdownMap; byRegion: ImpactBreakdownMap; byIssue: ImpactBreakdownMap }
      | undefined;
    const rows: unknown[][] = [
      ["Haki Yangu Approved Donor Impact Report", impactPeriod(snapshot.periodStart, snapshot.periodEnd, sw)],
      ["Status", snapshot.approvalStatus],
      ["Definition Version", snapshot.definitionVersion],
      ["Privacy Rule", "Counts 1-4 are hidden for privacy"],
      [],
      ["Metric", "Value", "Definition"],
      ...impactMetrics
        .filter((m) => vals[m.key] !== undefined)
        .map((m) => [
          sw ? m.sw : m.en,
          formatImpactValue(vals[m.key], m.unit, sw),
          sw ? m.meaningSw : m.meaning,
        ]),
    ];
    if (b) {
      const appendGroup = (label: string, kind: "gender" | "age" | "region" | "issue", map: ImpactBreakdownMap) => {
        const items = Object.entries(map);
        if (!items.length) return;
        rows.push([], [label, "Count"]);
        for (const [k, v] of items) rows.push([labelForBucket(kind, k, sw), formatImpactValue(v, "", sw)]);
      };
      appendGroup("By Gender", "gender", b.byGender);
      appendGroup("By Age Group", "age", b.byAgeBand);
      appendGroup("By Region", "region", b.byRegion);
      appendGroup("By Legal Issue", "issue", b.byIssue);
    }
    downloadCsv(`haki-yangu-donor-approved-${snapshot._id}.csv`, rows);
  }

  return (
    <Layout>
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            to={
              access?.roles.includes("supervisor") && !access.roles.includes("admin")
                ? "/dashboard/supervisor"
                : "/dashboard/staff"
            }
            className="text-sm font-medium text-primary underline underline-offset-4"
          >
            {c("Back to LSF operations")}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            {access?.roles.includes("admin") && (
              <Link
                className="rounded-lg border border-[#E6DDE2] bg-white px-3 py-2 text-xs font-semibold text-primary hover:bg-neutral-50"
                to="/admin?tab=sara-analytics"
              >
                {t("AI & Chatbot Analytics →", "Takwimu za AI na Chatbot →")}
              </Link>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => window.print()}
            >
              <Printer className="mr-1.5 h-4 w-4" />
              {t("Print / Save PDF", "Chapisha / PDF")}
            </Button>
          </div>
        </div>

        <AdminPageIntro
          title={c("Impact reports")}
          body={t(
            "Track who asked for help, who received legal assistance, what is still waiting, and export donor-safe summaries.",
            "Fuatilia walioomba msaada, waliopokea msaada wa kisheria, kinachosubiri, na pakua muhtasari salama kwa wafadhili.",
          )}
          pose="direction"
        />

        {/* Workspace Navigation Tabs */}
        {operations && (
          <nav
            aria-label={t("Reporting sections", "Sehemu za taarifa")}
            className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6DDE2] pb-3 print:hidden"
          >
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ["operations", t("Operations & Impact", "Uendeshaji na Athari"), BarChart3],
                  ["scorecard", t("Paralegal & Helper Scorecard", "Utendaji wa Watoa Msaada"), Users],
                  ["donors", t("Donor Snapshots & Approval", "Muhtasari wa Wafadhili"), ShieldCheck],
                ] as const
              ).map(([key, label, Icon]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                    tab === key
                      ? "bg-[#7A1B47] text-white"
                      : "border border-[#E6DDE2] bg-white text-neutral-700 hover:bg-neutral-50"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {label}
                </button>
              ))}
            </div>
          </nav>
        )}

        {error && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            {error}
          </p>
        )}
        {notice && (
          <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            {notice}
          </p>
        )}

        {/* TAB 1: OPERATIONS & IMPACT */}
        {operations && tab === "operations" && (
          <section className="space-y-6">
            {/* Filter & Export Bar */}
            <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-[#E6DDE2] bg-white p-4 print:hidden">
              <div className="flex flex-wrap gap-3">
                <label className="text-xs font-medium text-neutral-700">
                  {t("Period", "Kipindi")}
                  <select
                    value={days}
                    onChange={(e) => setDays(Number(e.target.value))}
                    className="mt-1 block min-h-10 rounded-lg border bg-white px-3 text-sm"
                  >
                    <option value={7}>{t("Last 7 days", "Siku 7 zilizopita")}</option>
                    <option value={30}>{t("Last 30 days", "Siku 30 zilizopita")}</option>
                    <option value={90}>{t("Last 90 days", "Siku 90 zilizopita")}</option>
                    <option value={365}>{t("Last 12 months", "Miezi 12 iliyopita")}</option>
                  </select>
                </label>
                <label className="text-xs font-medium text-neutral-700">
                  {t("Region", "Mkoa")}
                  <select
                    value={region}
                    onChange={(e) => setRegion(e.target.value)}
                    className="mt-1 block min-h-10 rounded-lg border bg-white px-3 text-sm"
                  >
                    <option value="">{t("All regions", "Mikoa yote")}</option>
                    {(report?.availableRegions ?? []).map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-medium text-neutral-700">
                  {t("Legal issue", "Aina ya tatizo")}
                  <select
                    value={issueCategory}
                    onChange={(e) => setIssueCategory(e.target.value)}
                    className="mt-1 block min-h-10 rounded-lg border bg-white px-3 text-sm"
                  >
                    <option value="">{t("All issues", "Masuala yote")}</option>
                    {(report?.availableIssues ?? []).map((i) => (
                      <option key={i} value={i}>
                        {readable(i)}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!report}
                onClick={exportOperationsCsv}
              >
                <Download className="mr-1.5 h-4 w-4" />
                {t("Export Operations CSV", "Pakua CSV ya Uendeshaji")}
              </Button>
            </div>

            {!report ? (
              <BrandLoading compact text={t("Calculating report…", "Inahesabu taarifa…")} />
            ) : (
              <>
                {/* 4 Headline KPIs */}
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-2xl border border-[#E6DDE2] bg-white p-5">
                    <p className="text-xs font-medium text-neutral-600">
                      {t("People asking for help", "Watu walioomba msaada")}
                    </p>
                    <p className="mt-1.5 text-3xl font-bold tabular-nums text-neutral-900">
                      {report.funnel.uniquePeopleRequested.toLocaleString()}
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">
                      {report.funnel.requestsSubmitted.toLocaleString()}{" "}
                      {t("requests submitted", "maombi yaliyotumwa")}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#D9E8E3] bg-[#F1F7F5] p-5">
                    <p className="text-xs font-medium text-[#175B5B]">
                      {t("Unique people helped", "Watu tofauti waliosaidiwa")}
                    </p>
                    <p className="mt-1.5 text-3xl font-bold tabular-nums text-[#175B5B]">
                      {report.funnel.uniquePeopleHelped.toLocaleString()}
                    </p>
                    <p className="mt-1 text-xs text-[#246E6E]">
                      {report.funnel.uniquePeopleReached.toLocaleString()}{" "}
                      {t("reached · ", "waliofikiwa · ")}
                      {report.funnel.referralServicesDelivered.toLocaleString()}{" "}
                      {t("referrals delivered", "rufaa zilizohudumiwa")}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-5">
                    <p className="text-xs font-medium text-amber-900">
                      {t("Still waiting / unresolved", "Wanaosubiri / hawajatatuliwa")}
                    </p>
                    <p className="mt-1.5 text-3xl font-bold tabular-nums text-amber-950">
                      {(
                        report.unmetDemand.pendingTriage +
                        report.unmetDemand.waitingForInfo +
                        report.unmetDemand.unreachablePeople
                      ).toLocaleString()}
                    </p>
                    <p className="mt-1 text-xs text-amber-800">
                      {report.unmetDemand.declinedOrExpiredOffers}{" "}
                      {t("declined/expired offers", "ofa zilizokataliwa/kuisha")}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-[#E6DDE2] bg-white p-5">
                    <p className="text-xs font-medium text-neutral-600">
                      {t("Messages & AI spend", "Ujumbe na gharama ya AI")}
                    </p>
                    <p className="mt-1.5 text-3xl font-bold tabular-nums text-neutral-900">
                      {formatImpactValue(report.activity.aiCostUsd, "USD", sw)}
                    </p>
                    <p className="mt-1 text-xs text-neutral-500">
                      {formatImpactValue(report.activity.helpMessages, "", sw)}{" "}
                      {t("messages · ", "ujumbe · ")}
                      {formatImpactValue(report.activity.aiCalls, "", sw)}{" "}
                      {t("AI calls", "matumizi ya AI")}
                    </p>
                  </div>
                </div>

                {/* Delivery Funnel + Unmet Demand */}
                <div className="grid gap-5 lg:grid-cols-2">
                  <div className="space-y-4 rounded-2xl border border-[#E6DDE2] bg-white p-5">
                    <div>
                      <h2 className="text-base font-semibold text-neutral-900">
                        {t("From request to confirmed help", "Kutoka ombi hadi msaada uliothibitishwa")}
                      </h2>
                      <p className="text-xs text-neutral-500">
                        {impactPeriod(report.periodStart, report.periodEnd, sw)} ·{" "}
                        {t("No personal details exported", "Bila taarifa binafsi")}
                      </p>
                    </div>
                    <div className="space-y-3">
                      {[
                        [t("Unique people asking", "Watu walioomba"), report.funnel.uniquePeopleRequested],
                        [t("Cases opened", "Kesi zilizofunguliwa"), report.funnel.casesCreated],
                        [t("Contact attempted", "Mawasiliano yamejaribiwa"), report.funnel.uniquePeopleContactAttempted],
                        [t("Person reached", "Mtu amefikiwa"), report.funnel.uniquePeopleReached],
                        [t("Legal help delivered", "Msaada wa kisheria umetolewa"), report.funnel.uniquePeopleHelpDelivered],
                        [t("Referrals sent", "Rufaa zilizotumwa"), report.funnel.referralsSent],
                        [t("Referral services delivered", "Huduma za rufaa zilizotolewa"), report.funnel.referralServicesDelivered],
                      ].map(([label, val]) => {
                        const num = Number(val);
                        const base = Math.max(1, report.funnel.uniquePeopleRequested, report.funnel.casesCreated);
                        const pct = Math.min(100, Math.max(num > 0 ? 5 : 0, Math.round((num / base) * 100)));
                        return (
                          <div key={String(label)} className="space-y-1">
                            <div className="flex justify-between text-xs">
                              <span className="font-medium text-neutral-700">{label}</span>
                              <span className="font-semibold tabular-nums text-neutral-900">
                                {num.toLocaleString()}
                              </span>
                            </div>
                            <div className="h-2 w-full overflow-hidden rounded-full bg-neutral-100">
                              <div className="h-full rounded-full bg-[#7A1B47]" style={{ width: `${pct}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-4 rounded-2xl border border-[#E6DDE2] bg-white p-5">
                    <div className="flex items-start gap-2">
                      <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                      <div>
                        <h2 className="text-base font-semibold text-neutral-900">
                          {t("What is holding up the rest?", "Nini kinazuia wengine kupata msaada?")}
                        </h2>
                        <p className="text-xs text-neutral-500">
                          {t(
                            "Separates people still waiting from unreachable, declined, withdrawn, and unresolved work.",
                            "Hutenganisha wanaosubiri, wasiopatikana, ofa zilizokataliwa, walioondoa ombi, na kesi zisizotatuliwa.",
                          )}
                        </p>
                      </div>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {[
                        [t("Pending triage / review", "Zinasubiri ukaguzi"), report.unmetDemand.pendingTriage],
                        [t("Waiting for information", "Zinasubiri taarifa"), report.unmetDemand.waitingForInfo],
                        [t("Declined or expired offers", "Ofa zilizokataliwa/kuisha"), report.unmetDemand.declinedOrExpiredOffers],
                        [t("Could not reach person", "Watu wasiopatikana"), report.unmetDemand.unreachablePeople],
                        [t("Closed unresolved", "Zimefungwa bila kutatuliwa"), report.unmetDemand.closedUnresolved],
                        [t("Withdrawn by user", "Zimeondolewa na mwombaji"), report.unmetDemand.withdrawnRequests],
                      ].map(([label, val]) => (
                        <div key={String(label)} className="rounded-xl border border-[#EFE8EC] bg-neutral-50 p-3.5">
                          <p className="text-xs text-neutral-600">{label}</p>
                          <p className="mt-1 text-xl font-bold tabular-nums text-neutral-900">
                            {Number(val).toLocaleString()}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Demographics & Geography */}
                <div className="grid gap-5 lg:grid-cols-2">
                  <div className="space-y-5 rounded-2xl border border-[#E6DDE2] bg-white p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-base font-semibold text-neutral-900">
                        {t("Demographics (Gender & Age)", "Takwimu za Jinsia na Umri")}
                      </h2>
                      <span className="rounded-full bg-[#F1F7F5] px-2.5 py-1 text-xs font-semibold text-[#175B5B]">
                        {report.demographics.completionRate}%{" "}
                        {t("of cases recorded", "ya kesi zimerekodiwa")}
                      </span>
                    </div>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <BreakdownBars
                        title={t("By gender", "Kwa jinsia")}
                        kind="gender"
                        data={report.demographics.byGender}
                        sw={sw}
                      />
                      <BreakdownBars
                        title={t("By age group", "Kwa kundi la umri")}
                        kind="age"
                        data={report.demographics.byAgeBand}
                        sw={sw}
                      />
                    </div>
                  </div>

                  <div className="space-y-5 rounded-2xl border border-[#E6DDE2] bg-white p-5">
                    <h2 className="text-base font-semibold text-neutral-900">
                      {t("Demand by Region & Legal Issue", "Maombi kwa Mkoa na Aina ya Tatizo")}
                    </h2>
                    <div className="grid gap-5 sm:grid-cols-2">
                      <BreakdownBars
                        title={t("By region", "Kwa mkoa")}
                        kind="region"
                        data={report.geography.byRegion}
                        sw={sw}
                      />
                      <BreakdownBars
                        title={t("By legal issue", "Kwa aina ya tatizo")}
                        kind="issue"
                        data={report.geography.byIssue}
                        sw={sw}
                      />
                    </div>
                  </div>
                </div>
              </>
            )}
          </section>
        )}

        {/* TAB 2: PARALEGAL & HELPER SCORECARD */}
        {operations && tab === "scorecard" && (
          <section className="space-y-4 rounded-2xl border border-[#E6DDE2] bg-white p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold text-neutral-900">
                  {t("Paralegal & helper scorecard", "Utendaji wa wasaidizi wa kisheria")}
                </h2>
                <p className="text-xs text-neutral-500">
                  {t(
                    "Offers received, acceptance speed, people reached, legal help delivered, and active caseload.",
                    "Ofa zilizopokelewa, kasi ya kujibu, watu waliofikiwa, msaada uliotolewa, na kesi zilizo wazi.",
                  )}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={!report}
                onClick={exportScorecardCsv}
              >
                <Download className="mr-1.5 h-4 w-4" />
                {t("Export Scorecard CSV", "Pakua CSV ya Utendaji")}
              </Button>
            </div>
            {!report ? (
              <BrandLoading compact text={t("Loading scorecard…", "Inapakia utendaji…")} />
            ) : !report.helperScorecard.length ? (
              <p className="rounded-xl bg-neutral-50 p-5 text-sm text-neutral-600">
                {t("No helper activity recorded in this period.", "Hakuna shughuli za watoa msaada katika kipindi hiki.")}
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#E6DDE2] text-xs font-semibold text-neutral-600">
                      <th className="py-2.5 pr-3">{t("Helper", "Mtoa msaada")}</th>
                      <th className="px-2 py-2.5 text-right">{t("Offers", "Ofa")}</th>
                      <th className="px-2 py-2.5 text-right">{t("Accepted", "Zilikubaliwa")}</th>
                      <th className="px-2 py-2.5 text-right">{t("Declined/Exp.", "Zilikataliwa")}</th>
                      <th className="px-2 py-2.5 text-right">{t("Avg Reply", "Muda wa Jibu")}</th>
                      <th className="px-2 py-2.5 text-right">{t("Reached", "Waliofikiwa")}</th>
                      <th className="px-2 py-2.5 text-right">{t("Help Delivered", "Waliosaidiwa")}</th>
                      <th className="px-2 py-2.5 text-right">{t("Resolved", "Zilizotatuliwa")}</th>
                      <th className="pl-2 py-2.5 text-right">{t("Open", "Zilizo wazi")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0E9ED]">
                    {report.helperScorecard.map((row) => (
                      <tr key={row.userId} className="hover:bg-neutral-50">
                        <td className="py-3 pr-3">
                          <span className="block font-semibold text-neutral-900">{row.name}</span>
                          <span className="text-xs capitalize text-neutral-500">
                            {readable(row.role)}
                          </span>
                        </td>
                        <td className="px-2 py-3 text-right tabular-nums">{row.offersReceived}</td>
                        <td className="px-2 py-3 text-right tabular-nums text-[#175B5B] font-medium">
                          {row.offersAccepted}
                        </td>
                        <td className="px-2 py-3 text-right tabular-nums text-amber-800">
                          {row.offersDeclinedOrExpired}
                        </td>
                        <td className="px-2 py-3 text-right tabular-nums text-neutral-600">
                          {row.avgResponseHours !== null ? `${row.avgResponseHours}h` : "—"}
                        </td>
                        <td className="px-2 py-3 text-right tabular-nums">{row.peopleReached}</td>
                        <td className="px-2 py-3 text-right tabular-nums font-semibold text-[#7A1B47]">
                          {row.helpDelivered}
                        </td>
                        <td className="px-2 py-3 text-right tabular-nums">{row.outcomesResolved}</td>
                        <td className="pl-2 py-3 text-right tabular-nums font-medium">{row.openCases}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: DONOR SNAPSHOTS & INDEPENDENT APPROVAL */}
        {(!operations || tab === "donors") && (
          <div className="space-y-6">
            {operations && (
              <section className="rounded-2xl border border-[#E6DDE2] bg-white p-6 print:hidden">
                <h2 className="text-lg font-semibold">{c("Prepare a snapshot")}</h2>
                <p className="mt-1 text-sm text-neutral-600">
                  {c(
                    "Create a private summary of the work done. Small totals are hidden to protect people. Another administrator or supervisor reviews the draft before donors can see it.",
                  )}
                </p>
                <div className="mt-4 flex flex-wrap items-end gap-3">
                  <label className="text-sm font-medium">
                    {c("Reporting period")}
                    <select
                      className="mt-1 block rounded-lg border p-2.5"
                      value={days}
                      onChange={(event) => setDays(Number(event.target.value))}
                    >
                      <option value={7}>{c("Last 7 days")}</option>
                      <option value={30}>{c("Last 30 days")}</option>
                      <option value={90}>{c("Last 90 days")}</option>
                      <option value={365}>{c("Last 365 days")}</option>
                    </select>
                  </label>
                  <Button disabled={busy !== null} onClick={() => void generateDraft()}>
                    {busy === "generate" ? t("Preparing…", "Inaandaa…") : t("Generate private draft", "Unda rasimu ya ndani")}
                  </Button>
                </div>
              </section>
            )}

            {operations && (
              <section className="space-y-4">
                <h2 className="text-lg font-semibold">{c("Awaiting independent review")}</h2>
                {drafts === undefined ? (
                  <BrandLoading compact text={c("Loading drafts…")} />
                ) : !drafts.length ? (
                  <p className="rounded-2xl border bg-white p-6 text-sm text-neutral-600">
                    {c("No draft snapshots awaiting review.")}
                  </p>
                ) : (
                  <div className="space-y-5">
                    {drafts.map((snapshot) => (
                      <article key={snapshot._id} className="rounded-2xl border bg-white p-6">
                        <div className="flex flex-wrap justify-between gap-3">
                          <div>
                            <h3 className="font-semibold">
                              {date(snapshot.periodStart)} – {date(snapshot.periodEnd)}
                            </h3>
                            <p className="text-xs text-neutral-500">
                              {c("Generated ")}
                              {date(snapshot.generatedAt)}
                              {c(" · Definition ")}
                              {snapshot.definitionVersion}
                            </p>
                          </div>
                          <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-800">
                            {c("Draft")}
                          </span>
                        </div>
                        <p className="mt-3 text-sm text-neutral-700">{snapshot.publicSummary}</p>
                        <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {Object.entries(snapshot.values as Record<string, number | null>)
                            .filter(([key]) => key !== "periodDays")
                            .map(([key, value]) => {
                              const metric = impactMetrics.find((item) => item.key === key);
                              return (
                                <div key={key} className="rounded-lg bg-neutral-50 p-3">
                                  <p className="text-xs text-neutral-600">
                                    {metric ? (sw ? metric.sw : metric.en) : readable(key)}
                                  </p>
                                  <p className="font-semibold">
                                    {formatImpactValue(value, metric?.unit, sw)}
                                  </p>
                                </div>
                              );
                            })}
                        </div>
                        {snapshot.breakdowns && (
                          <div className="mt-5 grid gap-5 border-t pt-4 sm:grid-cols-2">
                            <BreakdownBars title={t("By gender (suppressed <5)", "Kwa jinsia (<5 hufichwa)")} kind="gender" data={snapshot.breakdowns.byGender} sw={sw} />
                            <BreakdownBars title={t("By age group (suppressed <5)", "Kwa umri (<5 hufichwa)")} kind="age" data={snapshot.breakdowns.byAgeBand} sw={sw} />
                            <BreakdownBars title={t("By region (suppressed <5)", "Kwa mkoa (<5 hufichwa)")} kind="region" data={snapshot.breakdowns.byRegion} sw={sw} />
                            <BreakdownBars title={t("By issue (suppressed <5)", "Kwa tatizo (<5 hufichwa)")} kind="issue" data={snapshot.breakdowns.byIssue} sw={sw} />
                          </div>
                        )}
                        <div className="mt-4">
                          <h4 className="text-sm font-semibold">{c("Disclosure and quality flags")}</h4>
                          {snapshot.qualityFlags.length ? (
                            <ul className="mt-2 list-disc pl-5 text-sm text-amber-800">
                              {snapshot.qualityFlags.map((flag) => (
                                <li key={flag}>{readable(flag)}</li>
                              ))}
                            </ul>
                          ) : (
                            <p className="text-sm text-neutral-600">{c("No quality flags recorded.")}</p>
                          )}
                        </div>
                        {canApprove ? (
                          <div className="mt-5 border-t pt-4">
                            <label className="block text-sm font-medium" htmlFor={`report-note-${snapshot._id}`}>
                              {c("Disclosure review and decision reason (10+ characters)")}
                            </label>
                            <textarea
                              id={`report-note-${snapshot._id}`}
                              maxLength={2000}
                              className="mt-2 min-h-24 w-full rounded-lg border p-3"
                              value={notes[snapshot._id] ?? ""}
                              onChange={(event) =>
                                setNotes((current) => ({ ...current, [snapshot._id]: event.target.value }))
                              }
                            />
                            <p className="mt-2 text-xs text-neutral-600">
                              {c("The person who prepared this draft cannot approve it. A different administrator or supervisor must review it.")}
                            </p>
                            <div className="mt-3 flex flex-wrap gap-2">
                              <Button
                                disabled={busy !== null || (notes[snapshot._id]?.trim().length ?? 0) < 10}
                                onClick={() => void decide(snapshot._id, "approved")}
                              >
                                {c("Approve for donors")}
                              </Button>
                              <Button
                                variant="outline"
                                disabled={busy !== null || (notes[snapshot._id]?.trim().length ?? 0) < 10}
                                onClick={() => void decide(snapshot._id, "rejected")}
                              >
                                {c("Reject draft")}
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <p className="mt-4 text-sm text-neutral-600">
                            {c("An administrator or supervisor must review this draft.")}
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </section>
            )}

            <section className="space-y-4">
              <h2 className="text-lg font-semibold">{c("Approved and rejected history")}</h2>
              <div className="grid gap-4 md:grid-cols-2">
                {[...(approved ?? []), ...(rejected ?? [])]
                  .sort((a, b) => b.generatedAt - a.generatedAt)
                  .map((snapshot) => (
                    <article key={snapshot._id} className="space-y-3 rounded-2xl border bg-white p-5">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                            snapshot.approvalStatus === "approved"
                              ? "bg-[#F1F7F5] text-[#175B5B]"
                              : "bg-neutral-100 text-neutral-600"
                          }`}
                        >
                          {snapshot.approvalStatus}
                        </span>
                        {snapshot.approvalStatus === "approved" && (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="print:hidden"
                            onClick={() => exportDonorSnapshotCsv(snapshot)}
                          >
                            <Download className="mr-1.5 h-3.5 w-3.5" />
                            {t("Export Donor CSV", "Pakua CSV")}
                          </Button>
                        )}
                      </div>
                      <h3 className="font-semibold">
                        {impactPeriod(snapshot.periodStart, snapshot.periodEnd, sw)}
                      </h3>
                      <div className="grid grid-cols-3 gap-2 text-xs">
                        <div className="rounded-lg bg-neutral-50 p-2.5">
                          <span className="block text-neutral-500">{t("People helped", "Waliosaidiwa")}</span>
                          <strong className="text-sm">
                            {formatImpactValue((snapshot.values as Record<string, number | null>).uniquePeopleHelped, "", sw)}
                          </strong>
                        </div>
                        <div className="rounded-lg bg-neutral-50 p-2.5">
                          <span className="block text-neutral-500">{t("Requests", "Maombi")}</span>
                          <strong className="text-sm">
                            {formatImpactValue((snapshot.values as Record<string, number | null>).requestsSubmitted, "", sw)}
                          </strong>
                        </div>
                        <div className="rounded-lg bg-neutral-50 p-2.5">
                          <span className="block text-neutral-500">{t("AI cost", "AI USD")}</span>
                          <strong className="text-sm">
                            {formatImpactValue((snapshot.values as Record<string, number | null>).aiCostUsd, "USD", sw)}
                          </strong>
                        </div>
                      </div>
                      <p className="text-sm text-neutral-600">
                        {snapshot.reviewNote || t("Approved aggregate summary.", "Muhtasari ulioidhinishwa.")}
                      </p>
                      {snapshot.approvedAt && (
                        <p className="text-xs text-neutral-500">
                          {c("Approved ")}
                          {date(snapshot.approvedAt)}
                        </p>
                      )}
                    </article>
                  ))}
                {approved !== undefined && rejected !== undefined && !approved.length && !rejected.length && (
                  <p className="rounded-2xl border bg-white p-6 text-sm text-neutral-600">
                    {c("No completed report decisions yet.")}
                  </p>
                )}
              </div>
              <p className="text-xs text-neutral-600">
                {c(
                  "Recent snapshots only. Donor accounts can query approved snapshots; drafts and rejected reports remain internal.",
                )}
              </p>
            </section>
          </div>
        )}
      </main>
    </Layout>
  );
}

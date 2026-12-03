import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { CheckCircle2, Circle, UserCheck } from "lucide-react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import {
  deliveryMilestones,
  reportedAgeBands,
  reportedGenders,
  type DeliveryMilestone,
} from "../../../shared/caseReportingLabels";
import { useLanguage } from "@/providers/LanguageProvider";
import { usePlainError } from "@/i18n/usePlainError";
import { Button } from "@/components/ui/button";

type Gender = keyof typeof reportedGenders;
type AgeBand = keyof typeof reportedAgeBands;

const milestoneOrder: DeliveryMilestone[] = [
  "contact_attempted",
  "person_reached",
  "help_delivered",
  "unreachable",
];

export default function CaseDeliveryTracker({ caseId }: { caseId: Id<"cases"> }) {
  const data = useQuery(api.caseReporting.workerDeliveryState, { caseId });
  const record = useMutation(api.caseReporting.recordDeliveryStep);
  const { locale } = useLanguage();
  const readError = usePlainError();
  const sw = locale === "sw";
  const t = (en: string, kiswahili: string) => (sw ? kiswahili : en);

  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [editDemo, setEditDemo] = useState(false);
  const [gender, setGender] = useState<Gender | "">("");
  const [ageBand, setAgeBand] = useState<AgeBand | "">("");

  if (!data || !data.canRecord) return null;

  const recordedMap = new Map<DeliveryMilestone, number>();
  for (const item of data.milestones) recordedMap.set(item.milestone, item.recordedAt);

  async function tapMilestone(milestone: DeliveryMilestone) {
    if (busy) return;
    setBusy(milestone);
    setNotice("");
    try {
      await record({ caseId, milestone });
      setNotice(t("Delivery progress saved.", "Hatua ya huduma imehifadhiwa."));
    } catch (err) {
      setNotice(readError(err, t("Could not record step.", "Hatua haikuhifadhiwa.")));
    } finally {
      setBusy(null);
    }
  }

  async function saveDemographics(event: FormEvent) {
    event.preventDefault();
    if (busy || !data) return;
    setBusy("demo");
    setNotice("");
    try {
      await record({
        caseId,
        expectedRevision: data.revision,
        gender: gender || undefined,
        ageBand: ageBand || undefined,
      });
      setEditDemo(false);
      setNotice(t("Optional demographics saved.", "Taarifa za hiari za umri na jinsia zimehifadhiwa."));
    } catch (err) {
      setNotice(readError(err, t("Could not save demographics.", "Taarifa hazikuhifadhiwa.")));
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="space-y-4 rounded-2xl border border-[#E6DDE2] bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-neutral-900">
            {t("Service delivery check-in", "Ufuatiliaji wa utoaji huduma")}
          </h2>
          <p className="text-xs text-neutral-600">
            {t(
              "Tap each step as it happens so LSF reports accurately show who received help.",
              "Gusa kila hatua inapokamilika ili taarifa za LSF zionyeshe kwa usahihi waliopata msaada.",
            )}
          </p>
        </div>
        {data.latestMilestone && (
          <span className="rounded-full bg-[#F1F7F5] px-3 py-1 text-xs font-semibold text-[#1E6F6F]">
            {deliveryMilestones[data.latestMilestone.milestone][Number(sw)]}
          </span>
        )}
      </div>

      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {milestoneOrder.map((key) => {
          const doneAt = recordedMap.get(key);
          const isUnreachable = key === "unreachable";
          return (
            <button
              key={key}
              type="button"
              disabled={busy !== null}
              onClick={() => void tapMilestone(key)}
              className={`flex min-h-12 items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-left text-sm font-medium transition-colors ${
                doneAt
                  ? isUnreachable
                    ? "border-amber-300 bg-amber-50 text-amber-900"
                    : "border-[#238C8C] bg-[#F1F7F5] text-[#175B5B]"
                  : "border-[#E6DDE2] bg-white text-neutral-800 hover:bg-neutral-50"
              }`}
            >
              {doneAt ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <Circle className="h-4 w-4 shrink-0 text-neutral-400" />
              )}
              <span className="min-w-0 flex-1">
                <span className="block leading-tight">
                  {deliveryMilestones[key][Number(sw)]}
                </span>
                {doneAt && (
                  <span className="mt-0.5 block text-[11px] font-normal opacity-80">
                    {new Date(doneAt).toLocaleDateString(sw ? "sw-TZ" : "en-TZ", {
                      timeZone: "Africa/Dar_es_Salaam",
                      day: "numeric",
                      month: "short",
                    })}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <div className="border-t border-[#EFE8EC] pt-3">
        {!editDemo ? (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-600">
            <span className="inline-flex items-center gap-1.5">
              <UserCheck className="h-4 w-4 text-[#238C8C]" />
              {t("Demographics (optional):", "Jinsia na umri (si lazima):")}{" "}
              <strong className="text-neutral-900">
                {[
                  data.gender ? reportedGenders[data.gender][Number(sw)] : null,
                  data.ageBand ? reportedAgeBands[data.ageBand][Number(sw)] : null,
                ]
                  .filter(Boolean)
                  .join(" · ") || t("Not recorded", "Haijarekodiwa")}
              </strong>
            </span>
            <button
              type="button"
              className="font-semibold text-primary underline underline-offset-4"
              onClick={() => {
                setGender(data.gender ?? "");
                setAgeBand(data.ageBand ?? "");
                setEditDemo(true);
                setNotice("");
              }}
            >
              {data.gender || data.ageBand
                ? t("Update", "Hariri")
                : t("Record age & gender", "Weka umri na jinsia")}
            </button>
          </div>
        ) : (
          <form onSubmit={saveDemographics} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs font-medium text-neutral-700">
                {t("Gender (optional)", "Jinsia (si lazima)")}
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value as Gender | "")}
                  className="mt-1 min-h-10 w-full rounded-lg border bg-white px-3 text-sm"
                >
                  <option value="">{t("Not recorded", "Haijarekodiwa")}</option>
                  {Object.entries(reportedGenders).map(([k, labels]) => (
                    <option key={k} value={k}>
                      {labels[Number(sw)]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-medium text-neutral-700">
                {t("Age group (optional)", "Kundi la umri (si lazima)")}
                <select
                  value={ageBand}
                  onChange={(e) => setAgeBand(e.target.value as AgeBand | "")}
                  className="mt-1 min-h-10 w-full rounded-lg border bg-white px-3 text-sm"
                >
                  <option value="">{t("Not recorded", "Haijarekodiwa")}</option>
                  {Object.entries(reportedAgeBands).map(([k, labels]) => (
                    <option key={k} value={k}>
                      {labels[Number(sw)]}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" disabled={busy !== null}>
                {busy === "demo" ? t("Saving…", "Inahifadhi…") : t("Save", "Hifadhi")}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={busy !== null}
                onClick={() => setEditDemo(false)}
              >
                {t("Cancel", "Ghairi")}
              </Button>
            </div>
          </form>
        )}
      </div>

      {notice && (
        <p role="status" className="text-xs font-medium text-[#1E6F6F]">
          {notice}
        </p>
      )}
    </section>
  );
}

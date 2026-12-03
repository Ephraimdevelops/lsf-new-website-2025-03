import { useState, type FormEvent } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import {
  reportedAgeBands,
  reportedGenders,
} from "../../../shared/caseReportingLabels";
import { useLanguage } from "@/providers/LanguageProvider";
import { useStatusLabel } from "@/i18n/useStatusLabel";
import { usePlainError } from "@/i18n/usePlainError";
import { Button } from "@/components/ui/button";

type Gender = keyof typeof reportedGenders;
type AgeBand = keyof typeof reportedAgeBands;
type Form = { gender: Gender | ""; ageBand: AgeBand | ""; revision: number };

export default function CaseSnapshot({ caseId }: { caseId: Id<"cases"> }) {
  const data = useQuery(api.caseReporting.snapshot, { caseId });
  const update = useMutation(api.caseReporting.updateDemographics);
  const { locale } = useLanguage();
  const statusLabel = useStatusLabel();
  const readError = usePlainError();
  const sw = locale === "sw";
  const t = (en: string, kiswahili: string) => (sw ? kiswahili : en);
  const [form, setForm] = useState<Form | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");

  async function save(event: FormEvent) {
    event.preventDefault();
    if (!form || busy) return;
    setBusy(true);
    setNotice("");
    try {
      await update({
        caseId,
        expectedRevision: form.revision,
        gender: form.gender || undefined,
        ageBand: form.ageBand || undefined,
      });
      setForm(null);
      setNotice(t("Details saved.", "Taarifa zimehifadhiwa."));
    } catch (error) {
      setNotice(
        readError(
          error,
          t("Could not save the details.", "Taarifa hazikuhifadhiwa."),
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  if (!data) return null;
  const missing = t("Not recorded", "Haijarekodiwa");
  const rows = [
    [t("Name", "Jina"), data.name],
    [
      t("Gender", "Jinsia"),
      data.gender && reportedGenders[data.gender][Number(sw)],
    ],
    [
      t("Age group", "Kundi la umri"),
      data.ageBand && reportedAgeBands[data.ageBand][Number(sw)],
    ],
    [
      t("Case location", "Eneo la kesi"),
      [data.district, data.region].filter(Boolean).join(", "),
    ],
    [t("Case status", "Hali ya kesi"), statusLabel(data.status)],
    [
      t("Help recorded", "Msaada uliorekodiwa"),
      data.outcome && statusLabel(data.outcome),
    ],
    [
      t("Resolution", "Matokeo"),
      data.resolution && statusLabel(data.resolution),
    ],
    [
      t("Latest recorded referral", "Rufaa ya karibuni"),
      data.referral &&
        [data.referral.organisation, statusLabel(data.referral.status)]
          .filter(Boolean)
          .join(" · "),
    ],
  ];
  return (
    <section className="space-y-4 rounded-2xl border bg-white p-5">
      <h2 className="text-lg font-semibold">
        {t("Case snapshot", "Muhtasari wa kesi")}
      </h2>
      <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-neutral-600">{label}</dt>
            <dd className="break-words text-sm font-semibold">
              {value || missing}
            </dd>
          </div>
        ))}
      </dl>
      {data.canRecord && !form && (
        <Button
          variant="outline"
          onClick={() => {
            setNotice("");
            setForm({
              gender: data.gender ?? "",
              ageBand: data.ageBand ?? "",
              revision: data.revision,
            });
          }}
        >
          {t("Edit reported demographics", "Hariri jinsia na kundi la umri")}
        </Button>
      )}
      {form && (
        <form className="space-y-3 border-t pt-4" onSubmit={save}>
          <p className="text-sm text-neutral-600">
            {t(
              "Use only information the person chose to share.",
              "Tumia taarifa ambazo mtu amechagua kutoa.",
            )}
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              {t("Gender", "Jinsia")}
              <select
                className="mt-1 block min-h-11 w-full rounded-lg border bg-white p-2"
                disabled={busy}
                value={form.gender}
                onChange={(e) =>
                  setForm({ ...form, gender: e.target.value as Form["gender"] })
                }
              >
                <option value="">{missing}</option>
                {Object.entries(reportedGenders).map(([value, labels]) => (
                  <option key={value} value={value}>
                    {labels[Number(sw)]}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              {t("Age group", "Kundi la umri")}
              <select
                className="mt-1 block min-h-11 w-full rounded-lg border bg-white p-2"
                disabled={busy}
                value={form.ageBand}
                onChange={(e) =>
                  setForm({
                    ...form,
                    ageBand: e.target.value as Form["ageBand"],
                  })
                }
              >
                <option value="">{missing}</option>
                {Object.entries(reportedAgeBands).map(([value, labels]) => (
                  <option key={value} value={value}>
                    {labels[Number(sw)]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="flex gap-2">
            <Button disabled={busy} type="submit">
              {t("Save details", "Hifadhi taarifa")}
            </Button>
            <Button
              disabled={busy}
              type="button"
              variant="ghost"
              onClick={() => {
                setForm(null);
                setNotice("");
              }}
            >
              {t("Cancel", "Ghairi")}
            </Button>
          </div>
        </form>
      )}
      {notice && (
        <p role="status" className="text-sm text-neutral-700">
          {notice}
        </p>
      )}
    </section>
  );
}

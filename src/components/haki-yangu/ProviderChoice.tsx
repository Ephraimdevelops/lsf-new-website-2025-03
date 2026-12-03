import {providerSharingCopy,routingReasonCopy,routingOutcomeCopy} from "../../../shared/helpRoutingCopy";
export {routingSupportOutcome} from "../../../shared/helpRoutingCopy";
import { useId } from "react";
import { Link } from "react-router-dom";
import { MapPin, ShieldCheck } from "lucide-react";
import type { FunctionReturnType } from "convex/server";
import type { api } from "../../../convex/_generated/api";

export type RoutingChoices = FunctionReturnType<
  typeof api.helpRouting.candidates
>;
export type HelpProviderCandidate = RoutingChoices["candidates"][number];
type Props = {
  locale: "sw" | "en";
  choices: RoutingChoices | undefined;
  selected: HelpProviderCandidate | null;
  onSelect: (candidate: HelpProviderCandidate) => void;
  consent: boolean;
  onConsent: (value: boolean) => void;
  disabled?: boolean;
};

export default function ProviderChoice({
  locale,
  choices,
  selected,
  onSelect,
  consent,
  onConsent,
  disabled = false,
}: Props) {
  const group = useId(),
    sw = locale === "sw",
    t = (a: string, b: string) => (sw ? a : b);
  if (!choices)
    return (
      <p role="status" className="rounded-xl bg-[#F1F7F5] p-4 text-sm">
        {t("Tunatafuta wasaidizi wanaofaa…", "Finding suitable helpers…")}
      </p>
    );
  if(choices.outcome!=="matches"){
    const copy=routingOutcomeCopy(choices.outcome,locale);
    return <section className="space-y-3 rounded-xl border border-[#D9E8E3] bg-[#F1F7F5] p-4" aria-labelledby={`${group}-title`}><h3 id={`${group}-title`} className="text-base font-semibold">{copy.title}</h3><p className="text-sm leading-6 text-[#686168]">{copy.body}</p><Link to="/find-help" className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline">{t('Angalia ofisi na huduma','Browse offices and services')}</Link></section>;
  }
  const chosen = choices.candidates.find(
    (c) =>
      c.profileId === selected?.profileId &&
      c.scopeVersion === selected.scopeVersion,
  );
  const sharing=chosen?providerSharingCopy({name:chosen.name,organizationName:chosen.organizationName},locale):null;
  return (
    <section aria-labelledby={`${group}-title`} className="space-y-4">
      <div>
        <h3 id={`${group}-title`} className="text-base font-semibold">
          {t("Nani apokee ombi lako?", "Who should receive your request?")}
        </h3>
        <p className="mt-1 text-sm leading-6 text-[#686168]">
          {t(
            "Chagua msaidizi. Atahitaji kukubali kabla ya kuanza kukusaidia.",
            "Choose a helper. They must accept before assistance starts.",
          )}
        </p>
      </div>
      <fieldset disabled={disabled} className="space-y-3">
        <legend className="sr-only">
          {t("Chagua msaidizi", "Choose a helper")}
        </legend>
        {choices.candidates.map((candidate) => (
          <article
            key={candidate.profileId}
            className={`rounded-xl border p-4 ${chosen?.profileId === candidate.profileId ? "border-[#238C8C] bg-[#F1F7F5]" : "border-[#E6DDE2] bg-white"}`}
          >
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="radio"
                name={group}
                checked={chosen?.profileId === candidate.profileId}
                onChange={() => onSelect(candidate)}
                className="mt-1 h-5 w-5 shrink-0 accent-[#238C8C]"
              />
              <span className="min-w-0">
                <span className="block break-words text-base font-semibold">
                  {candidate.name}
                </span>
                {candidate.organizationName && (
                  <span className="mt-1 block text-sm text-[#686168]">
                    {candidate.organizationName}
                  </span>
                )}
                <span className="mt-2 block text-sm leading-6 text-[#686168]">
                  {candidate.reasons.map(value=>routingReasonCopy(value,locale)).filter(Boolean).join(" · ")}
                </span>
                {(candidate.distanceKind === "straight_line_to_public_office" ||
                  candidate.distanceKind === "approximate_live_area") &&
                  candidate.distanceKm !== null && (
                    <span className="mt-2 flex items-center gap-2 text-xs text-[#686168]">
                      <MapPin size={14} aria-hidden="true" />
                      {candidate.distanceKm} km ·{" "}
                      {candidate.distanceKind === "approximate_live_area"
                        ? t(
                            "umbali wa kadirio kutoka eneo la karibu",
                            "approximate distance from nearby area",
                          )
                        : t(
                            "mstari wa moja kwa moja hadi ofisini",
                            "straight-line distance to office",
                          )}
                    </span>
                  )}
              </span>
            </label>
            {candidate.meetingServiceId && (
              <Link
                to={`/find-help/${encodeURIComponent(candidate.meetingServiceId)}`}
                className="ml-8 mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-primary underline"
              >
                {t("Taarifa za ofisi", "Office details")}
              </Link>
            )}
          </article>
        ))}
      </fieldset>
      {chosen && (
        <label className="flex items-start gap-3 rounded-xl border border-[#D9E8E3] bg-[#EEF5F3] p-4 text-sm leading-6">
          <input
            type="checkbox"
            checked={consent}
            disabled={disabled}
            onChange={(e) => onConsent(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0 accent-[#238C8C]"
          />
          <span>
            {sharing?.before}<strong>{sharing?.recipient}</strong>{sharing?.after}
          </span>
        </label>
      )}
      <p className="flex items-start gap-2 text-xs leading-5 text-[#686168]">
        <ShieldCheck size={16} className="shrink-0" aria-hidden="true" />
        {t(
          "Kupatikana kwenye orodha si uthibitisho wa kukubaliwa kwa ombi.",
          "A suggested match is not an accepted request.",
        )}
      </p>
    </section>
  );
}

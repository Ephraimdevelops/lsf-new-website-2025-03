import {routingContinuityCopy} from "../../../shared/helpRoutingCopy";
import { TeamHandover } from "./TeamHandover";
import { useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Link } from "react-router-dom";
import { api } from "../../../convex/_generated/api";
import type { Id } from "../../../convex/_generated/dataModel";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/providers/LanguageProvider";
import { usePlainError } from "@/i18n/usePlainError";
import { routineRoutingEnabled } from "@/lib/routingFeature";
import ProviderChoice, {
  routingSupportOutcome,
  type HelpProviderCandidate,
} from "./ProviderChoice";
import { displayLabel } from "../../../shared/plainLanguage";

export default function RoutingRequestPanel({
  requestId,
}: {
  requestId: Id<"legal_help_requests">;
}) {
  if (!routineRoutingEnabled) return null;
  return <ConnectedPanel key={requestId} requestId={requestId} />;
}
function ConnectedPanel({
  requestId,
}: {
  requestId: Id<"legal_help_requests">;
}) {
  const { locale } = useLanguage(),
    sw = locale === "sw",
    t = (a: string, b: string) => (sw ? a : b),
    readError = usePlainError();
  const state = useQuery(api.helpRouting.status, { requestId });
  const detail = useQuery(api.legalHelp.getMyRequest, { requestId });
  const active = state?.attempts.find(
    (a) => a.status === "offered" || a.status === "accepted",
  );
  const withdrawn = state?.requestStatus === "withdrawn";
  const closed =
    state?.caseStatus &&
    ["resolved", "closed_unresolved", "closed"].includes(state.caseStatus);
  const choices = useQuery(
    api.helpRouting.candidates,
    state?.enabled &&
      state.creationSource !== "staff" &&
      !active &&
      !withdrawn &&
      !closed &&
      detail?.request.intakeContext
      ? { requestId }
      : "skip",
  );
  const [selected, setSelected] = useState<HelpProviderCandidate | null>(null),
    [consent, setConsent] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [confirm, setConfirm] = useState<"sharing" | "request" | null>(null);
  const send = useMutation(api.helpRouting.confirmAndOffer),
    support = useMutation(api.helpRouting.submitForSupport),
    revoke = useMutation(api.helpRouting.revokeSharing),
    withdraw = useMutation(api.helpRouting.withdraw),
    withdrawLegacy = useMutation(api.legalHelp.withdrawMyRequest);
  const offerArgs = useRef<Parameters<typeof send>[0] | null>(null),
    supportArgs = useRef<Parameters<typeof support>[0] | null>(null),
    lock = useRef(false);
  const chosen = choices?.candidates.find(
    (c) =>
      c.profileId === selected?.profileId &&
      c.scopeVersion === selected.scopeVersion,
  );
  async function act(action: () => Promise<unknown>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
      setConfirm(null);
    } catch (caught) {
      setError(
        readError(
          caught,
          "Could not confirm the action. Check the request status before retrying.",
        ),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function sendAlternative() {
    if (!chosen || !consent || !detail?.request.intakeContext) return;
    const request = detail.request;
    await act(async () => {
      offerArgs.current ??= {
        requestId,
        expectedVersion: request.version,
        contextRevision: request.intakeContext!.revision,
        profileId: chosen.profileId,
        scopeVersion: chosen.scopeVersion,
        clientActionId: `alternative-${crypto.randomUUID()}`,
        disclosureVersion: "provider-sharing-v1",
      };
      await send(offerArgs.current);
      setSelected(null);
      setConsent(false);
    });
  }
  async function askTeam() {
    if (!detail?.request.intakeContext) return;
    const request = detail.request;
    await act(async () => {
      supportArgs.current ??= {
        requestId,
        expectedVersion: request.version,
        contextRevision: request.intakeContext!.revision,
        clientActionId: `support-${crypto.randomUUID()}`,
        askForHuman: true,
      };
      await support(supportArgs.current);
    });
  }
  if (!state || !detail)
    return (
      <p role="status" className="rounded-xl border bg-white p-4 text-sm">
        {t("Tunapakia hatua ya ombi…", "Loading request progress…")}
      </p>
    );
  const openException = state.exceptions.find(
    (e) => e.status === "open" || e.status === "in_progress",
  );
  const continuity = routingContinuityCopy(active?.availability,locale);
  const title = withdrawn
    ? t("Umeondoa ombi", "Request withdrawn")
    : closed
      ? displayLabel(state.caseStatus, locale)
      : state.creationSource === "staff"
        ? displayLabel(state.caseStatus, locale)
        : continuity
          ? continuity.title
          : active?.status === "accepted"
          ? t("Msaidizi amelikubali ombi", "Your helper accepted")
          : active
            ? t("Tunasubiri msaidizi akubali", "Waiting for acceptance")
            : openException
              ? t("Ombi lipo kwa timu ya LSF", "Sent to the LSF team")
              : state.attempts.length
                ? t("Chagua njia inayofuata", "Choose the next step")
                : t("Ombi limepokelewa", "Request received");
  return (
    <section
      className="space-y-4 rounded-2xl border border-[#D9E8E3] bg-white p-5 sm:p-6"
      aria-busy={busy}
    >
      <header>
        <h2 className="text-lg font-semibold">{title}</h2>
        {active && (
          <p className="mt-2 text-sm leading-6">
            {active.providerName}
            {active.organizationName ? ` · ${active.organizationName}` : ""}
          </p>
        )}
        <p className="mt-2 text-sm leading-6 text-[#686168]">
          {withdrawn
            ? t(
                "Hatua mpya za msaada hazitatumwa kwa ombi hili.",
                "No new assistance offers will be sent for this request.",
              )
            : closed
              ? t(
                  "Angalia historia na matokeo ya msaada wako.",
                  "Review the history and outcome of your assistance.",
                )
              : continuity
                ? continuity.body
                : active?.status === "accepted"
                ? t(
                    "Unaweza kuendelea na mazungumzo na hatua za msaada kwenye kesi yako.",
                    "Continue with messages and assistance in your case.",
                  )
                : active
                  ? t(
                      "Ombi limetumwa, lakini msaada bado haujakubaliwa.",
                      "Your request was offered; assistance has not yet been accepted.",
                    )
                  : openException
                    ? t(
                        "Timu itajibu ikipatikana. Huu si uthibitisho wa huduma ya dharura.",
                        "The team will respond when available. This does not confirm emergency assistance.",
                      )
                    : t(
                        "Taarifa zako hazitatumwa kwa mtoa huduma mwingine bila ruhusa mpya.",
                        "A different provider needs your permission before receiving your details.",
                      )}
        </p>
      </header>
      {!withdrawn && !closed && <TeamHandover requestId={requestId} />}
      {state.caseId &&
        (active?.status === "accepted" ||
          closed ||
          state.creationSource === "staff") && (
          <Button asChild>
            <Link to={`/dashboard/user/cases/${state.caseId}`}>
              {continuity?t("Angalia historia ya ombi","View request history"):t("Fungua msaada wako", "Open your assistance")}
            </Link>
          </Button>
        )}
      {state.exceptions.map((e) => (
        <div
          key={e.id}
          className="rounded-xl bg-[#F1F7F5] p-4 text-sm leading-6"
        >
          <p className="font-semibold">
            {e.status === "cancelled"
              ? t("Ombi limeondolewa", "Request withdrawn")
              : e.status === "resolved"
                ? t("Jibu la timu ya LSF", "Reply from the LSF team")
                : e.status === "in_progress"
                  ? t(
                      "Mhudumu anashughulikia ombi lako",
                      "A staff member is handling your request",
                    )
                  : t("Inasubiri mhudumu", "Waiting for a staff member")}
          </p>
          {e.reply && (
            <p className="mt-2 whitespace-pre-wrap break-words">{e.reply}</p>
          )}
        </div>
      ))}
      {!active &&
        !withdrawn &&
        !closed &&
        !openException &&
        state.enabled &&
        state.creationSource !== "staff" && (
          <>
            <ProviderChoice
              locale={locale}
              choices={choices}
              selected={selected}
              onSelect={(c) => {
                setSelected(c);
                setConsent(false);
                offerArgs.current = null;
              }}
              consent={consent}
              onConsent={setConsent}
              disabled={busy}
            />
            {choices?.outcome === "matches" && (
              <Button
                disabled={busy || !chosen || !consent}
                onClick={() => void sendAlternative()}
              >
                {t("Tuma kwa msaidizi huyu", "Send to this helper")}
              </Button>
            )}
            {choices &&
              (choices.outcome === "matches" ||
                routingSupportOutcome(choices.outcome)) && (
                <Button
                  variant="outline"
                  disabled={busy}
                  onClick={() => void askTeam()}
                >
                  {t(
                    "Omba msaada wa timu ya LSF",
                    "Ask the LSF team for support",
                  )}
                </Button>
              )}
          </>
        )}
      {confirm && (
        <div
          role="group"
          aria-label={t("Thibitisha uamuzi", "Confirm decision")}
          className="space-y-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6"
        >
          <p>
            {confirm === "sharing"
              ? t(
                  "Utaondoa ruhusa ya kushiriki na msaidizi huyu. Ombi litabaki wazi ili uchague msaada mwingine.",
                  "Withdraw this helper’s sharing permission? The request stays open so you can choose another option.",
                )
              : t(
                  "Ungependa kuondoa ombi hili la msaada? Halitahesabiwa kama limetatuliwa.",
                  "Withdraw this assistance request? It will not be marked as resolved.",
                )}
          </p>
          <div className="flex flex-wrap gap-3">
            <Button
              disabled={busy}
              onClick={() =>
                void act(async () => {
                  if (confirm === "sharing" && active)
                    await revoke({ consentId: active.consentId });
                  else if (state.attempts.length) await withdraw({ requestId });
                  else await withdrawLegacy({ requestId });
                })
              }
            >
              {t("Ndiyo, ondoa", "Yes, withdraw")}
            </Button>
            <Button
              disabled={busy}
              variant="outline"
              onClick={() => setConfirm(null)}
            >
              {t("Rudi", "Go back")}
            </Button>
          </div>
        </div>
      )}
      {!withdrawn && !closed && !confirm && (
        <div className="flex flex-wrap gap-3 border-t border-[#ECE5E9] pt-3">
          {active && (
            <button
              disabled={busy}
              type="button"
              className="min-h-11 text-sm font-semibold text-primary underline"
              onClick={() => setConfirm("sharing")}
            >
              {continuity?.action??t("Ondoa ruhusa ya kushiriki", "Withdraw sharing permission")}
            </button>
          )}
          <button
            disabled={busy}
            type="button"
            className="min-h-11 text-sm font-semibold text-primary underline"
            onClick={() => setConfirm("request")}
          >
            {t("Ondoa ombi", "Withdraw request")}
          </button>
        </div>
      )}
      {error && (
        <p role="alert" className="text-sm leading-6 text-red-700">
          {error}
        </p>
      )}
    </section>
  );
}

import { TeamHandover } from "./TeamHandover";
import { useLayoutEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { router } from "expo-router";
import { StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { Id } from "../../../convex/_generated/dataModel";
import { api } from "../backend/api";
import { Button } from "../components/Button";
import { useLanguage } from "../i18n";
import { colors, radius, type } from "../theme";
import { displayLabel, plainError } from "../../../shared/plainLanguage";
import { routingSupportOutcome, routingContinuityCopy } from "../../../shared/helpRoutingCopy";
import { ProviderChoice, type HelpProviderCandidate } from "./ProviderChoice";
import { routineRoutingEnabled } from "./routingFeature";

export function RoutingRequestPanel({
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
    t = (sw: string, en: string) => (locale === "sw" ? sw : en);
  const alive = useRef(true),
    lock = useRef(false);
  useLayoutEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const state = useQuery(api.helpRouting.status, { requestId });
  const detail = useQuery(api.legalHelp.getMyRequest, { requestId });
  const active = state?.attempts.find(
    (attempt) => attempt.status === "offered" || attempt.status === "accepted",
  );
  const withdrawn = state?.requestStatus === "withdrawn";
  const closed =
    !!state?.caseStatus &&
    ["resolved", "closed_unresolved", "closed"].includes(state.caseStatus);
  const openException = state?.exceptions.find(
    (item) => item.status === "open" || item.status === "in_progress",
  );
  const canChoose =
    !!state?.enabled &&
    state.creationSource !== "staff" &&
    !active &&
    !withdrawn &&
    !closed &&
    !openException &&
    detail?.request.intakeVersion === 2 &&
    !!detail.request.intakeContext &&
    detail.request.status !== "draft";
  const choices = useQuery(
    api.helpRouting.candidates,
    canChoose ? { requestId } : "skip",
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
    supportArgs = useRef<Parameters<typeof support>[0] | null>(null);
  const chosen = choices?.candidates.find(
    (candidate) =>
      candidate.profileId === selected?.profileId &&
      candidate.scopeVersion === selected.scopeVersion,
  );
  const actionId = (prefix: string) =>
    `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  async function act(action: () => Promise<unknown>) {
    if (!alive.current || lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      await action();
      if (alive.current) setConfirm(null);
    } catch (caught) {
      if (alive.current)
        setError(
          plainError(
            caught,
            locale,
            t(
              "Hatukuweza kuthibitisha hatua hii. Angalia hali ya ombi kabla ya kujaribu tena.",
              "Could not confirm the action. Check request status before retrying.",
            ),
          ),
        );
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  function selectHelper(candidate: HelpProviderCandidate) {
    if (busy) return;
    setSelected(candidate);
    setConsent(false);
    offerArgs.current = null;
    supportArgs.current = null;
  }
  function changeConsent(value: boolean) {
    setConsent(value);
    if (!value) offerArgs.current = null;
  }
  async function sendAlternative() {
    if (!canChoose || !chosen || !consent || !detail?.request.intakeContext)
      return;
    const request = detail.request;
    await act(async () => {
      offerArgs.current ??= {
        requestId,
        expectedVersion: request.version,
        contextRevision: request.intakeContext!.revision,
        profileId: chosen.profileId,
        scopeVersion: chosen.scopeVersion,
        clientActionId: actionId("alternative"),
        disclosureVersion: "provider-sharing-v1",
      };
      await send(offerArgs.current);
      if (alive.current) {
        setSelected(null);
        setConsent(false);
        offerArgs.current = null;
      }
    });
  }
  async function askTeam() {
    if (
      !canChoose ||
      !detail?.request.intakeContext ||
      !(
        choices?.outcome === "matches" ||
        routingSupportOutcome(choices?.outcome)
      )
    )
      return;
    const request = detail.request;
    await act(async () => {
      supportArgs.current ??= {
        requestId,
        expectedVersion: request.version,
        contextRevision: request.intakeContext!.revision,
        clientActionId: actionId("support"),
        askForHuman: true,
      };
      await support(supportArgs.current);
    });
  }
  async function confirmWithdrawal() {
    if (!confirm || !state || withdrawn || closed) return;
    await act(async () => {
      if (confirm === "sharing" && active)
        await revoke({ consentId: active.consentId });
      else if (confirm === "request") {
        if (state.creationSource === "automatic") await withdraw({ requestId });
        else await withdrawLegacy({ requestId });
      }
      if (alive.current) {
        offerArgs.current = null;
        supportArgs.current = null;
        setSelected(null);
        setConsent(false);
      }
    });
  }
  if (!state || !detail)
    return (
      <Text accessibilityLiveRegion="polite" style={styles.body}>
        {t("Tunapakia hatua ya ombi…", "Loading request progress…")}
      </Text>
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
                ? t("Chagua hatua inayofuata", "Choose the next step")
                : t("Ombi limepokelewa", "Request received");
  const body = withdrawn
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
            "Endelea na mazungumzo na hatua za msaada kwenye kesi yako.",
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
                "Taarifa zako hazitatumwa kwa msaidizi mwingine bila ruhusa mpya.",
                "A different helper needs your permission before receiving your details.",
              );
  return (
    <View style={styles.panel} accessibilityState={{ busy }}>
      {!withdrawn && !closed && <TeamHandover requestId={requestId} />}
      <View style={styles.heading}>
        <Ionicons
          name={
            continuity
              ? "alert-circle-outline"
              : active?.status === "accepted"
              ? "checkmark-circle-outline"
              : "time-outline"
          }
          size={26}
          color={colors.teal}
        />
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
      </View>
      {active ? (
        <Text style={styles.name}>
          {[active.providerName, active.organizationName]
            .filter(Boolean)
            .join(" · ")}
        </Text>
      ) : null}
      <Text style={styles.body}>{body}</Text>
      {state.caseId &&
      (active?.status === "accepted" ||
        closed ||
        state.creationSource === "staff") ? (
        <Button
          label={continuity?t("Angalia historia ya ombi","View request history"):t("Fungua msaada wako", "Open your assistance")}
          onPress={() =>
            router.push({
              pathname: "/case/[id]",
              params: { id: state.caseId! },
            })
          }
        />
      ) : null}
      {state.exceptions.map((item) => (
        <View key={item.id} style={styles.notice}>
          <Text style={styles.name}>
            {item.status === "cancelled"
              ? t("Ombi limeondolewa", "Request withdrawn")
              : item.status === "resolved"
                ? t("Jibu la timu ya LSF", "Reply from the LSF team")
                : item.status === "in_progress"
                  ? t(
                      "Mhudumu anashughulikia ombi lako",
                      "A staff member is handling your request",
                    )
                  : t("Inasubiri mhudumu", "Waiting for a staff member")}
          </Text>
          {item.reply ? (
            <Text selectable style={styles.body}>
              {item.reply}
            </Text>
          ) : null}
        </View>
      ))}
      {canChoose ? (
        <View style={styles.section}>
          <ProviderChoice
            locale={locale}
            choices={choices}
            selected={selected}
            onSelect={selectHelper}
            consent={consent}
            onConsent={changeConsent}
            disabled={busy}
          />
          {choices?.outcome === "matches" ? (
            <Button
              disabled={busy || !chosen || !consent}
              label={t("Tuma kwa msaidizi huyu", "Send to this helper")}
              onPress={() => void sendAlternative()}
            />
          ) : null}
          {choices &&
          (choices.outcome === "matches" ||
            routingSupportOutcome(choices.outcome)) ? (
            <Button
              variant="secondary"
              disabled={busy}
              label={t(
                "Omba msaada wa timu ya LSF",
                "Ask the LSF team for support",
              )}
              onPress={() => void askTeam()}
            />
          ) : null}
        </View>
      ) : null}
      {confirm ? (
        <View style={styles.notice}>
          <Text style={styles.body}>
            {confirm === "sharing"
              ? t(
                  "Utaondoa ruhusa ya kushiriki na msaidizi huyu. Ombi litabaki wazi ili uchague msaada mwingine.",
                  "Withdraw this helper’s sharing permission? Your request stays open so you can choose another option.",
                )
              : t(
                  "Ungependa kuondoa ombi hili? Halitahesabiwa kama limetatuliwa. Historia itabaki.",
                  "Withdraw this request? It will not be marked as resolved. Its history remains.",
                )}
          </Text>
          <Button
            disabled={busy}
            label={t("Ndiyo, ondoa", "Yes, withdraw")}
            onPress={() => void confirmWithdrawal()}
          />
          <Button
            variant="quiet"
            disabled={busy}
            label={t("Rudi", "Go back")}
            onPress={() => setConfirm(null)}
          />
        </View>
      ) : null}
      {!withdrawn && !closed && !confirm ? (
        <View style={styles.section}>
          {active ? (
            <Button
              variant="quiet"
              disabled={busy}
              label={continuity?.action??t(
                "Ondoa ruhusa ya kushiriki",
                "Withdraw sharing permission",
              )}
              onPress={() => setConfirm("sharing")}
            />
          ) : null}
          {state.creationSource !== "staff" ||
          ["submitted", "under_review", "waiting_for_information"].includes(
            state.requestStatus,
          ) ? (
            <Button
              variant="quiet"
              disabled={busy}
              label={t("Ondoa ombi", "Withdraw request")}
              onPress={() => setConfirm("request")}
            />
          ) : null}
        </View>
      ) : null}
      {error ? (
        <Text accessibilityRole="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  panel: {
    gap: 16,
    padding: 18,
    borderWidth: 1,
    borderColor: "#D9E8E3",
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
  },
  heading: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  title: {
    flex: 1,
    fontFamily: type.semibold,
    fontSize: 19,
    lineHeight: 27,
    color: colors.ink,
  },
  name: {
    fontFamily: type.semibold,
    fontSize: 15,
    lineHeight: 23,
    color: colors.ink,
  },
  body: {
    fontFamily: type.regular,
    fontSize: 14,
    lineHeight: 23,
    color: colors.inkMuted,
  },
  notice: {
    gap: 10,
    padding: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.tealSoft,
  },
  section: { gap: 12 },
  error: {
    fontFamily: type.regular,
    fontSize: 14,
    lineHeight: 22,
    color: colors.burgundy,
  },
});

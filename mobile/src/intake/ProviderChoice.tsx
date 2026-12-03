import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { FunctionReturnType } from "convex/server";
import type { api } from "../backend/api";
import {
  providerSharingCopy,
  routingOutcomeCopy,
  routingReasonCopy,
} from "../../../shared/helpRoutingCopy";
import { BrandLoading } from "../components/BrandLoading";
import { Button } from "../components/Button";
import { colors, radius, type } from "../theme";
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
export function ProviderChoice({
  locale,
  choices,
  selected,
  onSelect,
  consent,
  onConsent,
  disabled = false,
}: Props) {
  const sw = locale === "sw",
    t = (a: string, b: string) => (sw ? a : b);
  if (!choices) return <View accessibilityLiveRegion="polite"><BrandLoading compact text={t("Tunatafuta wasaidizi wanaofaa…", "Finding suitable helpers…")}/></View>;
  if (choices.outcome !== "matches") {
    const copy = routingOutcomeCopy(choices.outcome, locale);
    return (
      <View style={styles.notice}>
        <Text accessibilityRole="header" style={styles.title}>
          {copy.title}
        </Text>
        <Text style={styles.body}>{copy.body}</Text>
        <Button
          variant="quiet"
          label={t("Angalia ofisi na huduma", "Browse offices and services")}
          onPress={() => router.push("/find-services")}
        />
      </View>
    );
  }
  const chosen = choices.candidates.find(
    (c) =>
      c.profileId === selected?.profileId &&
      c.scopeVersion === selected.scopeVersion,
  );
  const sharing = chosen ? providerSharingCopy(chosen, locale) : null;
  return (
    <View style={styles.section}>
      <View>
        <Text accessibilityRole="header" style={styles.title}>
          {t("Nani apokee ombi lako?", "Who should receive your request?")}
        </Text>
        <Text style={styles.body}>
          {t(
            "Chagua msaidizi. Atahitaji kukubali kabla ya kuanza kukusaidia.",
            "Choose a helper. They must accept before assistance starts.",
          )}
        </Text>
      </View>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t("Chagua msaidizi", "Choose a helper")}
        style={styles.section}
      >
        {choices.candidates.map((candidate) => {
          const checked = chosen?.profileId === candidate.profileId;
          const reasons = candidate.reasons
            .map((r) => routingReasonCopy(r, locale))
            .filter(Boolean)
            .join(" · ");
          return (
            <View
              key={candidate.profileId}
              style={[styles.card, checked && styles.chosen]}
            >
              <Pressable
                disabled={disabled}
                accessibilityRole="radio"
                accessibilityState={{ checked, disabled }}
                aria-checked={checked}
                accessibilityLabel={[
                  candidate.name,
                  candidate.organizationName,
                  reasons,
                ]
                  .filter(Boolean)
                  .join(". ")}
                onPress={() => onSelect(candidate)}
                style={styles.row}
              >
                <Ionicons
                  name={checked ? "radio-button-on" : "radio-button-off"}
                  size={23}
                  color={checked ? colors.teal : colors.inkMuted}
                />
                <View style={styles.flex}>
                  <Text style={styles.name}>{candidate.name}</Text>
                  {candidate.organizationName ? (
                    <Text style={styles.body}>
                      {candidate.organizationName}
                    </Text>
                  ) : null}
                  <Text style={styles.reason}>{reasons}</Text>
                  {(candidate.distanceKind ===
                    "straight_line_to_public_office" ||
                    candidate.distanceKind === "approximate_live_area") &&
                  candidate.distanceKm !== null ? (
                    <Text style={styles.meta}>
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
                    </Text>
                  ) : null}
                </View>
              </Pressable>
              {candidate.meetingServiceId ? (
                <Button
                  disabled={disabled}
                  variant="quiet"
                  label={t("Taarifa za ofisi", "Office details")}
                  onPress={() =>
                    router.push({
                      pathname: "/service/[id]",
                      params: { id: candidate.meetingServiceId! },
                    })
                  }
                />
              ) : null}
            </View>
          );
        })}
      </View>
      {sharing ? (
        <Pressable
          disabled={disabled}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: consent, disabled }}
          aria-checked={consent}
          accessibilityLabel={sharing.text}
          onPress={() => onConsent(!consent)}
          style={[styles.notice, styles.row]}
        >
          <Ionicons
            name={consent ? "checkbox" : "square-outline"}
            size={24}
            color={colors.teal}
          />
          <Text style={[styles.body, styles.flex]}>
            {sharing.before}
            <Text style={styles.strong}>{sharing.recipient}</Text>
            {sharing.after}
          </Text>
        </Pressable>
      ) : null}
      <Text style={styles.meta}>
        {t(
          "Kupatikana kwenye orodha si uthibitisho wa kukubaliwa kwa ombi.",
          "A suggested match is not an accepted request.",
        )}
      </Text>
    </View>
  );
}
const styles = StyleSheet.create({
  section: { gap: 14 },
  notice: {
    gap: 8,
    padding: 16,
    backgroundColor: colors.tealSoft,
    borderRadius: radius.lg,
  },
  row: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  card: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line,
    paddingVertical: 16,
    gap: 4,
  },
  chosen: { borderBottomColor: colors.teal },
  title: {
    fontFamily: type.semibold,
    fontSize: 17,
    lineHeight: 24,
    color: colors.ink,
  },
  name: {
    fontFamily: type.semibold,
    fontSize: 16,
    lineHeight: 23,
    color: colors.ink,
  },
  body: {
    fontFamily: type.regular,
    fontSize: 14,
    lineHeight: 23,
    color: colors.inkMuted,
  },
  reason: {
    fontFamily: type.regular,
    fontSize: 13,
    lineHeight: 22,
    color: colors.inkMuted,
    marginTop: 7,
  },
  meta: {
    fontFamily: type.regular,
    fontSize: 12,
    lineHeight: 19,
    color: colors.inkMuted,
  },
  strong: { fontFamily: type.semibold, color: colors.ink },
  flex: { flex: 1 },
});

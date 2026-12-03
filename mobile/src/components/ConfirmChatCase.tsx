import { useRef, useState } from "react";
import { useMutation } from "convex/react";
import { router } from "expo-router";
import { StyleSheet, Text, TextInput, View } from "react-native";
import type { Id } from "../../../convex/_generated/dataModel";
import { plainError } from "../../../shared/plainLanguage";
import { api } from "../backend/api";
import { useLanguage } from "../i18n";
import { IntakeSelect } from "../intake/IntakeSelect";
import { districtOptions, regionOptions } from "../regionOptions";
import { colors, type } from "../theme";
import { Button } from "./Button";

type Issue =
  "" | "employment" | "land" | "family" | "safety" | "consumer" | "other";
type Urgency = "standard" | "urgent" | "immediate_safety";

export function ConfirmChatCase({
  id,
  messageId,
  providerName,
  organizationName,
  initialSummary,
  onCancel,
}: {
  id: Id<"paralegal_chats">;
  messageId: Id<"paralegal_chat_messages">;
  providerName: string;
  organizationName?: string;
  initialSummary: string;
  onCancel: () => void;
}) {
  const { locale } = useLanguage();
  const sw = locale === "sw";
  const t = (en: string, kiswahili: string) => (sw ? kiswahili : en);
  const confirm = useMutation(api.paralegalChats.confirmCase);
  const [description, setDescription] = useState(initialSummary);
  const [region, setRegion] = useState("");
  const [district, setDistrict] = useState("");
  const [issue, setIssue] = useState<Issue>("");
  const [urgency, setUrgency] = useState<Urgency>("standard");
  const [language, setLanguage] = useState<"sw" | "en" | "both">(locale);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const lock = useRef(false);

  async function openCase() {
    if (lock.current || description.trim().length < 10 || !region || !district)
      return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await confirm({
        id,
        messageId,
        description,
        region,
        district,
        issueCategory: issue || undefined,
        urgency,
        preferredLanguage: language,
        locale,
        disclosureVersion: "provider-sharing-v1",
      });
      router.replace({
        pathname: "/case/[id]",
        params: { id: result.caseId, section: "messages" },
      });
    } catch (error) {
      setError(
        plainError(
          error,
          locale,
          t(
            "Could not open the case. You can still ask LSF for help.",
            "Kesi haikufunguliwa. Bado unaweza kuomba msaada kwa LSF.",
          ),
        ),
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <View style={styles.card}>
      <Text accessibilityRole="header" style={styles.title}>
        {t("Open a case", "Fungua kesi")}
      </Text>
      <Text style={styles.body}>
        {t(
          "Check what you want to share with",
          "Kagua taarifa unazotaka kushiriki na",
        )}{" "}
        {providerName}
        {organizationName ? ` · ${organizationName}` : ""}.
      </Text>
      <Text style={styles.body}>
        {t(
          "The case starts with the details below. Your earlier chat stays here.",
          "Kesi inaanza na taarifa zilizo hapa chini. Ujumbe wa awali unabaki hapa.",
        )}
      </Text>
      <TextInput
        accessibilityLabel={t("Case summary", "Muhtasari wa kesi")}
        value={description}
        onChangeText={setDescription}
        editable={!busy}
        multiline
        maxLength={3000}
        placeholder={t(
          "Briefly describe what you want help with",
          "Eleza kwa kifupi unachohitaji msaada nacho",
        )}
        placeholderTextColor={colors.inkMuted}
        style={styles.input}
      />
      <IntakeSelect
        compact
        sw={sw}
        label={t("Region where it happened", "Mkoa ambako tatizo lilitokea")}
        value={region}
        options={regionOptions}
        disabled={busy}
        onChange={(value) => {
          setRegion(value);
          setDistrict("");
        }}
      />
      <IntakeSelect
        compact
        sw={sw}
        label={t("District", "Wilaya")}
        value={district}
        disabled={busy || !region}
        options={districtOptions(region)}
        onChange={setDistrict}
      />
      <IntakeSelect
        compact
        sw={sw}
        label={t("Issue", "Aina ya tatizo")}
        value={issue}
        disabled={busy}
        onChange={(value) => setIssue(value as Issue)}
        options={[
          { value: "", label: t("I'm not sure", "Sina uhakika") },
          { value: "employment", label: t("Work and pay", "Kazi na malipo") },
          { value: "land", label: t("Land or housing", "Ardhi au nyumba") },
          { value: "family", label: t("Family", "Familia") },
          {
            value: "safety",
            label: t("Violence or safety", "Ukatili au usalama"),
          },
          {
            value: "consumer",
            label: t("Consumer or debt", "Mlaji au madeni"),
          },
          { value: "other", label: t("Other", "Jingine") },
        ]}
      />
      <IntakeSelect
        compact
        sw={sw}
        label={t("Urgency", "Uharaka")}
        value={urgency}
        disabled={busy}
        onChange={(value) => setUrgency(value as Urgency)}
        options={[
          { value: "standard", label: t("Standard", "Kawaida") },
          { value: "urgent", label: t("Urgent", "Haraka") },
          { value: "immediate_safety", label: t("Safety now", "Hatari sasa") },
        ]}
      />
      <IntakeSelect
        compact
        sw={sw}
        label={t("Language for the case", "Lugha ya kesi")}
        value={language}
        disabled={busy}
        onChange={(value) => setLanguage(value as typeof language)}
        options={[
          { value: "sw", label: "Kiswahili" },
          { value: "en", label: "English" },
          { value: "both", label: "Kiswahili + English" },
        ]}
      />
      <Text style={styles.body}>
        {t(
          "By opening the case, you allow LSF and this named helper to use these details to help you. Replies stay in the app.",
          "Ukifungua kesi, unaruhusu LSF na msaidizi huyu kutumia taarifa hizi kukusaidia. Majibu yatabaki ndani ya programu.",
        )}
      </Text>
      {error ? (
        <Text accessibilityRole="alert" style={styles.body}>
          {error}
        </Text>
      ) : null}
      <Button
        label={t("Agree & open case", "Kubali na ufungue kesi")}
        disabled={
          busy ||
          description.trim().length < 10 ||
          !region ||
          !district ||
          urgency === "immediate_safety" ||
          issue === "safety"
        }
        loading={busy}
        onPress={() => void openCase()}
      />
      {error || urgency === "immediate_safety" || issue === "safety" ? (
        <Button
          variant="secondary"
          label={
            urgency === "immediate_safety"
              ? t("View safety support", "Angalia msaada wa usalama")
              : t("Ask LSF for help", "Omba msaada wa LSF")
          }
          onPress={() =>
            router.push(urgency === "immediate_safety" ? "/safety" : "/intake")
          }
        />
      ) : null}
      <Button
        variant="quiet"
        label={t("Back to messages", "Rudi kwenye ujumbe")}
        disabled={busy}
        onPress={onCancel}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.line,
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    gap: 10,
  },
  title: { fontFamily: type.semibold, color: colors.ink, fontSize: 18 },
  body: {
    fontFamily: type.regular,
    color: colors.inkMuted,
    lineHeight: 20,
    fontSize: 13,
  },
  input: {
    minHeight: 90,
    textAlignVertical: "top",
    padding: 12,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    color: colors.ink,
    fontFamily: type.regular,
  },
});

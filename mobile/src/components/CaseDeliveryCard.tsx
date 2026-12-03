import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { api } from "../backend/api";
import type { Id } from "../../../convex/_generated/dataModel";
import {
  deliveryMilestones,
  reportedAgeBands,
  reportedGenders,
  type DeliveryMilestone,
} from "../../../shared/caseReportingLabels";
import { Button } from "./Button";
import { colors, radius, type } from "../theme";

type Gender = keyof typeof reportedGenders;
type AgeBand = keyof typeof reportedAgeBands;

const order: DeliveryMilestone[] = [
  "contact_attempted",
  "person_reached",
  "help_delivered",
  "unreachable",
];

export function CaseDeliveryCard({ caseId, sw }: { caseId: Id<"cases">; sw: boolean }) {
  const data = useQuery(api.caseReporting.workerDeliveryState, { caseId });
  const record = useMutation(api.caseReporting.recordDeliveryStep);
  const t = (en: string, kiswahili: string) => (sw ? kiswahili : en);

  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [openDemo, setOpenDemo] = useState(false);
  const [gender, setGender] = useState<Gender | undefined>(undefined);
  const [ageBand, setAgeBand] = useState<AgeBand | undefined>(undefined);

  if (!data || !data.canRecord) return null;

  const recorded = new Set(data.milestones.map((m) => m.milestone));

  async function tapMilestone(milestone: DeliveryMilestone) {
    if (busy) return;
    setBusy(milestone);
    setNotice("");
    try {
      await record({ caseId, milestone });
      setNotice(t("Progress saved.", "Hatua imehifadhiwa."));
    } catch {
      setNotice(t("Could not save progress.", "Hatua haikuhifadhiwa."));
    } finally {
      setBusy(null);
    }
  }

  async function saveDemo() {
    if (busy || !data) return;
    setBusy("demo");
    setNotice("");
    try {
      await record({
        caseId,
        expectedRevision: data.revision,
        gender,
        ageBand,
      });
      setOpenDemo(false);
      setNotice(t("Demographics saved.", "Taarifa zimehifadhiwa."));
    } catch {
      setNotice(t("Could not save demographics.", "Taarifa hazikuhifadhiwa."));
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={styles.card}>
      <Text style={styles.title}>{t("Service delivery", "Utoaji wa huduma")}</Text>
      <Text style={styles.sub}>
        {t("Tap each step completed with this person.", "Gusa kila hatua iliyokamilika na mhusika.")}
      </Text>
      <View style={styles.grid}>
        {order.map((key) => {
          const done = recorded.has(key);
          return (
            <Pressable
              key={key}
              disabled={busy !== null}
              accessibilityRole="button"
              onPress={() => void tapMilestone(key)}
              style={[styles.chip, done && (key === "unreachable" ? styles.chipWarn : styles.chipDone)]}
            >
              <Ionicons
                name={done ? "checkmark-circle" : "ellipse-outline"}
                size={18}
                color={done ? (key === "unreachable" ? colors.burgundy : colors.teal) : colors.inkMuted}
              />
              <Text style={[styles.chipText, done && styles.chipTextDone]}>
                {deliveryMilestones[key][Number(sw)]}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => {
          if (!openDemo) {
            setGender(data.gender);
            setAgeBand(data.ageBand);
          }
          setOpenDemo((v) => !v);
        }}
        style={styles.demoToggle}
      >
        <Text style={styles.demoToggleText}>
          {t("Optional age & gender", "Umri na jinsia (si lazima)")}
          {data.gender || data.ageBand ? " · ✓" : ""}
        </Text>
        <Ionicons name={openDemo ? "chevron-up" : "chevron-down"} size={16} color={colors.teal} />
      </Pressable>

      {openDemo && (
        <View style={styles.demoBox}>
          <Text style={styles.label}>{t("Gender", "Jinsia")}</Text>
          <View style={styles.pills}>
            {(Object.entries(reportedGenders) as [Gender, readonly [string, string]][]).map(([k, labels]) => (
              <Pressable
                key={k}
                onPress={() => setGender(gender === k ? undefined : k)}
                style={[styles.pill, gender === k && styles.pillActive]}
              >
                <Text style={[styles.pillText, gender === k && styles.pillTextActive]}>
                  {labels[Number(sw)]}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={styles.label}>{t("Age group", "Kundi la umri")}</Text>
          <View style={styles.pills}>
            {(Object.entries(reportedAgeBands) as [AgeBand, readonly [string, string]][]).map(([k, labels]) => (
              <Pressable
                key={k}
                onPress={() => setAgeBand(ageBand === k ? undefined : k)}
                style={[styles.pill, ageBand === k && styles.pillActive]}
              >
                <Text style={[styles.pillText, ageBand === k && styles.pillTextActive]}>
                  {labels[Number(sw)]}
                </Text>
              </Pressable>
            ))}
          </View>
          <Button
            variant="secondary"
            disabled={busy !== null}
            loading={busy === "demo"}
            label={t("Save age & gender", "Hifadhi umri na jinsia")}
            onPress={() => void saveDemo()}
          />
        </View>
      )}

      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, padding: 14, backgroundColor: colors.surface, gap: 10 },
  title: { fontFamily: type.bold, fontSize: 15, color: colors.ink },
  sub: { fontFamily: type.regular, fontSize: 13, color: colors.inkMuted },
  grid: { gap: 8 },
  chip: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  chipDone: { borderColor: colors.teal, backgroundColor: colors.tealSoft },
  chipWarn: { borderColor: colors.burgundy, backgroundColor: colors.softPink },
  chipText: { fontFamily: type.medium, fontSize: 14, color: colors.ink },
  chipTextDone: { color: colors.ink },
  demoToggle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.line },
  demoToggleText: { fontFamily: type.medium, fontSize: 13, color: colors.teal },
  demoBox: { gap: 8, paddingTop: 4 },
  label: { fontFamily: type.medium, fontSize: 13, color: colors.inkMuted },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  pill: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  pillActive: { borderColor: colors.burgundy, backgroundColor: colors.burgundySoft },
  pillText: { fontFamily: type.regular, fontSize: 12, color: colors.ink },
  pillTextActive: { fontFamily: type.medium, color: colors.burgundy },
  notice: { fontFamily: type.medium, fontSize: 13, color: colors.teal },
});

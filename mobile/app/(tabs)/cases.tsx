import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "convex/react";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "../../src/auth";
import { api } from "../../src/backend/api";
import { BrandLoading } from "../../src/components/BrandLoading";
import { Button } from "../../src/components/Button";
import { CivicPageHeader } from "../../src/components/CivicPageHeader";
import { Screen } from "../../src/components/Screen";
import { SupportTabs } from "../../src/components/SupportTabs";
import { useLanguage } from "../../src/i18n";
import { useAccountSync } from "../../src/useStoreUserEffect";
import { useSensitiveScreenProtection } from "../../src/useSensitiveScreenProtection";
import { colors, type, typography } from "../../src/theme";
import { supportTitle, requestStatusCopy, caseStatusCopy, completedSupportCases, completedSupportRequests, visibleSupportRequests } from "../../../shared/beneficiarySupport";

export default function CasesScreen() {
  const { userId } = useAuth();
  return <MySupport key={userId ?? "guest"} />;
}

function MySupport() {
  useSensitiveScreenProtection("beneficiary-support");
  const { isSignedIn } = useAuth();
  const { ready } = useAccountSync();
  const { locale } = useLanguage();
  const t = (en: string, kiswahili: string) => locale === "sw" ? kiswahili : en;
  const { view } = useLocalSearchParams<{ view?: string }>();
  const [selection, setSelection] = useState<"requests" | "cases">();
  const [draftsOpen, setDraftsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  useEffect(() => {
    if (view === "cases" || view === "requests") setSelection(view);
  }, [view]);
  const signedIn = Boolean(isSignedIn && ready);
  const access = useQuery(api.users.currentAccess, signedIn ? {} : "skip");
  const allCases = useQuery(api.caseManagement.myCases, signedIn ? {} : "skip");
  const conversations = useQuery(api.caseManagement.myConversations, signedIn ? {} : "skip");
  const requests = useQuery(api.legalHelp.myRequests, signedIn ? {} : "skip");
  const cases = (allCases ?? []).filter(item => item.beneficiaryId === access?.user._id);
  const people = new Map(conversations?.map(item => [item.caseId, item.contactName]));
  const visibleRequests = visibleSupportRequests(requests ?? [], cases);
  const drafts = visibleRequests.filter(item => item.status === "draft");
  const openRequests = visibleRequests.filter(item => item.status !== "draft" && !completedSupportRequests.has(item.status))
    .sort((a, b) => Number(b.status === "waiting_for_information") - Number(a.status === "waiting_for_information") || b.updatedAt - a.updatedAt);
  const earlierRequests = visibleRequests.filter(item => completedSupportRequests.has(item.status));
  const openCases = cases.filter(item => !completedSupportCases.has(item.status))
    .sort((a, b) => Number(b.status === "waiting_for_information") - Number(a.status === "waiting_for_information") || b.updatedAt - a.updatedAt);
  const earlierCases = cases.filter(item => completedSupportCases.has(item.status));
  const group = selection ?? (
    openRequests.some(item => item.status === "waiting_for_information") ? "requests" : openCases.length ? "cases" : "requests"
  );
  const current = group === "cases" ? openCases : openRequests;
  const earlier = group === "cases" ? earlierCases : earlierRequests;
  const loading = isSignedIn && (!signedIn || access === undefined || allCases === undefined || requests === undefined);

  function requestRows(items: NonNullable<typeof requests>) {
    return items.map(item => {
      const isDraft = item.status === "draft";
      const needsReply = item.status === "waiting_for_information";
      return <View key={item._id} style={styles.row}>
        <Pressable accessibilityRole="button" style={styles.main} onPress={() => router.push({
          pathname: "/request/[id]", params: { id: item._id, section: needsReply ? "messages" : "overview" },
        })}>
          <Text numberOfLines={1} style={styles.title}>{supportTitle(item, locale)}</Text>
          <Text style={[styles.meta, needsReply && styles.attention]}>
            {isDraft ? t("Draft · Continue request", "Rasimu · Endelea na ombi") : requestStatusCopy(item.status, locale)}
          </Text>
        </Pressable>
        {!isDraft && <Pressable accessibilityRole="button" accessibilityLabel={t("Message LSF", "Tuma ujumbe kwa LSF")} style={styles.icon}
          onPress={() => router.push({ pathname: "/request/[id]", params: { id: item._id, section: "messages" } })}>
          <Ionicons name="chatbubble-outline" size={21} color={colors.teal} />
        </Pressable>}
      </View>;
    });
  }

  function caseRows(items: typeof cases) {
    return items.map(item => <View key={item._id} style={styles.row}>
      <Pressable accessibilityRole="button" style={styles.main} onPress={() => router.push({ pathname: "/case/[id]", params: { id: item._id } })}>
        <Text numberOfLines={1} style={styles.title}>{supportTitle(item, locale)}</Text>
        <Text numberOfLines={2} style={[styles.meta, item.status === "waiting_for_information" && styles.attention]}>
          {[people.get(item._id), caseStatusCopy(item.status, locale)].filter(Boolean).join(" · ")}
        </Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={t("Open case chat", "Fungua mazungumzo ya kesi")} style={styles.icon}
        onPress={() => router.push({ pathname: "/case/[id]", params: { id: item._id, section: "messages" } })}>
        <Ionicons name="chatbubble-outline" size={21} color={colors.teal} />
      </Pressable>
    </View>);
  }

  return <Screen>
    <CivicPageHeader compact title={t("My help", "Msaada wangu")} actionIcon="add"
      actionLabel={t("New help request", "Omba msaada mpya")} onAction={() => router.push("/intake")} />
    {!isSignedIn ? <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{t("Track your help here", "Fuatilia msaada wako hapa")}</Text>
      <Button label={t("Sign in", "Ingia")} onPress={() => router.push("/sign-in")} />
    </View> : <>
      <SupportTabs items={[
        { value: "cases", label: t("Cases", "Kesi"), count: loading ? undefined : openCases.length },
        { value: "requests", label: t("Requests", "Maombi"), count: loading ? undefined : openRequests.length },
      ]} value={group} onChange={value => { setSelection(value); setHistoryOpen(false); }} />
      {loading ? <BrandLoading compact task="cases" /> : <>
        {current.length > 0 ? (group === "cases" ? caseRows(openCases) : requestRows(openRequests)) : <View style={styles.empty}>
          <Text style={styles.emptyTitle}>{group === "cases" ? t("No open cases", "Hakuna kesi zilizo wazi") : t("No active requests", "Hakuna maombi yanayoendelea")}</Text>
          {!openCases.length && !openRequests.length && <Button variant="secondary" label={t("Ask for help", "Omba msaada")} onPress={() => router.push("/intake")} />}
        </View>}
        {group === "requests" && drafts.length > 0 && <>
          <Disclosure label={t("Drafts", "Rasimu")} count={drafts.length} open={draftsOpen} onPress={() => setDraftsOpen(value => !value)} />
          {draftsOpen && requestRows(drafts)}
        </>}
        {earlier.length > 0 && <>
          <Disclosure label={group === "cases" ? t("Previous cases", "Kesi za awali") : t("Previous requests", "Maombi ya awali")}
            count={earlier.length} open={historyOpen} onPress={() => setHistoryOpen(value => !value)} />
          {historyOpen && (group === "cases" ? caseRows(earlierCases) : requestRows(earlierRequests))}
        </>}
      </>}
    </>}
  </Screen>;
}

function Disclosure({ label, count, open, onPress }: { label: string; count: number; open: boolean; onPress: () => void }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} style={styles.disclosure} onPress={onPress}>
    <Text style={styles.disclosureTitle}>{label} · {count}</Text>
    <Ionicons name={open ? "chevron-up" : "chevron-down"} size={18} color={colors.inkMuted} />
  </Pressable>;
}

const styles = StyleSheet.create({
  row: { minHeight: 72, flexDirection: "row", alignItems: "center", gap: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  main: { flex: 1, minWidth: 0, minHeight: 56, justifyContent: "center", gap: 4, paddingVertical: 10 },
  title: { ...typography.itemTitle, color: colors.ink },
  meta: { ...typography.supporting, color: colors.inkMuted },
  attention: { fontFamily: type.semibold, color: colors.burgundy },
  icon: { width: 46, minHeight: 46, alignItems: "center", justifyContent: "center" },
  empty: { paddingVertical: 24, gap: 12 },
  emptyTitle: { ...typography.sectionTitle, color: colors.ink },
  disclosure: { minHeight: 54, flexDirection: "row", alignItems: "center", gap: 10 },
  disclosureTitle: { flex: 1, fontFamily: type.medium, color: colors.inkMuted },
});

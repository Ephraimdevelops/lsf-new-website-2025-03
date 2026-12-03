import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "convex/react";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useAuth } from "../../src/auth";
import { api } from "../../src/backend/api";
import { BrandLoading } from "../../src/components/BrandLoading";
import { Button } from "../../src/components/Button";
import { CivicPageHeader } from "../../src/components/CivicPageHeader";
import { Screen } from "../../src/components/Screen";
import { SearchFilters } from "../../src/components/SearchFilters";
import { useWorkMode } from "../../src/work/WorkMode";
import { useLanguage } from "../../src/i18n";
import { useAccountSync } from "../../src/useStoreUserEffect";
import { useSensitiveScreenProtection } from "../../src/useSensitiveScreenProtection";
import { colors, type, typography } from "../../src/theme";

type Thread = {
  id: string;
  kind: "case" | "legal_help_request" | "paralegal_chat";
  name: string;
  topic: string;
  reference?: string;
  updatedAt: number;
  preview: string;
  closed: boolean;
  replyNeeded?: boolean;
};

export default function MessagesScreen() {
  const { userId } = useAuth();
  return <Inbox key={userId ?? "guest"} />;
}

function Inbox() {
  useSensitiveScreenProtection("beneficiary-messages");
  const { mode } = useWorkMode();
  const { isSignedIn } = useAuth();
  const { ready } = useAccountSync();
  const { locale } = useLanguage();
  const sw = locale === "sw";
  const t = (en: string, kiswahili: string) => sw ? kiswahili : en;
  const [search, setSearch] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const { scope } = useLocalSearchParams<{ scope?: "personal" | "work" }>();
  const signedIn = Boolean(isSignedIn && ready);
  const access = useQuery(api.users.currentAccess, signedIn ? {} : "skip");
  const roles = access?.roles ?? [];
  const staff = roles.some(role => ["admin", "staff", "supervisor"].includes(role));
  const work = (scope ?? mode) === "work" && (staff || roles.some(role => ["paralegal", "provider_staff"].includes(role)));
  const capability = useQuery(api.ops.getSystemStatus, {});
  const caseThreads = useQuery(api.caseManagement.myConversations, signedIn ? {} : "skip");
  const requestThreads = useQuery(api.requestMessages.myThreads, signedIn && !work && capability?.requestInboxAvailable ? {} : "skip");
  const canUseDirect = capability?.paralegalChatAvailable && (!work || roles.includes("paralegal"));
  const directThreads = useQuery(api.paralegalChats.inbox, signedIn && canUseDirect ? { asProvider: work } : "skip");
  const notifications = useQuery(api.notifications.inbox, signedIn ? { limit: 100 } : "skip");
  const unread = new Set(notifications?.filter(row => !row.readAt && ["message.received", "request.message", "case.chat_opened"].includes(row.type))
    .map(row => `${row.resourceType}:${row.resourceId}`));

  const cases = caseThreads?.filter(item => item.context === (work ? "work" : "personal")) ?? [];
  const linkedRequests = new Set(cases.map(item => item.sourceRequestId));
  const threads: Thread[] = [];
  for (const item of cases) {
    const key = `case:${item.caseId}`;
    const readyForConversation = item.chatState === "open" && Boolean(item.contactName) && !["resolved", "closed_unresolved"].includes(item.status);
    if (!item.lastMessage && !unread.has(key) && !readyForConversation) continue;
    const latest = item.lastMessage;
    const preview = latest
      ? (latest.sentByCurrentUser ? t("You: ", "Wewe: ") : "") + (latest.type === "voice" ? t("Voice note", "Ujumbe wa sauti") : latest.body)
      : t("Your case chat is ready", "Mazungumzo ya kesi yako tayari");
    threads.push({
      id: item.caseId, kind: "case", name: item.contactName ?? (work ? t("Beneficiary", "Mnufaika") : t("LSF support", "Timu ya LSF")),
      topic: t("Case", "Kesi"), reference: item.publicId, updatedAt: item.updatedAt, preview,
      closed: item.chatState === "closed" || item.status === "closed",
    });
  }
  for (const item of requestThreads ?? []) {
    if (linkedRequests.has(item.requestId) || (!item.lastMessage && item.status !== "waiting_for_information")) continue;
    threads.push({
      id: item.requestId, kind: "legal_help_request", name: t("LSF support", "Timu ya LSF"), topic: t("Request", "Ombi"),
      reference: item.publicId, updatedAt: item.updatedAt, closed: !item.canSend, replyNeeded: item.status === "waiting_for_information",
      preview: item.lastMessage ? (item.lastMessage.senderKind === "beneficiary" ? t("You: ", "Wewe: ") : "") + item.lastMessage.body : t("Your reply is needed", "Jibu lako linahitajika"),
    });
  }
  for (const item of directThreads ?? []) {
    if (!item.preview && !item.caseAwaitingConfirmation) continue;
    threads.push({
      id: item.id, kind: "paralegal_chat", name: item.name, topic: t("Direct", "Moja kwa moja"), updatedAt: item.updatedAt, closed: item.closed,
      preview: item.caseAwaitingConfirmation ? t("Waiting for case confirmation", "Inasubiri uthibitisho wa kesi") : item.preview ?? "",
    });
  }
  threads.sort((a, b) => b.updatedAt - a.updatedAt);
  const term = search.trim().toLowerCase();
  const filtered = threads.filter(thread => [thread.name, thread.topic, thread.reference, thread.preview].some(value => value?.toLowerCase().includes(term)));
  const current = filtered.filter(thread => !thread.closed);
  const earlier = filtered.filter(thread => thread.closed);
  const loading = isSignedIn && (!signedIn || access === undefined || caseThreads === undefined || capability === undefined ||
    (canUseDirect && directThreads === undefined) || (!work && capability.requestInboxAvailable && requestThreads === undefined));
  const findHelp = () => router.push(work ? (staff ? "/supervision?view=cases" : "/paralegal-assignments?view=active") : "/find-services");
  const date = (value: number) => new Date(value).toLocaleDateString(sw ? "sw-TZ" : "en-TZ", { day: "numeric", month: "short", timeZone: "Africa/Dar_es_Salaam" });

  function rows(items: Thread[]) {
    return items.map(item => {
      const key = `${item.kind}:${item.id}`;
      const isUnread = capability?.conversationReadAvailable === true && unread.has(key);
      return <Pressable key={key} accessibilityRole="button"
        accessibilityLabel={[item.name, item.topic, item.preview, isUnread ? t("Unread", "Haijasomwa") : null].filter(Boolean).join(", ")}
        style={styles.thread}
        onPress={() => router.push(item.kind === "paralegal_chat"
          ? { pathname: "/paralegal-chat/[id]", params: { id: item.id } }
          : item.kind === "legal_help_request"
            ? { pathname: "/request/[id]", params: { id: item.id, section: "messages" } }
            : { pathname: "/case/[id]", params: { id: item.id, section: "messages" } })}>
        <View style={styles.avatar}>
          {item.kind === "legal_help_request" ? <Ionicons name="chatbubble-outline" size={19} color={colors.teal} />
            : <Text style={styles.initials}>{item.name.split(/\s+/).slice(0, 2).map(word => word[0]?.toUpperCase()).join("")}</Text>}
        </View>
        <View style={styles.copy}>
          <View style={styles.row}><Text numberOfLines={1} style={styles.title}>{item.name}</Text><Text style={styles.meta}>{date(item.updatedAt)}</Text></View>
          <View style={styles.row}><Text numberOfLines={1} style={[styles.preview, isUnread && styles.unread]}>{item.preview}</Text>
            {isUnread && <View style={styles.dot}/>}
          </View>
          <Text style={styles.meta}>{item.topic}{item.replyNeeded ? ` · ${t("Reply needed", "Jibu linahitajika")}` : ""}</Text>
        </View>
      </Pressable>;
    });
  }

  return <Screen>
    <CivicPageHeader compact title={t("Messages", "Ujumbe")} actionIcon={searchOpen ? "close" : "search"}
      actionLabel={searchOpen ? t("Close search", "Funga utafutaji") : t("Search messages", "Tafuta ujumbe")}
      onAction={() => { if (searchOpen) setSearch(""); setSearchOpen(value => !value); }} />
    {searchOpen && <SearchFilters value={search} onChange={setSearch} placeholder={t("Find a conversation", "Tafuta mazungumzo")} sw={sw} />}
    {!isSignedIn ? <View style={styles.empty}>
      <Text style={styles.emptyTitle}>{t("Your conversations", "Mazungumzo yako")}</Text>
      <Button label={t("Sign in", "Ingia")} onPress={() => router.push("/sign-in")} />
    </View> : loading ? <BrandLoading compact task="messages" /> : <>
      {rows(current)}
      {!current.length && !earlier.length && <View style={styles.empty}>
        <Text style={styles.emptyTitle}>{term ? t("No conversations found", "Hakuna mazungumzo yaliyopatikana") : t("No messages yet", "Hakuna ujumbe bado")}</Text>
        {!term && <Button variant="secondary" label={work ? t("Open cases", "Fungua kesi") : t("Find help", "Tafuta msaada")} onPress={findHelp} />}
      </View>}
      {earlier.length > 0 && <>
        <Pressable accessibilityRole="button" accessibilityState={{ expanded: historyOpen || !!term }} style={styles.history} onPress={() => setHistoryOpen(value => !value)}>
          <Ionicons name="archive-outline" size={18} color={colors.inkMuted} />
          <Text style={styles.historyTitle}>{t("Earlier conversations", "Mazungumzo ya awali")}</Text>
          <Ionicons name={historyOpen || term ? "chevron-up" : "chevron-down"} size={18} color={colors.inkMuted} />
        </Pressable>
        {(historyOpen || term) && rows(earlier)}
      </>}
    </>}
  </Screen>;
}

const styles = StyleSheet.create({
  thread: { minHeight: 76, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  avatar: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center", backgroundColor: "#EFF7F5" },
  initials: { fontFamily: type.semibold, fontSize: 14, color: colors.teal },
  copy: { flex: 1, minWidth: 0, gap: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { flex: 1, ...typography.itemTitle, color: colors.ink },
  preview: { flex: 1, fontFamily: type.regular, fontSize: 14, lineHeight: 20, color: colors.inkMuted },
  unread: { fontFamily: type.semibold, color: colors.ink },
  meta: { ...typography.metadata, color: colors.inkMuted },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.burgundy },
  empty: { paddingVertical: 22, gap: 12 },
  emptyTitle: { ...typography.sectionTitle, color: colors.ink },
  history: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: 9 },
  historyTitle: { flex: 1, fontFamily: type.medium, color: colors.inkMuted },
});

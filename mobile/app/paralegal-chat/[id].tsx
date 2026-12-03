import { useConversationRead } from "../../src/components/useConversationRead";
import { ConfirmChatCase } from "../../src/components/ConfirmChatCase";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { router, useLocalSearchParams } from "expo-router";
import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Id } from "../../../convex/_generated/dataModel";
import { useAuth } from "../../src/auth";
import { api } from "../../src/backend/api";
import { BrandLoading } from "../../src/components/BrandLoading";
import { Button } from "../../src/components/Button";
import { CivicPageHeader } from "../../src/components/CivicPageHeader";
import { IntakeSelect } from "../../src/intake/IntakeSelect";
import { useLanguage } from "../../src/i18n";
import { colors, type } from "../../src/theme";
import { useSensitiveScreenProtection } from "../../src/useSensitiveScreenProtection";
import type { ScrollViewInstance } from "react-native";

type Outcome = "help_given" | "signposted" | "follow_up";

export default function ParalegalChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { userId } = useAuth();
  return (
    <Chat key={`${userId ?? "guest"}:${id}`} id={id as Id<"paralegal_chats">} />
  );
}

function Chat({ id }: { id: Id<"paralegal_chats"> }) {
  useSensitiveScreenProtection("paralegal-chat");
  const { isSignedIn } = useAuth();
  const { locale } = useLanguage();
  const sw = locale === "sw",
    t = (a: string, b: string) => (sw ? a : b);
  const access = useQuery(
    api.paralegalChats.get,
    isSignedIn && id ? { id } : "skip",
  );
  const history = usePaginatedQuery(
    api.paralegalChats.messages,
    access ? { id } : "skip",
    { initialNumItems: 25 },
  );
  useConversationRead("paralegal_chat", id, Boolean(access) && history.status !== "LoadingFirstPage", history.results[0]?._id);
  const send = useMutation(api.paralegalChats.send);
  const record = useMutation(api.paralegalChats.recordOutcome);
  const scroll = useRef<ScrollViewInstance>(null);
  const autoScroll = useRef(true);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [more, setMore] = useState(false);
  const [caseLinksOpen, setCaseLinksOpen] = useState(false);
  const [reviewOffer, setReviewOffer] = useState<string>();
  const [recording, setRecording] = useState(false);
  const inFlight = useRef(false);
  const attempt = useRef<{ body: string; id: string; startHelping: boolean }>(
    null,
  );
  const outcomes = [
    { value: "help_given", label: t("Msaada umetolewa", "Help provided") },
    {
      value: "signposted",
      label: t("Huduma nyingine imependekezwa", "Another service suggested"),
    },
    {
      value: "follow_up",
      label: t("Tunahitaji kufuatilia", "Follow-up needed"),
    },
  ];

  async function submit(startHelping = false) {
    const message = body.trim();
    if (!message || !access?.canSend || inFlight.current) return;
    inFlight.current = true;
    setError("");
    setBusy(true);
    if (
      attempt.current?.body !== message ||
      attempt.current.startHelping !== startHelping
    )
      attempt.current = {
        body: message,
        startHelping,
        id: `chat-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      };
    try {
      autoScroll.current = true;
      await send({
        id,
        body: message,
        clientId: attempt.current.id,
        startHelping,
      });
      attempt.current = null;
      setBody("");
    } catch {
      setError(
        startHelping
          ? t(
              "Ofa ya kesi haijathibitishwa. Angalia mazungumzo au tuma ujumbe wa kawaida.",
              "The case offer could not be confirmed. Check the conversation or send a regular reply.",
            )
          : t(
              "Ujumbe haujathibitishwa. Jaribu tena.",
              "Message delivery could not be confirmed. Try again.",
            ),
      );
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function saveOutcome(outcome: Outcome) {
    setRecording(true);
    setError("");
    try {
      await record({ id, outcome });
      setMore(false);
    } catch {
      setError(
        t(
          "Hatua haijahifadhiwa. Jaribu tena.",
          "Could not save the outcome. Try again.",
        ),
      );
    } finally {
      setRecording(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={styles.fill}
      >
        <View style={styles.header}>
          <CivicPageHeader
            back
            compact
            title={access?.name ?? t("Ujumbe", "Messages")}
            actionIcon={access?.provider ? "ellipsis-horizontal" : undefined}
            actionLabel={t("Hatua ya mazungumzo", "Conversation outcome")}
            onAction={
              access?.provider ? () => setMore((value) => !value) : undefined
            }
          />
        </View>
        <Text style={styles.status}>
          {t("Ujumbe wa moja kwa moja", "Direct conversation")}
        </Text>
        {access?.sharedCases?.length && !access.caseOffer?.caseId ? (
          <View style={styles.header}>
            <Button
              variant="secondary"
              label={
                access.sharedCases.length === 1
                  ? t(
                      "Endelea kwenye mazungumzo ya kesi",
                      "Continue in case chat",
                    )
                  : t("Chagua kesi ya kuendelea", "Choose a case to continue")
              }
              onPress={() => {
                const matches = access.sharedCases;
                if (matches.length === 1)
                  router.push({
                    pathname: "/case/[id]",
                    params: { id: matches[0].caseId, section: "messages" },
                  });
                else setCaseLinksOpen((value) => !value);
              }}
            />
            {caseLinksOpen &&
              access.sharedCases.map((item) => (
                <Button
                  key={item.caseId}
                  variant="quiet"
                  label={item.publicId}
                  onPress={() =>
                    router.push({
                      pathname: "/case/[id]",
                      params: { id: item.caseId, section: "messages" },
                    })
                  }
                />
              ))}
          </View>
        ) : null}
        {access?.outcome ? (
          <Text style={styles.status}>
            {outcomes.find((option) => option.value === access.outcome)?.label}
          </Text>
        ) : null}
        {more && access?.provider && access.canSend ? (
          <View style={styles.header}>
            <IntakeSelect
              compact
              label={t("Rekodi hatua", "Record outcome")}
              value={access.outcome ?? ""}
              options={outcomes}
              disabled={recording || history.results.length === 0}
              sw={sw}
              onChange={(value) => void saveOutcome(value as Outcome)}
            />
          </View>
        ) : null}
        <ScrollView
          ref={scroll}
          contentContainerStyle={styles.messages}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => {
            if (autoScroll.current)
              scroll.current?.scrollToEnd({ animated: false });
          }}
          onScroll={(event) => {
            const { contentOffset, layoutMeasurement, contentSize } =
              event.nativeEvent;
            autoScroll.current =
              contentSize.height - layoutMeasurement.height - contentOffset.y <
              90;
          }}
          scrollEventThrottle={32}
        >
          {!isSignedIn ? (
            <Button
              label={t("Ingia", "Sign in")}
              onPress={() => router.push("/sign-in")}
            />
          ) : access === undefined ? (
            <BrandLoading compact task="messages" />
          ) : !access ? (
            <Text style={styles.note}>
              {t(
                "Mazungumzo hayapatikani.",
                "This conversation is unavailable.",
              )}
            </Text>
          ) : (
            <>
              {history.status === "CanLoadMore" ||
              history.status === "LoadingMore" ? (
                <Button
                  variant="quiet"
                  label={t("Ujumbe wa awali", "Earlier messages")}
                  loading={history.status === "LoadingMore"}
                  onPress={() => {
                    autoScroll.current = false;
                    history.loadMore(25);
                  }}
                />
              ) : null}
              {history.status === "LoadingFirstPage" ? (
                <BrandLoading compact task="messages" />
              ) : null}
              {history.status !== "LoadingFirstPage" &&
              !history.results.length ? (
                <Text style={styles.note}>
                  {t(
                    "Muulize msaidizi wako kwa ujumbe. Akijitolea kushughulikia kesi, wewe utaamua kama ifunguliwe.",
                    "Message your paralegal about what you need. If they offer to take on your case, you decide whether to open it.",
                  )}
                </Text>
              ) : null}
              {[...history.results].reverse().map((message) => (
                <View
                  key={message._id}
                  style={[
                    styles.bubble,
                    message.mine ? styles.mine : styles.theirs,
                  ]}
                >
                  <Text selectable style={styles.body}>
                    {message.body}
                  </Text>
                  <Text style={styles.time}>
                    {new Date(message.sentAt).toLocaleString(
                      sw ? "sw-TZ" : "en-TZ",
                      {
                        day: "numeric",
                        month: "short",
                        hour: "numeric",
                        minute: "2-digit",
                        timeZone: "Africa/Dar_es_Salaam",
                      },
                    )}
                  </Text>
                </View>
              ))}
            </>
          )}
          {access?.caseOffer?.caseId ? (
            <View style={styles.header}>
              <Text style={styles.status}>
                {t("Kesi imefunguliwa", "Case opened")}
              </Text>
              <Button
                label={t(
                  "Endelea kwenye mazungumzo ya kesi",
                  "Continue in case chat",
                )}
                onPress={() => {
                  if (access.caseOffer?.caseId)
                    router.push({
                      pathname: "/case/[id]",
                      params: {
                        id: access.caseOffer.caseId,
                        section: "messages",
                      },
                    });
                }}
              />
            </View>
          ) : access?.caseOffer?.state === "waiting" ? (
            reviewOffer === access.caseOffer.messageId && !access.provider ? (
              <ConfirmChatCase
                key={access.caseOffer.messageId}
                id={id}
                messageId={access.caseOffer.messageId}
                providerName={access.caseOffer.providerName}
                organizationName={access.caseOffer.organizationName}
                initialSummary={(
                  history.results.find((message) => message.mine)?.body ?? ""
                ).slice(0, 3000)}
                onCancel={() => setReviewOffer(undefined)}
              />
            ) : (
              <View style={styles.header}>
                <Text style={styles.status}>
                  {access.provider
                    ? t(
                        "Inasubiri mnufaika athibitishe kesi",
                        "Waiting for the beneficiary to confirm",
                      )
                    : t(
                        "Msaidizi amejitolea kushughulikia kesi yako",
                        "Your paralegal offered to take your case",
                      )}
                </Text>
                {!access.provider && (
                  <Button
                    label={t("Kagua na ufungue kesi", "Review and open case")}
                    onPress={() => {
                      setReviewOffer(access.caseOffer?.messageId);
                      autoScroll.current = true;
                    }}
                  />
                )}
              </View>
            )
          ) : access?.caseOffer?.state === "unavailable" ? (
            <Text style={styles.status}>
              {t(
                "Ofa ya kesi haipatikani sasa",
                "The case offer is no longer available",
              )}
            </Text>
          ) : null}
        </ScrollView>
        {error ? (
          <Text accessibilityRole="alert" style={styles.status}>
            {error}
          </Text>
        ) : null}
        {access?.canSend &&
        (!reviewOffer ||
          access.caseOffer?.messageId !== reviewOffer ||
          access.caseOffer?.state !== "waiting") ? (
          <View>
            {access.canOfferCase && (
              <View style={styles.header}>
                <Button
                  variant="secondary"
                  label={t("Jibu na uanze kusaidia", "Reply & start helping")}
                  loading={busy}
                  disabled={busy || !body.trim()}
                  onPress={() => void submit(true)}
                />
              </View>
            )}
            <View style={styles.composer}>
              <TextInput
                accessibilityLabel={t("Ujumbe", "Message")}
                editable={!busy}
                maxLength={3000}
                multiline
                value={body}
                onChangeText={setBody}
                placeholder={t("Andika ujumbe…", "Write a message…")}
                placeholderTextColor={colors.inkMuted}
                style={styles.input}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("Tuma ujumbe", "Send message")}
                disabled={busy || !body.trim()}
                style={[styles.send, (busy || !body.trim()) && styles.disabled]}
                onPress={() => void submit()}
              >
                <Ionicons name="arrow-up" size={21} color="white" />
              </Pressable>
            </View>
          </View>
        ) : access && !access.canSend ? (
          <Text style={styles.status}>
            {t(
              "Unaweza kusoma ujumbe wa awali.",
              "You can read previous messages.",
            )}
          </Text>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  fill: { flex: 1 },
  header: { paddingHorizontal: 20 },
  messages: { paddingHorizontal: 20, paddingVertical: 16, gap: 12 },
  bubble: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    maxWidth: "88%",
    gap: 5,
  },
  mine: { alignSelf: "flex-end", backgroundColor: "#F3EAF0" },
  theirs: { alignSelf: "flex-start", backgroundColor: "#EDF5F2" },
  body: {
    fontFamily: type.regular,
    fontSize: 15,
    lineHeight: 22,
    color: colors.ink,
  },
  time: { fontFamily: type.regular, fontSize: 11, color: colors.inkMuted },
  note: {
    fontFamily: type.regular,
    fontSize: 14,
    lineHeight: 22,
    color: colors.inkMuted,
    paddingVertical: 14,
  },
  status: {
    fontFamily: type.medium,
    fontSize: 13,
    lineHeight: 20,
    color: colors.burgundy,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  composer: {
    margin: 12,
    padding: 6,
    borderRadius: 24,
    backgroundColor: "#F4F2F3",
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 6,
  },
  input: {
    flex: 1,
    minHeight: 44,
    maxHeight: 126,
    padding: 10,
    fontFamily: type.regular,
    fontSize: 15,
    color: colors.ink,
  },
  send: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.burgundy,
  },
  disabled: { opacity: 0.45 },
});

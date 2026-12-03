import { BrandLoading } from '../src/components/BrandLoading';
import { useAuth } from "../src/auth";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useQuery } from "convex/react";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { api } from "../src/backend/api";
import { Button } from "../src/components/Button";
import { CivicIllustration } from "../src/components/CivicIllustration";
import { CivicPageHeader } from "../src/components/CivicPageHeader";
import { Screen } from "../src/components/Screen";
import { useLanguage } from "../src/i18n";
import { colors, radius, spacing, type } from "../src/theme";

const categoryLabels: Record<string, { sw: string; en: string }> = {
  evidence: { sw: "Hati au picha za tatizo", en: "Documents or photos" },
  identity: { sw: "Kitambulisho", en: "Identity" },
  contract: { sw: "Mkataba", en: "Contract" },
  letter: { sw: "Barua", en: "Letter" },
  receipt: { sw: "Risiti", en: "Receipt" },
  other: { sw: "Nyingine", en: "Other" },
};

const statusLabels: Record<string, { sw: string; en: string }> = {
  pending_review: { sw: "Inasubiri ukaguzi", en: "Waiting for review" },
  accepted: { sw: "Imekubaliwa", en: "Accepted" },
  rejected: { sw: "Haijakubaliwa", en: "Not accepted" },
};

export default function DocumentsScreen() {
  const { isSignedIn } = useAuth();
  const { locale } = useLanguage();
  const sw = locale === "sw";
  const personalDocuments = useQuery(api.personalDocuments.list, isSignedIn ? {} : "skip");
  const documents = useQuery(api.caseManagement.myDocuments, isSignedIn ? { context: "personal" } : "skip");
  const loading = isSignedIn && (personalDocuments === undefined || documents === undefined);
  const totalCount = (personalDocuments?.length ?? 0) + (documents?.length ?? 0);

  return (
    <Screen>
      <CivicPageHeader
        back
        compact
        title={sw ? "Nyaraka zangu" : "My documents"}
        actionIcon="scan-outline"
        actionLabel={sw ? "Elewa hati mpya" : "Check a document"}
        onAction={() => router.push("/document-checker")}
      />

      <View style={styles.introCard}>
        <View style={styles.introCopy}>
          <Text style={styles.introEyebrow}>HAKI YANGU</Text>
          <Text style={styles.introTitle}>{sw ? "Nyaraka zako, sehemu moja." : "Your documents, in one place."}</Text>
          <Text style={styles.introBody}>
            {sw
              ? "Hati za binafsi zenye muhtasari wa AI na nyaraka za kesi zako."
              : "Private documents with AI summaries and files shared in your cases."}
          </Text>
        </View>
        <CivicIllustration pose="documents" size={88} />
      </View>

      {!isSignedIn ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}><Ionicons name="lock-closed-outline" size={28} color={colors.burgundy} /></View>
          <Text style={styles.emptyTitle}>{sw ? "Ingia kuona nyaraka zako" : "Sign in to view your documents"}</Text>
          <Text style={styles.emptyText}>
            {sw
              ? "Ingia kuona hati ulizohifadhi, muhtasari wa AI, na nyaraka za kesi zako."
              : "Sign in to see your saved documents, AI summaries, and case files."}
          </Text>
          <Button label={sw ? "Ingia" : "Sign in"} onPress={() => router.push("/sign-in")} />
        </View>
      ) : loading ? (
        <View style={styles.loadingWrap}>
          <BrandLoading compact text={sw ? "Inafungua nyaraka zako…" : "Loading your documents..."} />
        </View>
      ) : totalCount > 0 ? (
        <>
          <View style={styles.statsRow}>
            <View style={[styles.statPill, { backgroundColor: colors.tealSoft }]}>
              <Text style={[styles.statNumber, { color: colors.teal }]}>{personalDocuments?.length ?? 0}</Text>
              <Text style={styles.statLabel}>{sw ? "Binafsi" : "Private"}</Text>
            </View>
            <View style={[styles.statPill, { backgroundColor: colors.burgundySoft }]}>
              <Text style={[styles.statNumber, { color: colors.burgundy }]}>{documents?.length ?? 0}</Text>
              <Text style={styles.statLabel}>{sw ? "Za kesi" : "Case files"}</Text>
            </View>
            <Pressable accessibilityRole="button" style={styles.addPill} onPress={() => router.push("/document-checker")}>
              <Ionicons name="add" size={18} color={colors.surface} />
              <Text style={styles.addPillText}>{sw ? "Kagua hati" : "Check doc"}</Text>
            </Pressable>
          </View>

          {personalDocuments?.length ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{sw ? "Hati binafsi na muhtasari wa AI" : "Private documents & AI summaries"}</Text>
              {personalDocuments.map((doc) => (
                <Pressable
                  key={doc._id}
                  accessibilityRole="button"
                  style={styles.card}
                  onPress={() => router.push({ pathname: "/saved-document/[id]", params: { id: doc._id } })}
                >
                  <View style={[styles.iconBadge, { backgroundColor: colors.tealSoft }]}>
                    <Ionicons name="document-text-outline" size={22} color={colors.teal} />
                  </View>
                  <View style={styles.copy}>
                    <View style={styles.row}>
                      <Text style={styles.name} numberOfLines={2}>{doc.name}</Text>
                      {doc.brief ? (
                        <View style={styles.aiBadge}>
                          <Ionicons name="sparkles" size={11} color={colors.teal} />
                          <Text style={styles.aiBadgeText}>{sw ? "AI" : "AI summary"}</Text>
                        </View>
                      ) : null}
                    </View>
                    <Text style={styles.meta}>
                      {(doc.size / 1024 / 1024).toFixed(2)} MB · {new Date(doc.createdAt).toLocaleDateString(sw ? "sw-TZ" : "en-TZ", { timeZone: "Africa/Dar_es_Salaam" })}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
                </Pressable>
              ))}
            </View>
          ) : null}

          {documents?.length ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{sw ? "Nyaraka za kesi" : "Case documents"}</Text>
              {documents.map((document) => (
                <Pressable
                  key={document._id}
                  accessibilityRole="button"
                  style={styles.card}
                  onPress={() => router.push({ pathname: "/document/[id]", params: { id: document._id } })}
                >
                  <View style={[styles.iconBadge, { backgroundColor: colors.burgundySoft }]}>
                    <Ionicons name="folder-open-outline" size={22} color={colors.burgundy} />
                  </View>
                  <View style={styles.copy}>
                    <View style={styles.row}>
                      <Text style={styles.name} numberOfLines={2}>{document.name}</Text>
                      <Text style={[
                        styles.status,
                        document.status === "rejected" ? styles.rejected : null,
                        document.status === "accepted" ? styles.accepted : null,
                      ]}>
                        {statusLabels[document.status]?.[locale] ?? document.status.replaceAll("_", " ")}
                      </Text>
                    </View>
                    <Text style={styles.meta}>
                      {categoryLabels[document.category]?.[locale] ?? document.category} · {document.textContent ? (sw ? "Rasimu ya maandishi" : "Text draft") : `${(document.size / 1024 / 1024).toFixed(2)} MB`}
                    </Text>
                    <Text style={styles.caseRef}>{document.casePublicId}</Text>
                    {document.textContent ? <Text style={styles.reviewNote} numberOfLines={3}>{document.textContent}</Text> : null}
                    {document.reviewNotes ? <Text style={styles.reviewNote}>{document.reviewNotes}</Text> : null}
                  </View>
                </Pressable>
              ))}
            </View>
          ) : null}
        </>
      ) : (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}><Ionicons name="document-text-outline" size={28} color={colors.teal} /></View>
          <Text style={styles.emptyTitle}>{sw ? "Hakuna nyaraka bado" : "No documents yet"}</Text>
          <Text style={styles.emptyText}>
            {sw
              ? "Piga picha au pakia hati kwenye zana ya Elewa Hati ili kupata maelezo ya AI, au hifadhi hati muhimu hapa."
              : "Take a photo or upload a document in Check a Document for an AI summary, or save important files here."}
          </Text>
          <Button label={sw ? "Elewa hati kabla ya kusaini" : "Check a document"} onPress={() => router.push("/document-checker")} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  introCard: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, padding: spacing.lg, marginBottom: spacing.lg },
  introCopy: { flex: 1, gap: 4 },
  introEyebrow: { fontFamily: type.bold, fontSize: 10, color: colors.burgundy, letterSpacing: 0.6 },
  introTitle: { fontFamily: type.bold, fontSize: 20, lineHeight: 26, color: colors.ink },
  introBody: { fontFamily: type.regular, fontSize: 13, lineHeight: 19, color: colors.inkMuted },
  loadingWrap: { alignItems: "center", paddingVertical: 60 },
  statsRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.xl },
  statPill: { flex: 1, flexDirection: "row", alignItems: "baseline", gap: 6, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 12 },
  statNumber: { fontFamily: type.bold, fontSize: 20 },
  statLabel: { fontFamily: type.medium, fontSize: 12, color: colors.charcoal },
  addPill: { minHeight: 46, flexDirection: "row", alignItems: "center", gap: 5, backgroundColor: colors.burgundy, borderRadius: radius.md, paddingHorizontal: 14 },
  addPillText: { fontFamily: type.semibold, fontSize: 13, color: colors.surface },
  section: { marginBottom: spacing.xl, gap: spacing.sm },
  sectionTitle: { fontFamily: type.bold, fontSize: 16, color: colors.ink, marginBottom: spacing.xs },
  emptyCard: { alignItems: "center", gap: spacing.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, padding: spacing.xl, marginTop: spacing.sm },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.tealSoft, alignItems: "center", justifyContent: "center" },
  emptyTitle: { fontFamily: type.bold, color: colors.charcoal, fontSize: 18, textAlign: "center" },
  emptyText: { fontFamily: type.regular, color: colors.inkMuted, fontSize: 14, lineHeight: 21, textAlign: "center" },
  card: { flexDirection: "row", alignItems: "center", gap: spacing.md, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing.md },
  iconBadge: { width: 44, height: 44, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  copy: { flex: 1, gap: 4 },
  row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  name: { flex: 1, fontFamily: type.semibold, color: colors.charcoal, fontSize: 14.5, lineHeight: 20 },
  aiBadge: { flexDirection: "row", alignItems: "center", gap: 4, backgroundColor: colors.tealSoft, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3 },
  aiBadgeText: { fontFamily: type.semibold, fontSize: 11, color: colors.teal },
  status: { fontFamily: type.medium, color: colors.burgundy, backgroundColor: colors.softPink, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 3, fontSize: 11.5, overflow: "hidden" },
  accepted: { color: colors.success, backgroundColor: "#E7F4ED" },
  rejected: { color: colors.danger, backgroundColor: "#FDECEC" },
  meta: { fontFamily: type.regular, color: colors.inkMuted, fontSize: 12.5 },
  caseRef: { fontFamily: type.medium, color: colors.burgundy, fontSize: 12.5 },
  reviewNote: { marginTop: spacing.xs, borderRadius: radius.sm, backgroundColor: "#FBF7F8", padding: spacing.sm, fontFamily: type.regular, color: colors.charcoal, fontSize: 13, lineHeight: 18 },
});

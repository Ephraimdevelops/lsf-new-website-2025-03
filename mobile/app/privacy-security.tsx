import { PresenceSettings } from "../src/components/PresenceSettings";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { Screen } from "../src/components/Screen";
import { DeleteAccount } from "../src/components/DeleteAccount";
import { useLanguage } from "../src/i18n";
import { colors, radius, spacing, type } from "../src/theme";

const sections = {
  sw: [
    {
      icon: "document-text-outline" as const,
      title: "Taarifa Tunazokusanya na Matumizi",
      items: [
        "Tunakusanya taarifa unazotoa unapofungua akaunti, kuomba msaada wa kisheria, au kupakia hati.",
        "Ukichagua kuhifadhi rasimu ya ombi, hukaa sehemu iliyolindwa kwenye simu hii.",
        "Hati unazokagua kwenye Elewa Hati yako hubaki binafsi kwenye akaunti yako; timu ya kesi haizioni mpaka uchague kuzishirikisha.",
        "Hatuuzi wala kubadilishana taarifa zako binafsi na watu wengine bila idhini yako.",
      ],
    },
    {
      icon: "sparkles-outline" as const,
      title: "Uwazi wa AI na Idhini (Haki Yangu AI)",
      items: [
        "Haki Yangu AI / Saada ni msaidizi wa kiotomatiki wa taarifa za kisheria unaoendeshwa na LSF — si wakili na hauundi uhusiano wa wakili na mteja.",
        "Kabla AI haijajibu au kusoma hati yako, unaombwa idhini ya wazi.",
        "Unaweza kufuta mazungumzo yako ya AI kwenye app muda wowote, au kuandika STOP / FUTA / ONDOA kwenye mitandao ya kijamii, au MTU / HUMAN kuwasiliana na timu ya LSF.",
      ],
    },
    {
      icon: "shield-checkmark-outline" as const,
      title: "Utawala wa AI, Ukaguzi wa Kisheria na Usalama",
      items: [
        "Ukaguzi wa Watu Wawili: Sheria na miongozo yote ya LSF inayotumiwa na AI hupitiwa na kuidhinishwa na mkaguzi wa kisheria aliyeidhinishwa kabla ya kutumika, pamoja na tarehe ya ukaguzi wa mwaka.",
        "Ulinzi wa Nyumba Salama (GBV): Maeneo ya Nyumba Salama chini ya Wizara ya Maendeleo ya Jamii hayafichuliwi kamwe kwenye majibu ya AI.",
        "Maombi ya dharura ya ukatili au hifadhi hupata namba salama za umma (116, Dawati la Jinsia Polisi, WLAC 0800 780 100, Maafisa Ustawi wa Jamii) na hufuatiliwa kwa siri na timu ya ulinzi.",
      ],
    },
    {
      icon: "lock-closed-outline" as const,
      title: "Uhifadhi, Usalama na Haki Zako",
      items: [
        "Ujumbe, nyaraka na hatua za kesi huonekana kwa washiriki walioidhinishwa kwenye kesi hiyo pekee.",
        "Arifa za simu zimeundwa kuepuka kuonyesha maelezo nyeti ya kesi.",
        "Kumbukumbu za mazungumzo ya zamani kwenye mitandao ya kijamii hufutwa au kuondolewa utambulisho baada ya siku 90.",
      ],
    },
  ],
  en: [
    {
      icon: "document-text-outline" as const,
      title: "Information We Collect & How We Use It",
      items: [
        "We collect information you provide directly when you sign in, request legal help, or upload documents.",
        "If you choose to save a request draft, it stays in secure storage on this device.",
        "Documents you check in Check a Document stay private to your account; your case team cannot see them unless you choose to share them.",
        "We do not sell, trade, or transfer your personal information to third parties without your consent.",
      ],
    },
    {
      icon: "sparkles-outline" as const,
      title: "AI Disclosure & Explicit Consent (Haki Yangu AI)",
      items: [
        "Haki Yangu AI / Saada is an automated legal information assistant operated by LSF — it is not a human lawyer and does not create an advocate-client relationship.",
        "Before AI replies in chat or summarizes a document, you are asked for explicit consent.",
        "You can delete your AI conversations in the app anytime, reply STOP / FUTA / ONDOA on social channels, or type HUMAN / MTU to reach LSF staff.",
      ],
    },
    {
      icon: "shield-checkmark-outline" as const,
      title: "AI Governance, Legal Review & Safeguarding",
      items: [
        "Two-Person Legal Approval: Every statute and legal guide used by AI is reviewed and approved by an authorised legal reviewer who did not upload it, with an audit log and annual review date.",
        "Safe-House Protection (GBV): Safe house (Nyumba Salama) locations under Wizara ya Maendeleo ya Jamii are never disclosed in AI replies.",
        "Urgent GBV or shelter requests receive verified public helplines (116 Helpline, Police Gender Desk, WLAC 0800 780 100, District Social Welfare Officers) and are flagged for confidential human safeguarding follow-up.",
      ],
    },
    {
      icon: "lock-closed-outline" as const,
      title: "Retention, Security & Your Rights",
      items: [
        "Messages, documents, and case steps are visible only to authorised participants in that case.",
        "Push notifications avoid exposing sensitive case details on your lock screen.",
        "Old social channel chat records are automatically cleaned up or anonymised after 90 days.",
      ],
    },
  ],
};

export default function PrivacySecurityScreen() {
  const { locale } = useLanguage();
  const sw = locale === "sw";
  return (
    <Screen>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={sw ? "Rudi" : "Back"}
          style={styles.backButton}
          onPress={() => router.canGoBack() ? router.back() : router.replace("/(tabs)/profile")}
        ><Ionicons name="chevron-back" size={26} color={colors.burgundy} /></Pressable>
        <Text style={styles.headerTitle}>{sw ? "Faragha na Sera" : "Privacy & Policy"}</Text>
        <View style={styles.headerSpacer} />
      </View>

      <PresenceSettings />

      <View style={styles.hero}>
        <View style={styles.heroIcon}><Ionicons name="shield-checkmark-outline" size={32} color={colors.burgundy} /></View>
        <Text style={styles.title}>{sw ? "Faragha, Usalama na Utawala wa AI" : "Privacy, Security & AI Governance"}</Text>
        <Text style={styles.body}>
          {sw
            ? "Jinsi LSF na Haki Yangu zinavyolinda taarifa zako, kutumia AI kwa uwajibikaji, na kulinda usalama wako."
            : "How LSF and Haki Yangu protect your data, govern AI responsibly, and safeguard your privacy."}
        </Text>
      </View>

      {sections[locale].map((section) => (
        <View key={section.title} style={styles.card}>
          <View style={styles.sectionHeader}>
            <Ionicons name={section.icon} size={20} color={colors.burgundy} />
            <Text style={styles.sectionTitle}>{section.title}</Text>
          </View>
          {section.items.map((item) => (
            <View key={item} style={styles.row}>
              <Ionicons name="checkmark-circle-outline" size={19} color={colors.success} style={styles.rowIcon} />
              <Text style={styles.rowText}>{item}</Text>
            </View>
          ))}
        </View>
      ))}

      <View style={styles.warningCard}>
        <Ionicons name="eye-off-outline" size={24} color={colors.burgundy} />
        <Text style={styles.warningText}>
          {sw
            ? "Ikiwa mtu mwingine anaweza kuona simu yako, tumia kifaa salama na epuka kuandika maelezo yanayoweza kuongeza hatari."
            : "If someone else can see your phone, use a safer device and avoid writing details that could increase risk."}
        </Text>
      </View>

      <View style={styles.contactCard}>
        <Text style={styles.contactMeta}>{sw ? "Imesasishwa: Novemba 2026 · Legal Services Facility (LSF)" : "Last updated: November 2026 · Legal Services Facility (LSF)"}</Text>
        <Pressable accessibilityRole="link" onPress={() => void Linking.openURL("mailto:privacy@lsftz.org")}>
          <Text style={styles.contactLink}>{sw ? "Maswali ya faragha: privacy@lsftz.org" : "Privacy questions: privacy@lsftz.org"}</Text>
        </Pressable>
      </View>

      <DeleteAccount />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: spacing.md },
  headerTitle: { fontFamily: type.bold, fontWeight: "700", color: colors.charcoal, fontSize: 17 },
  backButton: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  headerSpacer: { width: 48 },
  hero: { marginTop: spacing.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.lg, padding: spacing.xl, gap: spacing.sm },
  heroIcon: { width: 52, height: 52, borderRadius: 16, backgroundColor: colors.burgundySoft, alignItems: "center", justifyContent: "center", marginBottom: spacing.xs },
  title: { fontFamily: type.bold, fontWeight: "700", color: colors.charcoal, fontSize: 24, lineHeight: 31 },
  body: { fontFamily: type.regular, color: colors.inkMuted, fontSize: 14, lineHeight: 21 },
  card: { marginTop: spacing.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing.lg, gap: spacing.md },
  sectionHeader: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingBottom: spacing.xs, borderBottomWidth: 1, borderBottomColor: colors.line },
  sectionTitle: { flex: 1, fontFamily: type.bold, fontSize: 15.5, color: colors.ink },
  row: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  rowIcon: { marginTop: 2 },
  rowText: { flex: 1, fontFamily: type.regular, color: colors.charcoal, fontSize: 13.5, lineHeight: 20 },
  warningCard: { marginTop: spacing.lg, flexDirection: "row", gap: spacing.md, backgroundColor: colors.softPink, borderRadius: radius.md, padding: spacing.lg },
  warningText: { flex: 1, fontFamily: type.regular, color: colors.charcoal, fontSize: 13, lineHeight: 20 },
  contactCard: { marginTop: spacing.lg, backgroundColor: "#F6F5F6", borderRadius: radius.md, padding: spacing.lg, gap: 6 },
  contactMeta: { fontFamily: type.regular, fontSize: 12.5, color: colors.inkMuted },
  contactLink: { fontFamily: type.semibold, fontSize: 13.5, color: colors.burgundy },
});

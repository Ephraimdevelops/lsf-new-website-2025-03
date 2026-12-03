import { useAuth } from "../src/auth";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as DocumentPicker from "expo-document-picker";
import * as ImagePicker from "expo-image-picker";
import * as FileSystem from "expo-file-system/legacy";
import { useAction, useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { router } from "expo-router";
import { useState } from "react";
import { Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import type { Id } from "../../convex/_generated/dataModel";
import { api } from "../src/backend/api";
import { Button } from "../src/components/Button";
import { CivicIllustration } from "../src/components/CivicIllustration";
import { CivicPageHeader } from "../src/components/CivicPageHeader";
import { Screen } from "../src/components/Screen";
import { uploadEvidence } from "../src/intake/uploadEvidence";
import { useIntakeDraft } from "../src/intake/IntakeDraftContext";
import { useLanguage } from "../src/i18n";
import { colors, radius, spacing, type } from "../src/theme";

const checks = {
  sw: [
    "Majina yote yameandikwa kwa usahihi.",
    "Kiasi, tarehe, muda na adhabu zimeeleweka.",
    "Wajibu wa kila upande umeandikwa wazi.",
    "Kuna sehemu ya saini, mashahidi au mihuri inapohitajika.",
    "Hakuna ukurasa, kiambatanisho au kipengele kisichoeleweka.",
  ],
  en: [
    "All names are written correctly.",
    "Amount, dates, duration, and penalties are clear.",
    "Each party's obligations are written plainly.",
    "Signature, witness, or stamp sections are present where needed.",
    "No page, attachment, or clause is unclear.",
  ],
};

const redFlags = {
  sw: [
    "Unaambiwa usisome au usichukue nakala.",
    "Kuna nafasi tupu kwenye kiasi, tarehe au jina.",
    "Unatakiwa kulipa kabla ya kuthibitisha mmiliki au mamlaka.",
    "Kuna kipengele cha adhabu kubwa usichokielewa.",
  ],
  en: [
    "You are told not to read it or not to keep a copy.",
    "Amount, date, or name fields are blank.",
    "You must pay before ownership or authority is verified.",
    "There is a penalty clause you do not understand.",
  ],
};

export default function DocumentCheckerScreen() {
  const { isLoaded, userId } = useAuth();
  return <DocumentTool key={isLoaded ? userId ?? "guest" : "loading"} />;
}

function DocumentTool() {
  const { isSignedIn } = useAuth();
  const { locale } = useLanguage();
  const { draft, updateDraft } = useIntakeDraft();
  const generatePersonalUpload = useMutation(api.personalDocuments.generateUploadUrl);
  const savePersonalDocument = useMutation(api.personalDocuments.save);
  const summarizeDocument = useAction(api.documentBrief.summarize);
  const [personalStorageId, setPersonalStorageId] = useState<Id<"_storage"> | null>(null);
  const [savedDocumentId, setSavedDocumentId] = useState<Id<"personal_documents"> | null>(null);
  const [fileName, setFileName] = useState("");
  const [selectedFile, setSelectedFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [summaryText, setSummaryText] = useState("");
  const [savedToAccount, setSavedToAccount] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [error, setError] = useState("");
  const sw = locale === "sw";

  function clearSelected() {
    setSelectedFile(null);
    setFileName("");
    setProgress(0);
    setError("");
    setPersonalStorageId(null);
    setSavedDocumentId(null);
    setSummaryText("");
    setSavedToAccount(false);
  }

  async function selectFile(asset: DocumentPicker.DocumentPickerAsset) {
    let size = asset.size;
    if (!size) {
      if (Platform.OS === "web") size = (await (await fetch(asset.uri)).blob()).size;
      else { const info = await FileSystem.getInfoAsync(asset.uri); size = info.exists ? info.size : 0; }
    }
    if (!size || size > 10 * 1024 * 1024) {
      setError(sw ? "Chagua hati isiyozidi MB 10." : "Choose a document under 10 MB.");
      return;
    }
    setSelectedFile({ ...asset, size });
    setFileName(asset.name);
    setProgress(0);
    setError("");
    setPersonalStorageId(null);
    setSavedDocumentId(null);
    setSummaryText("");
    setSavedToAccount(false);
  }

  async function takePhoto() {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) { setError(sw ? "Ruhusu kamera au chagua faili kwenye simu." : "Allow camera access or choose a file instead."); return; }
      const result = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.8 });
      if (result.canceled) return;
      const asset = result.assets[0];
      await selectFile({ uri: asset.uri, name: asset.fileName || `hati-${Date.now()}.jpg`, mimeType: asset.mimeType || "image/jpeg", size: asset.fileSize, lastModified: Date.now() });
    } catch { setError(sw ? "Kamera haijafunguka. Jaribu kuchagua faili." : "Camera unavailable. Try choosing a file."); }
  }

  async function chooseFile() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (asset) await selectFile(asset);
    } catch { setError(sw ? "Faili halijafunguka. Jaribu tena." : "Couldn't open the file. Try again."); }
  }

  async function ensureUploaded(): Promise<Id<"personal_documents">> {
    if (savedDocumentId) return savedDocumentId;
    if (!selectedFile) throw new Error("No file selected");
    const storageId = personalStorageId ?? await uploadEvidence(
      await generatePersonalUpload({}),
      { uri: selectedFile.uri, mimeType: selectedFile.mimeType || "application/octet-stream", size: selectedFile.size || 0 },
      setProgress,
    ) as Id<"_storage">;
    setPersonalStorageId(storageId);
    const id = await savePersonalDocument({ storageId, name: selectedFile.name });
    setSavedDocumentId(id);
    setProgress(100);
    return id;
  }

  async function explainWithAi() {
    if (!isSignedIn) { router.push({ pathname: "/sign-in", params: { returnTo: "document-checker" } }); return; }
    if (!selectedFile || busy) return;
    setBusy(true); setError(""); setProgress(0);
    try {
      const id = await ensureUploaded();
      const brief = await summarizeDocument({ id, locale, consent: true });
      setSummaryText(brief);
    } catch (cause) {
      const data = cause instanceof ConvexError ? cause.data : null;
      const code = data && typeof data === "object" && "code" in data ? String(data.code) : "";
      const messages: Record<string, { sw: string; en: string }> = {
        UNREADABLE_PDF: { sw: "PDF hii haina maandishi yanayosomeka. Piga picha iliyo wazi ya ukurasa badala yake.", en: "This PDF has no readable text. Take a clear photo of the page instead." },
        DOCUMENT_TOO_LONG: { sw: "Hati hii ni ndefu sana. Ongeza kurasa zinazohusika tu.", en: "This document is too long. Add only the relevant pages." },
        AI_UNAVAILABLE: { sw: "Haki Yangu AI haipatikani kwa sasa. Tafadhali jaribu tena baadaye.", en: "Haki Yangu AI is temporarily unavailable. Please try again later." },
        RATE_LIMITED: { sw: "Umeomba maelezo mara kadhaa. Subiri kidogo ujaribu tena.", en: "You have requested several summaries. Wait a moment before trying again." },
      };
      setError(messages[code]?.[locale] ?? (sw ? "Maelezo hayajapatikana. Angalia mtandao na ujaribu tena." : "Could not explain this document yet. Check your connection and try again."));
    } finally {
      setBusy(false);
    }
  }

  async function saveToLibrary() {
    if (!isSignedIn) { router.push("/sign-in"); return; }
    if (!selectedFile || busy) return;
    setBusy(true); setError(""); setProgress(0);
    try {
      await ensureUploaded();
      setSavedToAccount(true);
    } catch {
      setError(sw ? "Hati haijahifadhiwa. Angalia mtandao, kisha jaribu tena." : "Document not saved. Check your connection, then retry.");
    } finally {
      setBusy(false);
    }
  }

  const isImage = Boolean(selectedFile?.mimeType?.startsWith("image/"));

  return (
    <Screen>
      <CivicPageHeader back compact title={sw ? "Elewa hati yako" : "Check a document"} actionIcon="help-circle-outline" actionLabel={sw ? "Cha kuangalia" : "What to check"} onAction={() => setShowGuide(value => !value)} />

      {!selectedFile ? (
        <View style={styles.hero}>
          <View style={styles.intro}>
            <View style={styles.fileCopy}>
              <Text style={styles.toolLabel}>HAKI YANGU · {sw ? "MSAIDIZI WA HATI" : "DOCUMENT HELPER"}</Text>
              <Text style={styles.title}>{sw ? "Elewa hati yako kwa lugha rahisi." : "Understand your document in plain language."}</Text>
              <Text style={styles.body}>{sw ? "Piga picha au chagua faili. Haki Yangu AI itakueleza kilichoandikwa. Kuhifadhi si lazima." : "Take a photo or choose a file. Haki Yangu AI will explain what it says. Saving is optional."}</Text>
            </View>
            <CivicIllustration pose="documents" size={102} />
          </View>
          <View style={styles.capture}>
            <Ionicons name="scan-outline" size={32} color={colors.teal} />
            <Text style={styles.panelTitle}>{sw ? "Piga picha au pakia hati" : "Take a photo or upload"}</Text>
            <Text style={styles.fileMeta}>{sw ? "Mkataba, barua, au risiti · Hadi MB 10" : "Contract, letter, or receipt · Up to 10 MB"}</Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={sw ? "Piga picha ya hati" : "Take a document photo"} onPress={() => void takePhoto()} style={styles.primaryAction}>
            <Ionicons name="camera-outline" size={22} color={colors.surface} />
            <Text style={styles.primaryLabel}>{sw ? "Piga picha ya hati" : "Take a photo"}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={() => void chooseFile()} style={styles.secondaryAction}>
            <Ionicons name="folder-open-outline" size={20} color={colors.burgundy} />
            <Text style={styles.secondaryLabel}>{sw ? "Chagua faili kwenye simu (PDF / Picha)" : "Choose file from phone (PDF / Photo)"}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.resultStack}>
          <View style={styles.docPreviewCard}>
            <View style={styles.docPreviewHeader}>
              <Ionicons name={isImage ? "image-outline" : "document-text-outline"} size={22} color={colors.burgundy} />
              <View style={styles.fileCopy}>
                <Text style={styles.fileName} numberOfLines={1}>{fileName}</Text>
                <Text style={styles.fileMeta}>
                  {busy && progress > 0 && progress < 100
                    ? `${sw ? "Inapakia" : "Uploading"} ${progress}%`
                    : `${((selectedFile.size || 0) / 1024 / 1024).toFixed(2)} MB`}
                </Text>
              </View>
              {!busy ? (
                <Pressable accessibilityRole="button" accessibilityLabel={sw ? "Ondoa hati" : "Remove document"} onPress={clearSelected} style={styles.remove}>
                  <Ionicons name="close" size={20} color={colors.inkMuted} />
                </Pressable>
              ) : null}
            </View>
            {isImage ? <Image source={{ uri: selectedFile.uri }} style={styles.previewImage} resizeMode="cover" /> : null}
          </View>

          {!summaryText ? (
            <View style={styles.consentCard}>
              <View style={styles.consentTop}>
                <Ionicons name="sparkles-outline" size={20} color={colors.teal} />
                <Text style={styles.consentTitle}>{sw ? "Ruhusu AI ikueleze hati hii?" : "Let AI explain this document?"}</Text>
              </View>
              <Text style={styles.body}>
                {sw
                  ? "Hati itasomwa na Haki Yangu AI ili kukupa muhtasari mfupi kwa lugha rahisi. Muhtasari unaweza kukosea na si ushauri wa kisheria."
                  : "Haki Yangu AI will read this document and give you a short plain-language summary. AI can make mistakes and this is not legal advice."}
              </Text>
              <Button
                label={busy ? (sw ? "Inasoma hati..." : "Reading document...") : !isSignedIn ? (sw ? "Ingia ili AI isome hati" : "Sign in to explain") : (sw ? "Ndiyo, eleza hati hii" : "Yes, explain this document")}
                loading={busy}
                disabled={busy}
                onPress={() => void explainWithAi()}
              />
              <Pressable accessibilityRole="button" disabled={busy} onPress={clearSelected} style={styles.linkRow}>
                <Text style={styles.linkText}>{sw ? "Chagua hati nyingine" : "Choose a different document"}</Text>
              </Pressable>
            </View>
          ) : (
            <>
              <View style={styles.summaryCard}>
                <View style={styles.consentTop}>
                  <Ionicons name="sparkles" size={18} color={colors.teal} />
                  <Text style={styles.summaryTitle}>{sw ? "Maelezo ya Haki Yangu AI" : "Haki Yangu AI summary"}</Text>
                </View>
                <Text selectable style={styles.summaryBody}>{summaryText}</Text>
                <Text style={styles.summaryNote}>
                  {sw
                    ? "Maelezo haya ni ya kukusaidia kuelewa, si uthibitisho au ushauri wa kisheria."
                    : "This summary helps you understand your document; it is not legal advice or approval."}
                </Text>
              </View>

              <View style={styles.actionsCard}>
                {savedDocumentId ? (
                  <Button
                    label={sw ? "Uliza Haki Yangu AI kuhusu hati hii" : "Ask Haki Yangu AI about this document"}
                    onPress={() => router.push({ pathname: "/sara", params: { documentId: savedDocumentId } })}
                  />
                ) : null}
                {!savedToAccount ? (
                  <Button
                    variant="secondary"
                    label={sw ? "Hifadhi kwenye Nyaraka Zangu (si lazima)" : "Save to My Documents (optional)"}
                    loading={busy}
                    disabled={busy}
                    onPress={() => void saveToLibrary()}
                  />
                ) : (
                  <Pressable accessibilityRole="button" onPress={() => router.push("/documents")} style={styles.savedRow}>
                    <Ionicons name="checkmark-circle" size={20} color={colors.success} />
                    <Text style={styles.savedRowText}>{sw ? "Imehifadhiwa kwenye Nyaraka Zangu" : "Saved in My Documents"}</Text>
                    <Ionicons name="arrow-forward" size={16} color={colors.teal} />
                  </Pressable>
                )}
                <Pressable accessibilityRole="button" onPress={clearSelected} style={styles.linkRow}>
                  <Ionicons name="refresh-outline" size={17} color={colors.burgundy} />
                  <Text style={styles.linkText}>{sw ? "Kagua hati nyingine" : "Check another document"}</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      )}

      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

      {showGuide ? (
        <>
          <View style={styles.panel}>
            <Text style={styles.panelTitle}>{locale === "sw" ? "Kabla ya kusaini, hakikisha:" : "Before signing, check:"}</Text>
            {checks[locale].map((item) => (
              <View key={item} style={styles.checkRow}>
                <Ionicons name="checkmark-circle-outline" size={18} color={colors.success} />
                <Text style={styles.checkText}>{item}</Text>
              </View>
            ))}
          </View>
          <View style={styles.warningPanel}>
            <Text style={styles.warningTitle}>{locale === "sw" ? "Dalili za kusitisha na kuuliza" : "Stop and ask if:"}</Text>
            {redFlags[locale].map((item) => (
              <View key={item} style={styles.checkRow}>
                <Ionicons name="alert-circle-outline" size={18} color={colors.danger} />
                <Text style={styles.checkText}>{item}</Text>
              </View>
            ))}
          </View>
        </>
      ) : null}

      <Pressable
        accessibilityRole="button"
        disabled={busy}
        style={styles.optionRow}
        onPress={() => {
          if (selectedFile && !(draft.evidence ?? []).some(file => file.uri === selectedFile.uri)) {
            if ((draft.evidence?.length ?? 0) >= 10) { setError(sw ? "Ombi lina hati 10 tayari. Ondoa moja kabla ya kuongeza hii." : "Your request already has 10 documents. Remove one before adding this."); return; }
            updateDraft({ hasDocuments: true, evidence: [...(draft.evidence ?? []), { uri: selectedFile.uri, name: selectedFile.name, mimeType: selectedFile.mimeType || "application/octet-stream", size: selectedFile.size || 0 }] });
          }
          router.push("/intake");
        }}
      >
        <Ionicons name="chatbubbles-outline" size={22} color={colors.teal} />
        <View style={styles.fileCopy}>
          <Text style={styles.optionText}>{sw ? "Nahitaji mtu anisaidie" : "I need someone to help"}</Text>
          <Text style={styles.fileMeta}>{sw ? "Omba msaada wa mwanasheria au msaidizi" : "Request help from a paralegal or LSF"}</Text>
        </View>
        <Ionicons name="arrow-forward" size={20} color={colors.teal} />
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingTop: spacing.md, marginBottom: spacing.lg },
  headerTitle: { fontFamily: type.bold, fontWeight: "700", color: colors.charcoal, fontSize: 17 },
  headerSpacer: { width: 26 },
  hero: { gap: spacing.md },
  intro: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 12 },
  toolLabel: { fontFamily: type.medium, fontSize: 10, lineHeight: 16, color: colors.teal, marginBottom: 8 },
  capture: { minHeight: 120, alignItems: "center", justifyContent: "center", backgroundColor: "#F0F6F4", borderRadius: 8, gap: 10, padding: 16 },
  primaryAction: { minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: colors.burgundy, borderRadius: 12, padding: 12 },
  primaryLabel: { fontFamily: type.semibold, color: colors.surface, fontSize: 15 },
  secondaryAction: { minHeight: 50, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, backgroundColor: colors.burgundySoft, borderRadius: 12, padding: 12 },
  secondaryLabel: { fontFamily: type.semibold, color: colors.burgundy, fontSize: 14 },
  resultStack: { gap: spacing.lg },
  docPreviewCard: { borderRadius: 16, backgroundColor: "#F6F5F6", borderWidth: 1, borderColor: colors.line, overflow: "hidden" },
  docPreviewHeader: { flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.md },
  previewImage: { width: "100%", height: 220, backgroundColor: "#EAE6E8" },
  consentCard: { borderRadius: 16, backgroundColor: "#F0F6F4", padding: spacing.lg, gap: spacing.md },
  consentTop: { flexDirection: "row", alignItems: "center", gap: 8 },
  consentTitle: { flex: 1, fontFamily: type.semibold, fontSize: 16, color: colors.ink },
  summaryCard: { borderRadius: 16, backgroundColor: "#F0F6F4", padding: spacing.lg, gap: spacing.md, borderWidth: 1, borderColor: "#D6EAE5" },
  summaryTitle: { flex: 1, fontFamily: type.bold, fontSize: 16, color: colors.teal },
  summaryBody: { fontFamily: type.regular, fontSize: 15, lineHeight: 24, color: colors.ink },
  summaryNote: { fontFamily: type.regular, fontSize: 12, lineHeight: 18, color: colors.inkMuted },
  actionsCard: { gap: spacing.sm },
  savedRow: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#E8F4ED", borderRadius: 12, paddingHorizontal: 14 },
  savedRowText: { fontFamily: type.semibold, fontSize: 14, color: colors.success },
  optionRow: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingVertical: 16, marginTop: spacing.sm },
  optionText: { flex: 1, fontFamily: type.medium, fontSize: 14, lineHeight: 21, color: colors.ink },
  remove: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  disclaimer: { fontFamily: type.regular, color: colors.inkMuted, fontSize: 12, lineHeight: 19, textAlign: "center", marginVertical: 16 },
  error: { fontFamily: type.regular, color: colors.danger, fontSize: 13, lineHeight: 20, marginTop: 12 },
  heroIcon: { width: 58, height: 58, borderRadius: radius.lg, backgroundColor: colors.softPink, alignItems: "center", justifyContent: "center" },
  title: { fontFamily: type.semibold, color: colors.charcoal, fontSize: 23, lineHeight: 30, marginBottom: 8 },
  body: { fontFamily: type.regular, color: colors.inkMuted, fontSize: 14, lineHeight: 21 },
  fileCard: { marginTop: spacing.lg, flexDirection: "row", alignItems: "center", gap: spacing.md, borderRadius: 8, backgroundColor: "#F3F5F4", padding: spacing.md },
  fileCopy: { flex: 1, gap: 2 },
  fileName: { fontFamily: type.bold, fontWeight: "700", color: colors.charcoal, fontSize: 14 },
  fileMeta: { fontFamily: type.regular, color: colors.inkMuted, fontSize: 13 },
  panel: { marginTop: spacing.xl, gap: spacing.md },
  warningPanel: { marginTop: spacing.lg, marginBottom: spacing.lg, backgroundColor: "#FFF7E8", borderRadius: radius.md, padding: spacing.lg, gap: spacing.md },
  attachPanel: { marginTop: spacing.lg, gap: spacing.md },
  panelTitle: { fontFamily: type.bold, fontWeight: "700", color: colors.charcoal, fontSize: 17 },
  warningTitle: { fontFamily: type.bold, fontWeight: "700", color: colors.charcoal, fontSize: 17 },
  checkRow: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm },
  checkText: { flex: 1, fontFamily: type.regular, color: colors.charcoal, fontSize: 13, lineHeight: 20 },
  caseList: { gap: spacing.sm },
  caseOption: { borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing.md, backgroundColor: colors.background, gap: 3 },
  caseOptionActive: { borderColor: colors.burgundy, backgroundColor: colors.softPink },
  caseOptionTextActive: { color: colors.burgundy },
  caseId: { fontFamily: type.bold, fontWeight: "700", color: colors.charcoal, fontSize: 13 },
  caseSummary: { fontFamily: type.regular, color: colors.inkMuted, fontSize: 13, lineHeight: 19 },
  linkRow: { marginTop: spacing.md, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, paddingVertical: spacing.md },
  linkText: { fontFamily: type.medium, fontWeight: "500", color: colors.burgundy, fontSize: 13 },
});

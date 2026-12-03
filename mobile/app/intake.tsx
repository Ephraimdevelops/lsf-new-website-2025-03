import { suggestedContactPhone } from "../../shared/contactPreferences";
import { verifiedAccountPhone } from "../../shared/tanzaniaPhone";
import { acceptSuggestedIntakeIssue, applyClarificationAnswer } from "../../shared/intakeClarification";
import { IntakeClarification } from "../src/intake/IntakeClarification";
import { NearbySearch, type SearchPoint } from "../src/location/NearbySearch";
import type { ScrollViewInstance } from "react-native";
import { recordingBlobToWav } from "../../shared/voiceAudio";
import { plainError } from "../../shared/plainLanguage";
import { useAuth, useUser } from "../src/auth";
import type { Id } from "../../convex/_generated/dataModel";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAction, useMutation, useQuery } from "convex/react";
import { router } from "expo-router";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Alert, Platform, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import * as FileSystem from "expo-file-system/legacy";
import { api } from "../src/backend/api";
import { BrandLoading } from "../src/components/BrandLoading";
import { Button } from "../src/components/Button";
import { CivicIllustration } from "../src/components/CivicIllustration";
import { regionOptions, districtOptions } from "../src/regionOptions";
import { helpIssues as issueOptions } from "../src/helpIssues";
import { QuickExit } from "../src/components/QuickExit";
import { Screen } from "../src/components/Screen";
import { useIntakeDraft, type IntakeDraft } from "../src/intake/IntakeDraftContext";
import { nativeDraftReady, nativeReviewKey, nativeMatchingKey, reviewNativeDraft } from "../src/intake/confirmedDraft";
import { ProviderChoice, type HelpProviderCandidate } from "../src/intake/ProviderChoice";
import { routineRoutingEnabled } from "../src/intake/routingFeature";
import { routingSupportOutcome } from "../../shared/helpRoutingCopy";
import { validSafeContactValue } from "../../shared/helpIntakeContract";
import { IntakeDate, IntakeSelect } from "../src/intake/IntakeSelect";
import { RequestDeliverySummary } from "../src/intake/RequestDeliverySummary";
import { IntakeVoice, type VoiceProgressStage } from "../src/intake/IntakeVoice";
import { uploadEvidence } from "../src/intake/uploadEvidence";
import { useLanguage } from "../src/i18n";
import { colors, radius, spacing, type, typography } from "../src/theme";
import { useSensitiveScreenProtection } from "../src/useSensitiveScreenProtection";

type Evidence = NonNullable<IntakeDraft["evidence"]>[number];

// Only messages constructed here are shown directly; server diagnostics stay hidden.
class IntakeFeedbackError extends Error {}
function intakeError(caught: unknown, locale: "sw" | "en", fallback: string) {
  return caught instanceof IntakeFeedbackError ? caught.message : plainError(caught, locale, fallback);
}


export default function IntakeScreen() {
  useSensitiveScreenProtection("intake");
  const active = useRef(true);
  useLayoutEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  function ensureActive() { if (!active.current) throw new Error("Intake screen is no longer active"); }
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const accountPhone = verifiedAccountPhone(user);
  const { locale, t } = useLanguage();
  const sw = locale === "sw";
  const { draft, hasSavedDraft, hasGuestDraft, updateDraft, resetDraft, saveDraftForLater, restoreSavedDraft, restoreGuestDraft, clearSavedDraft } = useIntakeDraft();
  const saveDraft = useMutation(api.legalHelp.saveDraft);
  const saveAnswer = useMutation(api.legalHelp.saveAnswer);
  const generateAttachmentUploadUrl = useMutation(api.legalHelp.generateAttachmentUploadUrl);
  const attachToDraft = useMutation(api.legalHelp.attachToDraft);
  const removeAttachment = useMutation(api.legalHelp.removeDraftAttachment);
  const submitRequest = useMutation(api.legalHelp.submit);
  const offerToProvider = useMutation(api.helpRouting.confirmAndOffer);
  const sendForSupport = useMutation(api.helpRouting.submitForSupport);
  const offerAttempt = useRef<Parameters<typeof offerToProvider>[0] | null>(null);
  const supportAttempt = useRef<Parameters<typeof sendForSupport>[0] | null>(null);
  const routingReceipt=useRef<{requestId:Id<'legal_help_requests'>;publicId?:string}|null>(null);
  const [routingRequestId,setRoutingRequestId] = useState<Id<'legal_help_requests'> | null>(null);
  const [pendingRoutingReview,setPendingRoutingReview] = useState<IntakeDraft|null>(null);
  const [selectedHelper,setSelectedHelper] = useState<HelpProviderCandidate | null>(null);
  const [sharingConsent,setSharingConsent] = useState(false);
  const [nearOrigin,setNearOrigin] = useState<SearchPoint | undefined>();
  const choices = useQuery(api.helpRouting.candidates,routineRoutingEnabled&&isSignedIn&&routingRequestId?{requestId:routingRequestId,...(nearOrigin?{origin:{latitude:nearOrigin.latitude,longitude:nearOrigin.longitude}}:{})}:'skip');
  const chosen = choices?.candidates.find(candidate=>candidate.profileId===selectedHelper?.profileId&&candidate.scopeVersion===selectedHelper.scopeVersion);

  const recordJourney = useMutation(api.journeyAnalytics.record);
  const transcribe = useAction(api.intakeAudio.transcribe);
  const serverDraft = useQuery(api.legalHelp.getDraft, isSignedIn ? { clientRequestId: draft.clientRequestId } : "skip");
  const services = useQuery(api.justiceServices.listPublicServices, {});
  const profile = useQuery(api.users.current, isSignedIn ? {} : "skip");
  const contactPreference = useQuery(api.users.contactPreference, isSignedIn && !!profile ? {} : "skip");
  const suggestedPhone = suggestedContactPhone(contactPreference, accountPhone);
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const uploadLock = useRef(false);
  const [uploadState, setUploadState] = useState<Record<string, { percent: number; error?: string }>>({});
  const [showRequestSettings,setShowRequestSettings] = useState(false);
  const [moreDetails, setMoreDetails] = useState(false);
  const [editLanguage, setEditLanguage] = useState(false);
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [cleanupFailed, setCleanupFailed] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);
  const [submittedRequestId, setSubmittedRequestId] = useState("");
  const [submittedRecordId, setSubmittedRecordId] = useState("");
  const [draftRestored, setDraftRestored] = useState(false);
  const reviewKey = nativeReviewKey(draft);
  useEffect(()=>{setConsentAccepted(false);setSharingConsent(false);offerAttempt.current=null;supportAttempt.current=null;},[reviewKey]);
  const matchingKey = nativeMatchingKey(draft);
  const currentMatchingKey = useRef(matchingKey); currentMatchingKey.current=matchingKey;
  useEffect(()=>{setRoutingRequestId(null);setSelectedHelper(null);routingReceipt.current=null;},[matchingKey]);
  useEffect(()=>{
    if(draft.locale===locale) return;
    const language=draft.intakeContext?.facts.find(fact=>fact.field==='preferredLanguage');
    updateDraft({locale,...(language?.origin==='preference'&&!language.confirmed?{preferredLanguage:locale}:{})},{origin:'preference'});
  },[locale,draft.locale]);
  const evidence = draft.evidence ?? [];
  const evidenceRef = useRef(evidence);
  evidenceRef.current = evidence;
  function keepReceipt(file: Evidence) {
    ensureActive();
    const next = [...evidenceRef.current.filter(item => item.uri !== file.uri), file];
    evidenceRef.current = next;
    updateDraft({ evidence: next, hasDocuments: true });
  }
  const occurredDate = new Date(`${draft.occurredOn}T12:00:00`);
  const occurredOnIsValid = !draft.occurredOn || (/^\d{4}-\d{2}-\d{2}$/.test(draft.occurredOn) && !Number.isNaN(occurredDate.getTime()) && `${occurredDate.getFullYear()}-${String(occurredDate.getMonth() + 1).padStart(2, "0")}-${String(occurredDate.getDate()).padStart(2, "0")}` === draft.occurredOn && occurredDate <= new Date(new Date().setHours(23, 59, 59, 999)));
  function showResults() {
    if (nativeDraftReady(draft)) goStep(3);
    else {
      setStep(3);
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }
  }

  function goStep(next: number) {
    if(next===3) {
      if(!nativeDraftReady(draft)) return;
      const reviewed=reviewNativeDraft(draft);
      updateDraft(reviewed);
      if(routineRoutingEnabled&&isSignedIn){
        if(serverDraft===undefined)setPendingRoutingReview(reviewed);
        else {
          attemptedResults.current = nativeMatchingKey(reviewed);
          void prepareRouting(reviewed);
        }
      }
      void recordJourney({surface:'mobile',step:'request_review'}).catch(()=>undefined);
    }
    setConsentAccepted(false); setStep(next); scrollRef.current?.scrollTo({ y: 0, animated: false });
  }
  const serverConflict=!!serverDraft&&serverDraft.request.status==='draft'&&draft.serverVersion!==serverDraft.request.version;
  useEffect(()=>{
    if(!pendingRoutingReview)return;
    if(step!==3||!isSignedIn||serverConflict||nativeMatchingKey(pendingRoutingReview)!==matchingKey){setPendingRoutingReview(null);return;}
    if(serverDraft===undefined||loading||uploadLock.current||submitting.current)return;
    attemptedResults.current = nativeMatchingKey(pendingRoutingReview);
    setPendingRoutingReview(null);
    void prepareRouting(pendingRoutingReview);
  },[pendingRoutingReview,step,isSignedIn,serverConflict,serverDraft,matchingKey,loading]);


  const attemptedResults = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (step !== 3) {
      attemptedResults.current = undefined;
      return;
    }
    if (!routineRoutingEnabled || !isSignedIn || !nativeDraftReady(draft) ||
        serverDraft === undefined || serverConflict || loading || routingRequestId ||
        pendingRoutingReview || attemptedResults.current === matchingKey) return;
    attemptedResults.current = matchingKey;
    try { void prepareRouting(reviewNativeDraft(draft)); }
    catch { setError(sw?'Kagua eneo na maelezo ya ombi.':'Check the request location and details.'); }
  }, [step, isSignedIn, draft, serverDraft, serverConflict, loading, routingRequestId, pendingRoutingReview, matchingKey]);

  async function saveRemoteDraft(snapshot = draft) {
    ensureActive();
    if(serverConflict) throw new IntakeFeedbackError(sw?'Rasimu imebadilika. Fungua rasimu iliyohifadhiwa kabla ya kuendelea.':'The draft changed. Open the saved draft before continuing.');
    const saved = await saveDraft({ clientRequestId: snapshot.clientRequestId, expectedVersion:snapshot.serverVersion,
      intakeVersion:snapshot.intakeVersion,intakeContext:snapshot.intakeContext,locale:snapshot.locale,description:snapshot.description,issueCategory:snapshot.issueCategory,
      sourceServiceId:snapshot.sourceServiceId as Id<"justice_services">|undefined,region:snapshot.region,district:snapshot.district,
      occurredAt:snapshot.occurredOn?new Date(`${snapshot.occurredOn}T12:00:00`).getTime():undefined,
      involvedParties:snapshot.involvedParties,desiredHelp:snapshot.desiredHelp,safeContactMethod:snapshot.safeContactMethod,safeContactValue:snapshot.safeContactValue,
      preferredLanguage:snapshot.preferredLanguage,preferredLanguageOther:snapshot.preferredLanguageOther,urgency:snapshot.urgency,hasDocuments:snapshot.hasDocuments||evidence.length>0||!!serverDraft?.attachments.length });
    ensureActive();
    if(saved.status==='draft') updateDraft({serverVersion:saved.version});
    const selectedIssue = issueOptions.find(item => item.id === snapshot.issueDetail) ?? issueOptions.find(item => item.key === snapshot.issueCategory);
    if (saved.status === "draft" && selectedIssue) await saveAnswer({ requestId: saved.requestId, questionKey: "issue_detail", value: selectedIssue.en });
    ensureActive();
    return saved;
  }

  async function recordReceipt(publicId:string|undefined,requestId:Id<'legal_help_requests'>) {
    ensureActive();setSubmittedRequestId(publicId??requestId);setSubmittedRecordId(requestId);resetDraft(locale);
    try {await clearSavedDraft();}catch{if(active.current)setCleanupFailed(true);}
  }
  async function prepareRouting(snapshot=reviewNativeDraft(draft)) {
    if(!active.current||!routineRoutingEnabled||!isSignedIn||uploadLock.current||submitting.current||serverDraft===undefined||serverConflict)return;
    const expectedKey=nativeMatchingKey(snapshot);
    uploadLock.current=true;setLoading(true);setError('');setSharingConsent(false);setSelectedHelper(null);offerAttempt.current=null;supportAttempt.current=null;
    try{
      const saved=await saveRemoteDraft(snapshot);ensureActive();
      if(currentMatchingKey.current!==expectedKey)return;
      if(saved.status!=='draft'){
        if(saved.status==='withdrawn')throw new IntakeFeedbackError(sw?'Ombi hili liliondolewa. Angalia maombi yako.':'This request was withdrawn. Check your requests.');
        await recordReceipt(saved.publicId,saved.requestId);return;
      }
      routingReceipt.current={requestId:saved.requestId,publicId:saved.publicId};
      setRoutingRequestId(saved.requestId);
    }catch(caught){if(active.current)setError(intakeError(caught,locale,sw?'Hatukuweza kupata wasaidizi kwa sasa. Rasimu haijatumwa kwa msaidizi. Jaribu tena.':'Could not find helpers right now. Your draft has not been sent to a helper. Try again.'));}
    finally{uploadLock.current=false;if(active.current)setLoading(false);}
  }
  function selectHelper(candidate:HelpProviderCandidate){
    if(loading)return;setSelectedHelper(candidate);setSharingConsent(false);offerAttempt.current=null;supportAttempt.current=null;
  }
  function changeSharingConsent(value:boolean){
    setSharingConsent(value);if(!value){offerAttempt.current=null;supportAttempt.current=null;}
  }

  async function removeUploadedAttachment(attachmentId: string) {
    if (!active.current || loading || uploadLock.current || submitting.current || !serverDraft || serverDraft.request.status !== 'draft' || serverConflict) return;
    uploadLock.current = true; setLoading(true); setError(''); setConsentAccepted(false);setSharingConsent(false);offerAttempt.current=null;supportAttempt.current=null;
    try {
      const result = await removeAttachment({requestId:serverDraft.request._id,attachmentId:attachmentId as Id<'request_attachments'>,expectedVersion:draft.serverVersion??serverDraft.request.version});
      ensureActive();
      const next=evidenceRef.current.filter(file=>file.attachmentId!==attachmentId);
      evidenceRef.current=next;
      const remoteRemaining=serverDraft.attachments.some(file=>file._id!==attachmentId);
      updateDraft({evidence:next,serverVersion:result.version,hasDocuments:next.length>0||remoteRemaining});
    } catch(caught) {
      if(active.current)setError(intakeError(caught,locale,sw?'Imeshindikana kuthibitisha kuondolewa kwa faili. Fungua rasimu iliyohifadhiwa kabla ya kujaribu tena.':'Could not confirm file removal. Open the saved draft before retrying.'));
    } finally {uploadLock.current=false;if(active.current)setLoading(false);}
  }
  function confirmRemoveAttachment(attachmentId:string) {
    Alert.alert(sw?'Ondoa faili kwenye ombi?':'Remove file from this request?',sw?'Faili hii haitatumwa pamoja na ombi lako. Kuiondoa hapa hakuthibitishi kufutwa kwa nakala iliyohifadhiwa.':'This file will not be included with your request. Removing it here does not confirm erasure of the stored copy.',[
      {text:sw?'Ghairi':'Cancel',style:'cancel'},
      {text:sw?'Ondoa':'Remove',style:'destructive',onPress:()=>void removeUploadedAttachment(attachmentId)},
    ]);
  }

  async function uploadFile(file: Evidence, requestId: Id<"legal_help_requests">) {
    ensureActive();
    setUploadState(current => ({ ...current, [file.uri]: { percent: 0 } }));
    try {
      let storageId = file.requestId === requestId ? file.storageId : undefined;
      if (!storageId) {
        const url = await generateAttachmentUploadUrl({});
        ensureActive();
        storageId = await uploadEvidence(url, file, percent => { if (active.current) setUploadState(current => ({ ...current, [file.uri]: { percent } })); });
      }
      ensureActive();
      // Keep the receipt before attachment so a retry does not upload the binary twice.
      const receipt = { ...file, storageId: String(storageId), requestId: String(requestId) };
      keepReceipt(receipt);
      const attached = await attachToDraft({ requestId, storageId: storageId as Id<"_storage">, name: file.name, type: file.mimeType, size: file.size });
      ensureActive();
      updateDraft({serverVersion:attached.version});
      const result = { ...receipt, attachmentId: String(attached.attachmentId) };
      keepReceipt(result);
      setUploadState(current => ({ ...current, [file.uri]: { percent: 100 } }));
      return { file: result, version: attached.version };
    } catch (caught) {
      if (active.current) setUploadState(current => ({ ...current, [file.uri]: { percent: 0, error: intakeError(caught, locale, (sw ? "Upakiaji umeshindikana" : "Upload failed")) } }));
      throw caught;
    }
  }

  async function uploadSelected() {
    if (!active.current || uploadLock.current) return;
    uploadLock.current = true; setLoading(true); setError("");
    try {
      if (!isSignedIn) { await saveDraftForLater(); ensureActive(); router.push({ pathname: "/sign-in", params: { returnTo: "intake" } }); return; }
      const saved = await saveRemoteDraft();
      ensureActive();
      if (saved.status !== "draft") throw new IntakeFeedbackError(sw ? "Ombi hili tayari limetumwa." : "This request has already been submitted.");
      const next = [...evidence];
      for (let i = 0; i < next.length; i++) {
        const uploaded = await uploadFile(next[i], saved.requestId); ensureActive(); next[i] = uploaded.file;
        updateDraft({ evidence: [...next], hasDocuments: true });
      }
    } catch (caught) { if (active.current) setError(intakeError(caught, locale, sw ? "Hatukuweza kuthibitisha upakiaji. Faili zako bado zimeorodheshwa; jaribu tena." : "We could not confirm the upload. Your selected files are still listed; try again.")); }
    finally { uploadLock.current = false; if (active.current) setLoading(false); }
  }

  const transcriptionCopies = useRef(new Map<string,string>());
  useEffect(() => () => { for (const copy of transcriptionCopies.current.values()) URL.revokeObjectURL(copy); transcriptionCopies.current.clear(); }, []);
  async function transcribeRecording(uri: string, onProgress?: (stage: VoiceProgressStage) => void) {
    onProgress?.("preparing");
    ensureActive();
    if (!isSignedIn) throw new Error(sw ? "Ingia kutumia unukuzi wa sauti. Unaweza kuandika bila kuingia." : "Sign in to use transcription. You can type without signing in.");
    if (uploadLock.current || (evidence.length >= 10 && !evidence.some(file => file.uri === uri))) throw new Error(sw ? "Subiri upakiaji ukamilike au tumia faili chache." : "Wait for uploads to finish or use fewer files.");
    uploadLock.current = true; setLoading(true);
    try {
      let recordingUri = transcriptionCopies.current.get(uri) ?? uri;
      if (Platform.OS === "web" && recordingUri === uri) {
        const converted = await recordingBlobToWav(await (await fetch(uri)).blob());
        ensureActive();
        recordingUri = URL.createObjectURL(converted);
        transcriptionCopies.current.set(uri,recordingUri);
      }
      const info = Platform.OS === "web" ? { exists: true, size: (await (await fetch(recordingUri)).blob()).size } : await FileSystem.getInfoAsync(recordingUri);
      ensureActive();
      if (!info.exists || !info.size || info.size > 10 * 1024 * 1024) throw new Error("Recording is unavailable or exceeds 10 MB");
      const file: Evidence = evidence.find(item => item.uri === recordingUri) ?? { uri: recordingUri, name: `voice-${Date.now()}.${Platform.OS === "web" ? "wav" : "m4a"}`, mimeType: Platform.OS === "web" ? "audio/wav" : "audio/mp4", size: info.size };
      const saved = await saveRemoteDraft();
      ensureActive();
      if (saved.status !== "draft") throw new Error("Request already submitted");
      onProgress?.("uploading");
      const uploaded = file.requestId === String(saved.requestId) && file.attachmentId
        ? { file } : await uploadFile(file, saved.requestId);
      ensureActive();
      updateDraft({ evidence: [...evidence.filter(item => item.uri !== uri && item.uri !== recordingUri), uploaded.file], hasDocuments: true });
      try {
        ensureActive();
        onProgress?.("transcribing");
        const text = await transcribe({ requestId: saved.requestId, attachmentId: uploaded.file.attachmentId as Id<"request_attachments">, locale, consent: true });
        ensureActive();
        return text;
      } catch {
        throw new Error(sw ? "Unukuzi haujapatikana kwa sasa. Rekodi imehifadhiwa kwenye rasimu; jaribu tena au andika jibu lako." : "Transcription is unavailable right now. Your recording is saved in the draft; retry or type your answer.");
      }
    } finally { uploadLock.current = false; if (active.current) setLoading(false); }
  }

  const canContinue = step===1?draft.description.trim().length>=10:nativeDraftReady(draft);

  async function finish() {
    if (!active.current || step!==3 || submitting.current || uploadLock.current || !consentAccepted || !nativeDraftReady(draft) || !occurredOnIsValid || serverConflict || (isSignedIn&&serverDraft===undefined)) return;
    if(routineRoutingEnabled&&isSignedIn&&!offerAttempt.current&&!supportAttempt.current&&!(chosen&&sharingConsent)&&!routingSupportOutcome(choices?.outcome))return;
    submitting.current = true;
    uploadLock.current = true;
    setLoading(true);
    setError("");
    setNotice("");
    try {
      if (!isSignedIn) {
        await saveDraftForLater();
        ensureActive();
        router.push({ pathname: "/sign-in", params: { returnTo: "intake" } });
        return;
      }
      if(routineRoutingEnabled&&offerAttempt.current){
        const action=offerAttempt.current;await offerToProvider(action);ensureActive();await recordReceipt(routingReceipt.current?.publicId??serverDraft?.request.publicId,action.requestId);return;
      }
      if(routineRoutingEnabled&&supportAttempt.current){
        const action=supportAttempt.current;await sendForSupport(action);ensureActive();await recordReceipt(routingReceipt.current?.publicId??serverDraft?.request.publicId,action.requestId);return;
      }
      const reviewed=reviewNativeDraft(draft);
      const saved = await saveRemoteDraft(reviewed);
      ensureActive();
      if (saved.status === "withdrawn") throw new IntakeFeedbackError(locale === "sw" ? "Ombi hili liliondolewa. Angalia maombi yako kabla ya kuanza ombi jipya." : "This request was withdrawn. Check your requests before starting a new one.");
      routingReceipt.current={requestId:saved.requestId,publicId:saved.publicId};
      let expectedVersion = saved.version;
      if (saved.status === "draft") for (const file of evidence) expectedVersion = (await uploadFile(file, saved.requestId)).version;
      ensureActive();
      if (saved.status === "draft") {
        if(routineRoutingEnabled){
          const contextRevision=reviewed.intakeContext!.revision;
          const clientActionId=`mobile-${Date.now()}-${Math.random().toString(36).slice(2)}`;
          if(chosen&&sharingConsent){
            const action={requestId:saved.requestId,expectedVersion,contextRevision,profileId:chosen.profileId,scopeVersion:chosen.scopeVersion,clientActionId,disclosureVersion:'provider-sharing-v1' as const};
            offerAttempt.current=action;await offerToProvider(action);
          }else if(routingSupportOutcome(choices?.outcome)){
            const action={requestId:saved.requestId,expectedVersion,contextRevision,clientActionId,askForHuman:true};
            supportAttempt.current=action;await sendForSupport(action);
          }else throw new IntakeFeedbackError(sw?'Chagua msaidizi na uthibitishe ruhusa ya kushiriki kwanza.':'Choose a helper and confirm sharing permission first.');
        }else await submitRequest({ requestId: saved.requestId, expectedVersion, consentVersion: "service-v2" });
      }
      ensureActive();await recordReceipt(saved.publicId,saved.requestId);
    } catch (caught) {
      if (active.current) setError(intakeError(caught, locale, sw ? "Hatukuweza kuthibitisha ombi. Angalia maombi yako kabla ya kujaribu tena." : "We could not confirm the request. Check your requests before retrying."));
    } finally {
      submitting.current = false;
      uploadLock.current = false;
      if (active.current) setLoading(false);
    }
  }

  async function chooseEvidence() {
    if (!active.current) return;
    setError("");
    try {
      const result = await DocumentPicker.getDocumentAsync({ type: ["application/pdf", "image/jpeg", "image/png", "text/plain", "application/msword", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"], copyToCacheDirectory: true, multiple: true });
      ensureActive();
      if (result.canceled) return;
      const files: Evidence[] = [];
      for (const asset of result.assets) {
        const size = asset.size ?? (await (await fetch(asset.uri)).blob()).size;
        ensureActive();
        if (!size || size > 10 * 1024 * 1024) throw new IntakeFeedbackError(sw ? "Chagua faili lenye maudhui na lisilozidi MB 10." : "Choose a non-empty file up to 10 MB.");
        const mimeType = asset.mimeType || (asset.name.toLowerCase().endsWith(".pdf") ? "application/pdf" : "application/octet-stream");
        if (!evidence.some(file => file.uri === asset.uri)) files.push({ uri: asset.uri, name: asset.name.slice(0, 180), mimeType, size });
      }
      if (evidence.length + files.length > 10) throw new IntakeFeedbackError(sw ? "Chagua hadi faili 10." : "Choose up to 10 files.");
      updateDraft({ evidence: [...evidence, ...files], hasDocuments: true });
    } catch (caught) { if (active.current) setError(intakeError(caught, locale, (sw ? "Faili halijachaguliwa." : "Unable to select a file."))); }
  }

  async function saveForLater() {
    if (!active.current) return;
    setError("");
    setNotice("");
    try {
      await saveDraftForLater();
      ensureActive();
      setNotice(locale === "sw" ? "Rasimu imehifadhiwa kwenye kifaa hiki." : "Draft saved on this device.");
    } catch (caught) {
      if (active.current) setError(intakeError(caught, locale, locale === "sw" ? "Rasimu haijahifadhiwa." : "Draft was not saved."));
    }
  }

  async function restoreDraft(guest = false) {
    if (!active.current) return;
    setError("");
    setNotice("");
    try {
      const restored = guest ? await restoreGuestDraft() : await restoreSavedDraft();
      ensureActive();
      if (restored) setDraftRestored(true);
      setNotice(restored ? (locale === "sw" ? "Rasimu imerejeshwa." : "Draft restored.") : (locale === "sw" ? "Hakuna rasimu iliyohifadhiwa." : "No saved draft found."));
    } catch (caught) {
      if (active.current) setError(intakeError(caught, locale, locale === "sw" ? "Rasimu haijarejeshwa." : "Draft was not restored."));
    }
  }

  function openServerDraft() {
    if(!serverDraft||serverDraft.request.status!=='draft') return;
    Alert.alert(sw?'Fungua rasimu iliyohifadhiwa?':'Open the saved draft?',sw?'Hii itabadilisha maelezo kwenye fomu. Faili ambazo hazijapakiwa zitahitaji kuchaguliwa tena.':'This replaces the form details. Files not yet uploaded will need to be selected again.',[
      {text:sw?'Ghairi':'Cancel',style:'cancel'},
      {text:sw?'Fungua':'Open',onPress:()=>{
        const row=serverDraft.request;
        resetDraft(row.locale);
        updateDraft({clientRequestId:row.clientRequestId,intakeVersion:row.intakeVersion,intakeContext:row.intakeContext,serverVersion:row.version,
          description:row.description??'',issueCategory:row.issueCategory,issueDetail:undefined,sourceServiceId:row.sourceServiceId,region:row.region??'',district:row.district??'',
          occurredOn:row.occurredAt?new Date(row.occurredAt).toISOString().slice(0,10):'',involvedParties:row.involvedParties??'',desiredHelp:row.desiredHelp??'',
          safeContactMethod:row.safeContactMethod??'in_app',safeContactValue:row.safeContactValue,preferredLanguage:row.preferredLanguage??row.locale,preferredLanguageOther:row.preferredLanguageOther??'',urgency:row.urgency??'standard',hasDocuments:!!serverDraft.attachments.length,evidence:[]});
        setConsentAccepted(false);setStep(3);setDraftRestored(true);setNotice(sw?'Rasimu iliyohifadhiwa imefunguliwa. Kagua kabla ya kutuma.':'Saved draft loaded. Review before sending.');
      }},
    ]);
  }

  if (submittedRequestId) {
    return (
      <Screen style={styles.confirmScreen}>
        {cleanupFailed ? <View><Text accessibilityRole="alert" style={styles.error}>{locale === "sw" ? "Ombi limetumwa. Rasimu iliyohifadhiwa kwenye kifaa haikuondolewa. Usitume ombi tena; tumia namba ya kumbukumbu hapa chini." : "Your request was submitted. The saved draft on this device could not be removed. Do not submit again; use the reference below."}</Text><Button variant="secondary" label={locale === "sw" ? "Jaribu kuondoa rasimu ya kifaa" : "Retry clearing the device draft"} onPress={() => { void clearSavedDraft().then(() => { if (active.current) setCleanupFailed(false); }).catch(() => { if (active.current) setCleanupFailed(true); }); }} /></View> : null}
        <View style={styles.successCard}>
          <View style={styles.successIcon}><Ionicons name="checkmark" size={42} color={colors.surface} /></View>
          <RequestDeliverySummary requestId={submittedRecordId as Id<"legal_help_requests">}/>
          <Text style={styles.meta}>{sw ? "Unaweza kuona mpokeaji na hatua inayofuata kwenye ombi lako." : "Your request shows the recipient and next step."}</Text>
          <View style={styles.requestNumberCard}>
            <Text style={styles.requestNumberLabel}>{locale === "sw" ? "Namba ya ombi" : "Request number"}</Text>
            <Text style={styles.requestNumber}>{submittedRequestId}</Text>
          </View>
          <Button label={locale === "sw" ? "Fuatilia ombi langu" : "Track my request"} onPress={() => router.replace({ pathname: "/request/[id]", params: { id: submittedRecordId } })} />
          <Button label={sw ? "Tafuta msaada mwingine" : "Find other help"} variant="quiet" onPress={() => router.push("/find-services")} />
          <Button label={locale === "sw" ? "Rudi nyumbani" : "Back to home"} variant="secondary" onPress={() => { resetDraft(locale); router.replace("/(tabs)"); }} />
        </View>
      </Screen>
    );
  }

  return (
    <Screen scrollRef={scrollRef} footer={<View style={styles.actions}>
      {step === 1 ? <Button label={sw?'Angalia msaada unaofaa':'See suitable help'} disabled={!canContinue||loading||voiceActive} onPress={showResults} /> : <Button disabled={!consentAccepted||loading||!nativeDraftReady(draft)||!occurredOnIsValid||serverConflict||(isSignedIn&&serverDraft===undefined)||(routineRoutingEnabled&&isSignedIn&&!offerAttempt.current&&!supportAttempt.current&&!(chosen&&sharingConsent)&&!routingSupportOutcome(choices?.outcome))} label={!isSignedIn?(sw?"Ingia kutuma ombi":"Sign in to submit"):routineRoutingEnabled?(offerAttempt.current||supportAttempt.current?(sw?"Thibitisha hali ya ombi":"Confirm request status"):routingSupportOutcome(choices?.outcome)?(sw?"Tuma kwa timu ya LSF":"Send to the LSF team"):(sw?"Tuma kwa msaidizi niliyemchagua":"Send to my chosen helper")):t("submit")} loading={loading} onPress={()=>void finish()} />}
      <Pressable disabled={loading} accessibilityRole="button" style={styles.saveLater} onPress={() => void saveForLater()}><Ionicons name="bookmark-outline" size={17} color={colors.inkMuted} /><Text style={styles.meta}>{sw ? "Hifadhi, endelea baadaye" : "Save, continue later"}</Text></Pressable>
    </View>}>
      <View style={styles.header}>
        <Pressable disabled={loading} accessibilityRole="button" accessibilityLabel={sw ? "Rudi" : "Back"} style={styles.backButton} onPress={() => step > 1 ? goStep(1) : router.back()}><Ionicons name="chevron-back" size={26} color={colors.burgundy} /></Pressable>
        <Text style={styles.step}>{sw ? "Omba msaada" : "Ask for help"}</Text>
        <QuickExit locale={locale} />
      </View>
      {step===1?DescriptionStep():ReviewStep()}
      {serverConflict&&step>1?<View style={styles.safetyNotice}><Text style={styles.body}>{sw?'Rasimu imehifadhiwa au imebadilika kwenye kifaa kingine. Fungua toleo hilo kabla ya kutuma.':'A saved draft exists or changed on another device. Open that version before sending.'}</Text><Button variant="secondary" label={sw?'Fungua rasimu iliyohifadhiwa':'Open saved draft'} onPress={openServerDraft} /></View>:null}
      {step === 1 && hasSavedDraft && !draftRestored ? (
        <Pressable style={styles.restoreCard} onPress={() => void restoreDraft()}>
          <Ionicons name="refresh-outline" size={18} color={colors.burgundy} />
          <Text style={styles.restoreText}>{locale === "sw" ? "Rejesha rasimu iliyohifadhiwa" : "Restore saved draft"}</Text>
        </Pressable>
      ) : null}
      {step === 1 && hasGuestDraft && !draftRestored ? <View style={styles.restoreCard}>
        <View style={{ flex: 1 }}><Text style={styles.restoreText}>{locale === "sw" ? "Rasimu hii iliandaliwa kabla ya kuingia. Ukiitumia, itahifadhiwa kwenye akaunti hii bila kutumwa." : "A draft was created before sign-in. Using it moves it to this account without submitting."}</Text>
        {hasSavedDraft || draft.description || draft.issueCategory ? <Text style={styles.fieldError}>{locale === "sw" ? "Hii itachukua nafasi ya rasimu ya akaunti hii." : "This replaces this account's current draft."}</Text> : null}
        <Button label={locale === "sw" ? "Tumia rasimu ya kabla ya kuingia" : "Use the draft created before sign-in"} variant="secondary" onPress={() => void restoreDraft(true)} /></View>
      </View> : null}
      {notice ? <Text style={styles.notice}>{notice}</Text> : null}
      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
    </Screen>
  );

  function Intro({ title, body }: { title: string; body: string }) {
    const pose=step===1?'voice':step===2?'location':'review';
    return <View style={styles.intro}><View style={styles.introTop}><Text accessibilityRole="header" style={[styles.title,{flex:1}]}>{title}</Text><CivicIllustration pose={pose} size={80} /></View>{body?<Text style={styles.body}>{body}</Text>:null}</View>;
  }

  function DescriptionStep() {
    return <View style={styles.section}>
      <Intro title={sw?'Tuambie kilichotokea.':'Tell us what happened.'} body={sw?'Eleza kwa kifupi kwa maneno yako.':'Tell us briefly in your own words.'} />
      <View style={{ borderWidth: 1, borderColor: colors.line, borderRadius: 18, backgroundColor: colors.surface, overflow: "hidden" }}>
      <TextInput accessibilityLabel={t('whatHappened')} editable={!loading} multiline textAlignVertical="top" value={draft.description} onChangeText={description=>updateDraft({description,locale})} maxLength={5000} placeholder={sw?'Nini kimetokea?':'What happened?'} placeholderTextColor={colors.inkMuted} style={[styles.textArea, { borderWidth: 0, marginBottom: 0, minHeight: 150 }]} />
      {isSignedIn?<IntakeVoice inline onActivityChange={setVoiceActive} sw={sw} consentMessage={sw?"Rekodi itahifadhiwa kwenye rasimu na huduma ya AI itaibadili kuwa maandishi. Utakagua maandishi kabla ya kuyatumia. Unaweza kuondoa rekodi kwenye hatua ya mwisho kabla ya kutuma ombi.":"The recording will be saved to your draft and transcribed by an AI service. Review the words before using them. You can remove the recording at the final review before sending your request."} disabled={loading||serverDraft===undefined||serverConflict} onTranscribe={transcribeRecording} onText={text=>updateDraft({description:[draft.description.trim(),text].filter(Boolean).join('\n\n').slice(0,5000)})} />:<View><Text style={styles.meta}>{sw?'Unaweza kuandika bila kuingia. Ingia ikiwa unataka kutumia sauti.':'You can type without signing in. Sign in if you want to use voice.'}</Text><Button variant="quiet" label={sw?'Ingia kutumia sauti':'Sign in for voice'} onPress={()=>void saveDraftForLater().then(()=>{if(active.current)router.push({pathname:'/sign-in',params:{returnTo:'intake'}});}).catch(()=>setError(sw?'Rasimu haijahifadhiwa. Jaribu tena.':'Draft could not be saved. Try again.'))} /></View>}
      </View>
      {draft.intakeContext && <IntakeClarification inquiryId={draft.clientRequestId} context={draft.intakeContext} disabled={loading} onIssue={issueCategory=>{ if (!draft.intakeContext) return; const result=acceptSuggestedIntakeIssue(draft.intakeContext,issueCategory); if (result.applied) updateDraft({issueCategory,intakeContext:result.context}); }} onAnswer={(field,value)=>{ if (!draft.intakeContext) return; try { const nextContext=applyClarificationAnswer(draft.intakeContext,field,value); const patch: Partial<IntakeDraft>={intakeContext:nextContext}; if(field==="description")patch.description=nextContext.facts.find(f=>f.field==="description")?.value??draft.description; if(field==="incidentRegion")patch.region=nextContext.facts.find(f=>f.field==="incidentRegion")?.value??draft.region; if(field==="incidentDistrict")patch.district=nextContext.facts.find(f=>f.field==="incidentDistrict")?.value??draft.district; if(field==="desiredHelp")patch.desiredHelp=nextContext.facts.find(f=>f.field==="desiredHelp")?.value??draft.desiredHelp; updateDraft(patch); } catch {} }} />}
      <IntakeSelect label={sw?'Unahitaji msaada kwa haraka gani?':'How urgent is the help?'} value={draft.urgency} options={(['standard','urgent','immediate_safety'] as const).map(value=>({value,label:urgencyLabel(value,locale)}))} onChange={urgency=>updateDraft({urgency:urgency as IntakeDraft['urgency']})} sw={sw} disabled={loading} />
      {draft.urgency==='immediate_safety'?<View style={styles.safetyNotice}><Text style={styles.safetyText}>{sw?'Ikiwa uko hatarini sasa, tumia njia salama zaidi inayopatikana kutafuta msaada wa haraka. Ombi hili halihakikishi huduma ya dharura.':'If you are in danger now, use the safest available way to seek immediate help. This request does not guarantee an emergency response.'}</Text><Button variant="secondary" label={sw?'Tazama msaada wa usalama':'View safety support'} onPress={()=>router.push('/safety')} /></View>:null}
    </View>;
  }

  function ContextStep() {
    const districts=districtOptions(draft.region,services??[],draft.district);
    const searchRegion=draft.intakeContext?.facts.find(fact=>fact.field==='searchRegion')?.value;
    const searchDistrict=draft.intakeContext?.facts.find(fact=>fact.field==='searchDistrict')?.value;
    return <View style={styles.section}>
      <Text style={styles.label}>{sw?"Tatizo lilitokea wapi?":"Where did this happen?"}</Text>
      {(searchRegion||searchDistrict)&&(!draft.region||!draft.district)?<View style={styles.locationHint}><Text style={styles.body}>{sw?'Ulitafuta msaada eneo la':'You searched for help in'} {[searchDistrict,searchRegion].filter(Boolean).join(', ')}. {sw?'Tatizo limetokea hapo pia?':'Did the problem happen there too?'}</Text>{searchRegion&&searchDistrict?<Button variant="secondary" disabled={loading} label={sw?'Ndiyo, eneo hilo':'Yes, that area'} onPress={()=>updateDraft({region:searchRegion,district:searchDistrict})} />:null}</View>:null}
      <IntakeSelect label={sw?'Mkoa ambako tatizo limetokea':'Region where this happened'} placeholder={sw?'Chagua mkoa':'Choose region'} value={draft.region} options={regionOptions} onChange={region=>updateDraft({region,district:''})} sw={sw} disabled={loading} />
      <IntakeSelect label={sw?'Wilaya':'District'} placeholder={sw?'Chagua au andika wilaya':'Choose or enter district'} disabled={loading||!draft.region} value={draft.district} options={districts} onChange={district=>updateDraft({district})} sw={sw} allowCustom />
      {showRequestSettings?<>      <IntakeSelect label={sw?'Njia salama ya kukujibu':'Safe way to reply'} value={draft.safeContactMethod} options={(['in_app','phone','sms','email','none'] as const).map(value=>({value,label:contactLabel(value,locale)}))} disabled={loading} onChange={value => {
        const safeContactMethod = value as IntakeDraft['safeContactMethod'];
        const previousWasPhone = draft.safeContactMethod === 'phone' || draft.safeContactMethod === 'sms';
        const safeContactValue = safeContactMethod === 'email' ? profile?.email ?? ''
          : safeContactMethod === 'phone' || safeContactMethod === 'sms'
            ? (previousWasPhone ? draft.safeContactValue ?? suggestedPhone ?? '' : suggestedPhone ?? '')
            : undefined;
        updateDraft({safeContactMethod, safeContactValue});
      }} sw={sw} />
      {['phone','sms','email'].includes(draft.safeContactMethod)?<View style={{gap:8}}><Field editable={!loading} label={draft.safeContactMethod==='email'?(sw?'Barua pepe salama':'Safe email address'):(sw?'Namba salama ya simu':'Safe phone number')} value={draft.safeContactValue??''} maxLength={draft.safeContactMethod==='email'?254:40} keyboardType={draft.safeContactMethod==='email'?'email-address':'phone-pad'} autoCorrect={false} onChangeText={safeContactValue=>updateDraft({safeContactValue})} /><Text style={styles.meta}>{draft.safeContactMethod !== 'email' && suggestedPhone && draft.safeContactValue === suggestedPhone
        ? (sw ? 'Tumejaza namba yako ya mawasiliano. Unaweza kuibadilisha kwa ombi hili au kuchagua ujumbe ndani ya programu.' : 'We filled in your contact number. You can change it for this request or choose in-app messages.')
        : (sw ? 'Hakikisha ni salama kutumia mawasiliano haya. Unaweza kuchagua ujumbe ndani ya programu.' : 'Check that these details are safe to use. You can choose in-app messages.')}</Text>{draft.safeContactValue&&!validSafeContactValue(draft.safeContactMethod,draft.safeContactValue)?<Text accessibilityRole="alert" style={styles.error}>{sw?'Kagua namba au barua pepe uliyoandika.':'Check the phone number or email you entered.'}</Text>:null}</View>:null}
      <Pressable disabled={loading} accessibilityRole="button" accessibilityState={{expanded:editLanguage}} style={styles.inlineAction} onPress={()=>setEditLanguage(!editLanguage)}><Ionicons name="language-outline" size={19} color={colors.teal} /><Text style={styles.body}>{languageLabel(draft.preferredLanguage)}{draft.preferredLanguage==='other'?` · ${draft.preferredLanguageOther}`:''}</Text><Text style={styles.saadaHelpTitle}>{sw?'Badilisha':'Change'}</Text></Pressable>
      {editLanguage||draft.preferredLanguage==='other'?<View><IntakeSelect label={sw?'Lugha ya msaada':'Support language'} value={draft.preferredLanguage} options={(['sw','en','both','other'] as const).map(value=>({value,label:languageLabel(value)}))} onChange={preferredLanguage=>updateDraft({preferredLanguage:preferredLanguage as IntakeDraft['preferredLanguage']})} sw={sw} disabled={loading} />{draft.preferredLanguage==='other'?<Field editable={!loading} label={sw?'Andika lugha':'Enter language'} value={draft.preferredLanguageOther} maxLength={80} onChangeText={preferredLanguageOther=>updateDraft({preferredLanguageOther})} />:null}</View>:null}</>:<Button variant="quiet" label={sw?"Lugha na njia ya kujibu":"Language and reply preferences"} onPress={()=>setShowRequestSettings(true)}/>}

    </View>;
  }

  function AttachmentList(showUpload: boolean) {
    const remoteOnly = serverDraft?.attachments.filter(item => !evidence.some(file => file.attachmentId === item._id)) ?? [];
    return <View style={styles.attachmentList}>
      <Pressable disabled={loading} accessibilityRole="button" style={styles.inlineAction} onPress={() => void chooseEvidence()}><Ionicons name="attach-outline" size={22} color={colors.teal} /><Text style={styles.saadaHelpTitle}>{sw ? "Ongeza hati au picha" : "Attach a document or photo"}</Text></Pressable>
      {evidence.map(file => { const state = uploadState[file.uri]; const uploaded = !!file.attachmentId; return <View key={file.uri} style={styles.attachment}><View style={styles.inlineAction}><Ionicons name={uploaded ? "checkmark-circle" : state && !state.error ? "cloud-upload-outline" : "document-outline"} size={22} color={uploaded ? colors.teal : colors.burgundy} /><View style={{ flex: 1 }}><Text numberOfLines={2} style={styles.issueOptionTitle}>{file.name}</Text><Text style={styles.meta}>{Math.ceil(file.size / 1024)} KB · {uploaded ? (sw ? "Imepakiwa kwenye rasimu" : "Uploaded to draft") : state?.error ? (sw ? "Haijapakiwa · jaribu tena" : "Not uploaded · retry") : state ? `${sw ? "Inapakia" : "Uploading"} ${state.percent}%` : (sw ? "Imechaguliwa · bado haijapakiwa" : "Selected · not uploaded yet")}</Text></View>{!loading ? <Pressable style={styles.backButton} accessibilityLabel={(sw ? "Ondoa " : "Remove ") + file.name} onPress={() => uploaded ? confirmRemoveAttachment(file.attachmentId!) : updateDraft({ evidence: evidence.filter(item => item.uri !== file.uri) })}><Ionicons name="close" size={20} color={colors.inkMuted} /></Pressable> : null}</View>{state && !state.error && !uploaded ? <View style={styles.progressTrack}><View style={[styles.progress, { width: `${state.percent}%` }]} /></View> : null}{state?.error ? <Text style={styles.error}>{state.error}</Text> : null}</View>; })}
      {remoteOnly.map(file => <View key={file._id} style={styles.attachment}><View style={styles.inlineAction}><Ionicons name="checkmark-circle" size={22} color={colors.teal} /><View style={{ flex: 1 }}><Text style={styles.issueOptionTitle}>{file.name}</Text><Text style={styles.meta}>{sw ? "Imepakiwa kwenye rasimu" : "Uploaded to draft"}</Text></View>{!loading?<Pressable style={styles.backButton} accessibilityLabel={(sw?"Ondoa ":"Remove ")+file.name} onPress={()=>confirmRemoveAttachment(file._id)}><Ionicons name="close" size={20} color={colors.inkMuted}/></Pressable>:null}</View></View>)}
      {showUpload ? <><Text style={styles.meta}>{sw ? "Hadi faili 10, MB 10 kila moja. PDF, picha, Word au maandishi. Kupakia huhifadhi rasimu; hakutumi ombi." : "Up to 10 files, 10 MB each. PDF, images, Word or text. Uploading saves a draft; it does not submit your request."}</Text>{evidence.some(file => !file.attachmentId) ? <Button label={sw ? "Pakia faili kwenye rasimu" : "Upload files to draft"} loading={loading} onPress={() => Alert.alert(sw ? "Pakia kwenye rasimu?" : "Upload to draft?", sw ? "Faili na maelezo yako yatahifadhiwa kwenye akaunti yako. Ombi halitatumwa mpaka ulipitie na ukubali kutuma." : "Your files and answers will be saved to your account. Your request is not submitted until you review and consent.", [{ text: sw ? "Ghairi" : "Cancel", style: "cancel" }, { text: sw ? "Pakia" : "Upload", onPress: () => void uploadSelected() }])} /> : null}</> : null}
    </View>;
  }

  function ReviewStep() {
    const count=evidence.length+(serverDraft?.attachments.filter(item=>!evidence.some(file=>file.attachmentId===item._id)).length??0);
    const localOffices = draft.region && draft.district && draft.issueCategory && draft.urgency !== "immediate_safety"
      ? (services ?? []).filter(service =>
          service.servicePointType === "legal_aid_provider" &&
          service.region.toLowerCase() === draft.region.toLowerCase() &&
          service.district.toLowerCase() === draft.district.toLowerCase() &&
          service.issueCategories.some(issue => issue.toLowerCase() === draft.issueCategory),
        ).slice(0, 2)
      : [];
    return <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.title,{marginBottom:4}]}>{sw?'Msaada unaoweza kupata':'Your help options'}</Text>
      <Text style={styles.body} numberOfLines={3}>{draft.description}</Text>
      <Button variant="quiet" label={sw?'Hariri maelezo':'Edit your description'} onPress={()=>goStep(1)} disabled={loading} />
      {draft.intakeContext && <IntakeClarification initiallyOpen inquiryId={draft.clientRequestId} context={draft.intakeContext} disabled={loading} onIssue={issueCategory=>{ if (!draft.intakeContext) return; const result=acceptSuggestedIntakeIssue(draft.intakeContext,issueCategory); if(result.applied)updateDraft({issueCategory,intakeContext:result.context}); }}/>}
      {!draft.region || !draft.district || showRequestSettings ? ContextStep() :
        <Button variant="quiet" disabled={loading} label={[draft.district,draft.region].join(", ") + (sw?" · Badili":" · Edit")} onPress={()=>setShowRequestSettings(true)} />}
      {localOffices.length ? <View>
        <Text style={styles.label}>{sw ? "Vituo vya msaada wa kisheria katika wilaya hii" : "Legal aid centres in this district"}</Text>
        {localOffices.map(service => <Pressable key={String(service._id)} accessibilityRole="button" style={styles.inlineAction}
          onPress={() => router.push({ pathname: "/service/[id]", params: { id: String(service._id) } })}>
          <Text style={[styles.saadaHelpTitle, {flex: 1}]}>{service.name}</Text>
          <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
        </Pressable>)}
      </View> : null}
      {draft.region ? <Pressable accessibilityRole="button" style={styles.inlineAction} onPress={()=>router.push({pathname:'/find-services',params:{region:draft.region,district:draft.district,issue:draft.issueCategory}})}>
        <Ionicons name="business-outline" size={20} color={colors.teal}/><Text style={styles.saadaHelpTitle}>{sw?'Angalia wasaidizi na ofisi katika eneo hili':'Browse paralegals and offices in this area'}</Text>
      </Pressable>:null}
      {draft.sourceServiceId?<Text style={styles.body}>{sw?'Huduma uliyochagua imewekwa kwenye ombi. Huu bado si uthibitisho wa kuunganishwa.':'Your selected service is included in the request. This is not confirmation of a connection.'}</Text>:null}
      <Pressable accessibilityRole="button" accessibilityState={{expanded:moreDetails||!occurredOnIsValid}} style={styles.detailsToggle} disabled={loading} onPress={()=>setMoreDetails(!moreDetails)}><Ionicons name={moreDetails?'chevron-up':'add-outline'} size={20} color={colors.teal} /><Text style={styles.saadaHelpTitle}>{sw?'Ongeza maelezo au hati (si lazima)':'Add details or documents (optional)'}</Text>{count?<Text style={styles.meta}>{count}</Text>:null}</Pressable>
      {moreDetails||!occurredOnIsValid?<View style={{gap:16}}>
        <IntakeSelect label={sw?'Aina ya tatizo, kama unaijua':'Issue area, if you know it'} value={draft.issueCategory??'unknown'} options={[{value:'unknown',label:sw?'Sina uhakika':"I'm not sure"},{value:'other',label:sw?'Jingine':'Other'},...(['employment','land','family','safety','consumer'] as const).map(value=>({value,label:issueOptions.find(item=>item.key===value)?.[locale]??value}))]} onChange={issueCategory=>updateDraft({issueCategory:issueCategory==='unknown'?undefined:issueCategory as IntakeDraft['issueCategory'],issueDetail:undefined})} sw={sw} disabled={loading} />
        <Text style={styles.label}>{sw?'Msaada unaotarajia':'Help you would like'}</Text><TextInput accessibilityLabel={sw?'Msaada unaotarajia':'Help you would like'} editable={!loading} multiline textAlignVertical="top" style={[styles.textArea,{minHeight:96}]} value={draft.desiredHelp} onChangeText={desiredHelp=>updateDraft({desiredHelp})} maxLength={1000} />
        <IntakeDate value={draft.occurredOn} onChange={occurredOn=>{if(!loading)updateDraft({occurredOn});}} sw={sw} />
        {!occurredOnIsValid?<Text accessibilityRole="alert" style={styles.error}>{sw?'Kagua tarehe ya tukio, au iondoe ikiwa huikumbuki.':'Check the event date, or clear it if you do not remember.'}</Text>:null}
        <Field editable={!loading} maxLength={1000} label={sw?'Mtu au taasisi iliyohusika (si lazima)':'Person or organisation involved (optional)'} value={draft.involvedParties} onChangeText={involvedParties=>updateDraft({involvedParties})} />
        {AttachmentList(true)}
      </View>:count?<Text style={styles.meta}>{sw?`Faili ${count} ulizochagua zimo kwenye ombi. Kagua kabla ya kutuma.`:`Your ${count} selected file(s) are included. Review them before sending.`}</Text>:null}
      {!routineRoutingEnabled?<View style={styles.journeyNotice}>
        <Text style={styles.label}>{sw?'Ombi lako linaenda wapi?':'Where does your request go?'}</Text>
        <Text style={styles.body}>{sw?'Kwa sasa maombi yanaenda kwenye kikasha cha timu ya LSF. Kuunganisha moja kwa moja na msaidizi bado hakujawashwa. Unaweza pia kutumia Tafuta msaada kuona mawasiliano yaliyotangazwa.':'Requests currently go to the LSF team inbox. Direct matching with a helper is not enabled yet. You can also use Find Help to see published contacts.'}</Text>
      </View>:null}
      {routineRoutingEnabled&&isSignedIn&&nativeDraftReady(draft)?<View style={{gap:12}}>
        <NearbySearch compact origin={nearOrigin} onChange={point=>setNearOrigin(point)} sw={sw}/>
        {routingRequestId?<ProviderChoice locale={locale} choices={choices} selected={selectedHelper} onSelect={selectHelper} consent={sharingConsent} onConsent={changeSharingConsent} disabled={loading}/>:loading||pendingRoutingReview?<BrandLoading compact text={pendingRoutingReview?(sw?'Inaandaa utafutaji…':'Preparing your search…'):(sw?'Tunatafuta msaidizi anayefaa…':'Searching for a suitable helper…')}/>:<View><Text style={styles.body}>{sw?'Tutatafuta wasaidizi wanaofaa kwa maelezo na eneo ulilothibitisha. Rasimu haitatumwa bila ruhusa yako.':'We search using your confirmed details and location. Your draft is not sent without your permission.'}</Text><Button variant="secondary" label={sw?'Tafuta wasaidizi wanaofaa':'Find suitable helpers'} disabled={serverConflict||serverDraft===undefined} onPress={()=>void prepareRouting()}/></View>}
        {choices&&['offer_pending','assistance_active','staff_assistance'].includes(choices.outcome)&&routingRequestId?<Button variant="secondary" label={sw?'Fuatilia ombi langu':'Track my request'} onPress={()=>router.push({pathname:'/request/[id]',params:{id:routingRequestId}})}/>:null}
      </View>:null}
      {nativeDraftReady(draft)?<Pressable disabled={loading} accessibilityRole="checkbox" accessibilityState={{checked:consentAccepted}} aria-checked={consentAccepted} onPress={()=>{if(!consentAccepted){try{updateDraft(reviewNativeDraft(draft));setConsentAccepted(true);}catch{setError(sw?'Kagua taarifa zinazokosekana kabla ya kutuma.':'Review the missing details before sending.');}}else setConsentAccepted(false);}} style={styles.confirmCheck}>
        <Ionicons name={consentAccepted?'checkbox':'square-outline'} size={24} color={colors.burgundy} /><Text style={styles.confirmCheckText}>{sw?'Nimekagua taarifa hizi. Nakubali LSF kuzitumia kunijibu kwa njia niliyochagua. Kushiriki na huduma nyingine kutahitaji ruhusa yangu tofauti.':'I have checked these details. LSF may use them to reply through my chosen safe channel. Sharing with another service needs my separate permission.'}</Text>
      </Pressable>:null}
      <Pressable accessibilityRole="link" style={styles.inlineAction} onPress={()=>router.push('/privacy-security')}><Ionicons name="lock-closed-outline" size={17} color={colors.teal} /><Text style={styles.meta}>{sw?'Faragha yako':'Your privacy'}</Text></Pressable>
    </View>;
  }
}


function urgencyLabel(urgency: "standard" | "urgent" | "immediate_safety", locale: "sw" | "en") {
  const labels = {
    sw: { standard: "Kawaida", urgent: "Haraka", immediate_safety: "Hatari sasa" },
    en: { standard: "Standard", urgent: "Urgent", immediate_safety: "Safety now" },
  };
  return labels[locale][urgency];
}

function languageLabel(language: "sw" | "en" | "both" | "other", otherLanguage = "") {
  if (language === "other" && otherLanguage.trim()) return otherLanguage.trim();
  const labels = {
    sw: "Kiswahili",
    en: "English",
    both: "Kiswahili + English",
    other: "Other",
  };
  return labels[language];
}

function contactLabel(method: "in_app" | "phone" | "sms" | "email" | "none", locale: "sw" | "en") {
  const labels = {
    sw: { in_app: "Ujumbe ndani ya programu", phone: "Simu", sms: "Ujumbe mfupi (SMS)", email: "Barua pepe", none: "Usiwasiliane nami" },
    en: { in_app: "Messages in the app", phone: "Phone call", sms: "Text message (SMS)", email: "Email", none: "Do not contact me" },
  };
  return labels[locale][method];
}

function Field({ label, value, onChangeText, autoCorrect, editable=true, maxLength=100, keyboardType='default' }: { label: string; value: string; onChangeText: (value: string) => void; autoCorrect?: boolean; editable?:boolean; maxLength?:number; keyboardType?:'default'|'email-address'|'phone-pad' }) {
  return <View><Text style={styles.label}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChangeText} editable={editable} autoCorrect={autoCorrect} keyboardType={keyboardType} autoCapitalize={keyboardType==='email-address'?'none':'sentences'} style={styles.input} maxLength={maxLength} /></View>;
}

const styles = StyleSheet.create({
  backButton: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  intro: { gap: 14 }, introTop: { flexDirection: "row", alignItems: "center", gap: 12 },
  illustration: { width: 104, height: 104, overflow: "hidden" },
  inlineAction: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48 },
  attachmentList: { gap: 12 },
  progressTrack: { height: 4, borderRadius: radius.pill, backgroundColor: colors.line, marginTop: spacing.lg },
  progress: { height: 4, borderRadius: radius.pill, backgroundColor: colors.burgundy },
  attachment: { backgroundColor: "#F3F5F4", padding: 14, borderRadius: 8, gap: 8 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingTop: spacing.md },
  step: { fontFamily: type.semibold, fontWeight: "600", color: colors.burgundy, fontSize: 15 },
  section: { marginTop: spacing.xl, gap: spacing.lg },
  locationHint: { gap:12,padding:16,borderRadius:12,backgroundColor:'#EEF5F3' },
  detailsToggle: { minHeight:48,flexDirection:'row',alignItems:'center',gap:10,paddingVertical:8,borderTopWidth:StyleSheet.hairlineWidth,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:colors.line },
  stepSymbol: { width: 54, height: 54, borderRadius: 19, backgroundColor: colors.burgundy, alignItems: "center", justifyContent: "center" },
  title: { ...typography.pageTitle, fontSize:26,lineHeight:34,letterSpacing: 0 },
  body: { fontFamily: type.regular, color: colors.inkMuted, fontSize: 15, lineHeight: 22 },
  textArea: { minHeight: 180, borderRadius: 8, backgroundColor: "#F3F5F4", padding: spacing.lg, fontFamily: type.regular, color: colors.charcoal, fontSize: 16, lineHeight: 25 },
  counter: { fontFamily: type.regular, color: colors.inkMuted, fontSize: 13, textAlign: "right", marginTop: -spacing.md },
  privacy: { flexDirection: "row", gap: spacing.sm, alignItems: "flex-start", paddingVertical: spacing.md },
  privacyText: { flex: 1, fontFamily: type.regular, color: colors.charcoal, fontSize: 13, lineHeight: 18 },
  label: { fontFamily: type.medium, fontWeight: "500", color: colors.charcoal, fontSize: 13, marginBottom: spacing.sm },
  input: { minHeight: 52, borderRadius: radius.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, paddingHorizontal: spacing.lg, fontFamily: type.regular, color: colors.charcoal },
  choice: { minHeight: 88, flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.lg, borderRadius: 8, backgroundColor: "#F5F7F6" },
  choiceSelected: { backgroundColor: "#EDF4F2" },
  choiceDanger: { backgroundColor: "#FCF0ED" },
  choiceText: { fontFamily: type.medium, color: colors.charcoal, fontSize: 15, lineHeight: 23 },
  issueList: { gap: 0 },
  issueOption: { minHeight: 88, flexDirection: "row", alignItems: "center", gap: spacing.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, paddingVertical: 17, paddingHorizontal: 4 },
  issueOptionSelected: { borderBottomColor: colors.burgundy },
  issueOptionIcon: { width: 36, height: 44, alignItems: "center", justifyContent: "center" },
  issueOptionIconSelected: { backgroundColor: "rgba(255,255,255,0.16)" },
  issueOptionCopy: { flex: 1 },
  issueOptionTitle: { ...typography.itemTitle },
  issueOptionTitleSelected: { color: colors.surface },
  issueOptionBody: { marginTop: 4, fontFamily: type.regular, color: colors.inkMuted, fontSize: 13, lineHeight: 20 },
  issueOptionBodySelected: { color: "#F8DCE6" },
  saadaHelp: { minHeight: 72, flexDirection: "row", alignItems: "center", gap: spacing.md, borderRadius: 8, backgroundColor: "#F0F6F5", padding: spacing.md },
  saadaHelpTitle: { fontFamily: type.bold, color: colors.teal, fontSize: 14 },
  saadaHelpBody: { marginTop: 2, fontFamily: type.regular, color: colors.inkMuted, fontSize: 12, lineHeight: 17 },
  uploadCard: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: colors.softPink, borderWidth: 1, borderColor: "#E8B8CC" },
  meta: { fontFamily: type.regular, color: colors.inkMuted, fontSize: 12 },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: spacing.sm },
  chip: { borderRadius: radius.pill, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  chipSelected: { borderColor: colors.burgundy, backgroundColor: colors.softPink },
  chipText: { fontFamily: type.medium, fontWeight: "500", color: colors.inkMuted, fontSize: 13 },
  chipTextSelected: { color: colors.burgundy },
  safetyNotice: { flexDirection: "row", gap: spacing.md, padding: spacing.lg, borderRadius: radius.md, backgroundColor: "#FDEDEC" },
  safetyText: { flex: 1, fontFamily: type.regular, color: colors.charcoal, fontSize: 13, lineHeight: 20 },
  review: { gap: 4, paddingVertical: 4 },
  editReviewText: { fontFamily: type.bold, color: colors.burgundy, fontSize: 12 },
  urgencyRow: { flexDirection: "row", gap: spacing.sm },
  urgencyChip: { flex: 1, minHeight: 42, borderRadius: radius.pill, backgroundColor: colors.softPink, alignItems: "center", justifyContent: "center" },
  urgencyChipActive: { backgroundColor: colors.burgundy },
  urgencyText: { fontFamily: type.bold, fontWeight: "700", color: colors.burgundy, fontSize: 13 },
  urgencyTextActive: { color: colors.surface },
  confirmCheck: { flexDirection: "row", alignItems: "flex-start", gap: spacing.sm, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: spacing.md },
  confirmCheckText: { flex: 1, fontFamily: type.regular, color: colors.charcoal, fontSize: 13, lineHeight: 18 },
  consent: { flexDirection: "row", gap: spacing.sm, padding: spacing.md, borderRadius: radius.md, backgroundColor: "#F7F5F6", alignItems: "center" },
  consentText: { flex: 1, fontFamily: type.regular, color: colors.inkMuted, fontSize: 13, lineHeight: 18 },
  restoreCard: { marginTop: spacing.xl, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: "#E8B8CC", backgroundColor: colors.softPink, padding: spacing.md },
  restoreText: { fontFamily: type.bold, fontWeight: "700", color: colors.burgundy, fontSize: 13 },
  notice: { fontFamily: type.medium, fontWeight: "500", color: colors.success, marginTop: spacing.lg, textAlign: "center" },
  actions: { gap: spacing.xs },
  saveLater: { minHeight: 48, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" },
  error: { fontFamily: type.regular, color: colors.danger, marginTop: spacing.lg },
  fieldError: { marginTop: -spacing.md, fontFamily: type.regular, color: colors.danger, fontSize: 12, lineHeight: 17 },
  confirmScreen: { justifyContent: "center", paddingTop: spacing.xxl },
  journeyNotice: { gap:8, padding:16, borderRadius:14, backgroundColor:"#F2F7F6" },
  successCard: { alignItems: "center", gap: 24, paddingVertical: 32 },
  confettiRow: { flexDirection: "row", gap: spacing.lg, height: 16 },
  confettiDot: { color: colors.orange, fontSize: 26, lineHeight: 19 },
  confettiDotAlt: { color: colors.teal, fontSize: 26, lineHeight: 19 },
  successIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.teal, alignItems: "center", justifyContent: "center" },
  successTitle: { fontFamily: type.semibold, color: colors.charcoal, fontSize: 28, lineHeight: 36, textAlign: "center" },
  successBody: { fontFamily: type.regular, color: colors.inkMuted, fontSize: 16, lineHeight: 25, textAlign: "center" },
  requestNumberCard: { alignSelf: "stretch", borderRadius: 8, backgroundColor: "#F3F5F4", padding: spacing.lg, alignItems: "center", gap: spacing.xs },
  requestNumberLabel: { fontFamily: type.medium, fontWeight: "500", color: colors.inkMuted, fontSize: 13 },
  requestNumber: { fontFamily: type.bold, fontWeight: "700", color: colors.burgundy, fontSize: 18 },
});

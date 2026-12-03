import { suggestedContactPhone } from "../../shared/contactPreferences";
import { verifiedAccountPhone } from "../../shared/tanzaniaPhone";
import { acceptWebIssueSuggestion } from "@/lib/webIntakeDraft";
import { applyClarificationAnswer } from "../../shared/intakeClarification";
import { IntakeClarification } from "@/components/haki-yangu/IntakeClarification";
import NearbySearch, { type SearchPoint } from "@/components/location/NearbySearch";
import BrandLoading from "@/components/shared/BrandLoading";
import { usePlainError } from "@/i18n/usePlainError";
import { useLanguage } from "@/providers/LanguageProvider";
import { useCopy } from "@/i18n/useCopy";
import { useEffect, useRef, useState } from "react";
import { useAuth, useUser } from "@clerk/clerk-react";
import { useMutation, useQuery } from "convex/react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import Layout from "@/components/layout/Layout";
import Container from "@/components/shared/Container";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import {
  decodeWebDraft,
  newWebDraft,
  reviewWebDraft,
  updateWebDraft,
  webDraftKey,
  webDraftReady,
  type WebIntakeDraft as Draft,
  type Issue,
  type Urgency,
  type Contact,
} from "@/lib/webIntakeDraft";
import { regionOptions, districtOptions } from "../../mobile/src/regionOptions";
import { validSafeContactValue } from "../../shared/helpIntakeContract";
import { ArrowLeft, Check, ShieldCheck } from "lucide-react";
import ProviderChoice, {
  routingSupportOutcome,
  type HelpProviderCandidate,
} from "@/components/haki-yangu/ProviderChoice";
import { routineRoutingEnabled } from "@/lib/routingFeature";
import RoutingRequestPanel from "@/components/haki-yangu/RoutingRequestPanel";
const MAX_FILE = 10 * 1024 * 1024;
const allowedTypes = new Set(["application/pdf", "image/jpeg", "image/png"]);

export default function RequestHelp() {
  const c = useCopy();
  const { isLoaded, userId } = useAuth();
  if (!isLoaded)
    return (
      <Layout>
        <Container>
          <BrandLoading compact text={c("Loading your account…")} />
        </Container>
      </Layout>
    );
  return <RequestHelpForm key={userId ?? "guest"} owner={userId ?? null} />;
}
function RequestHelpForm({ owner }: { owner: string | null }) {
  const readError = usePlainError();
  const c = useCopy();
  const { locale, setLocale } = useLanguage();
  const [params] = useSearchParams();
  const { isSignedIn } = useAuth();
  const { user } = useUser();
  const accountPhone = verifiedAccountPhone(user);
  const [draft, setDraft] = useState<Draft>(() => newWebDraft(params, locale));
  const [hasSaved, setHasSaved] = useState(() => {
    try {
      return !!sessionStorage.getItem(webDraftKey(owner));
    } catch {
      return false;
    }
  });
  const [hasGuest, setHasGuest] = useState(() => {
    try {
      return !!owner && !!sessionStorage.getItem(webDraftKey(null));
    } catch {
      return false;
    }
  });
  const [notice, setNotice] = useState("");
  const [consent, setConsent] = useState(false);
  const lock = useRef(false);
  const [recordId, setRecordId] = useState("");
  const [routingRequestId, setRoutingRequestId] =
    useState<Id<"legal_help_requests"> | null>(null);
  const [selectedHelper, setSelectedHelper] =
    useState<HelpProviderCandidate | null>(null);
  const [sharingConsent, setSharingConsent] = useState(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  function ensureActive() {
    if (!active.current) throw new Error("Request screen is no longer active.");
  }
  const offerAttempt = useRef<Parameters<typeof offerToProvider>[0] | null>(
    null,
  );
  const supportAttempt = useRef<Parameters<typeof sendForSupport>[0] | null>(
    null,
  );
  function invalidateRouting() {
    setRoutingRequestId(null);
    setSelectedHelper(null);
    setSharingConsent(false);
    offerAttempt.current = null;
    supportAttempt.current = null;
  }
  const sw = locale === "sw";
  useEffect(() => {
    setDraft((current) =>
      current.locale === locale ? current : updateWebDraft(current, { locale }),
    );
    setConsent(false);
    invalidateRouting();
  }, [locale]);
  const t = (swText: string, enText: string) => (sw ? swText : enText);
  function persist() {
    setError("");
    setNotice("");
    try {
      sessionStorage.setItem(
        webDraftKey(owner),
        JSON.stringify({ owner, draft }),
      );
      setHasSaved(true);
      setNotice(
        t(
          "Rasimu imehifadhiwa kwenye kichupo hiki. Faili lazima lichaguliwe tena ukirudi.",
          "Draft saved in this browser tab. Select your file again when you return.",
        ),
      );
      return true;
    } catch {
      setError(
        t(
          "Rasimu haijahifadhiwa. Endelea kwenye kichupo hiki.",
          "Draft could not be saved. Continue in this tab.",
        ),
      );
      return false;
    }
  }
  function restore(guest = false) {
    setError("");
    setNotice("");
    try {
      const sourceOwner = guest ? null : owner;
      const raw = sessionStorage.getItem(webDraftKey(sourceOwner));
      if (!raw) return;
      let restored = decodeWebDraft(raw, sourceOwner);
      if (guest) {
        restored = {
          ...restored,
          id: newWebDraft(params).id,
          serverVersion: undefined,
        };
        sessionStorage.setItem(
          webDraftKey(owner),
          JSON.stringify({ owner, draft: restored }),
        );
        sessionStorage.removeItem(webDraftKey(null));
        setHasGuest(false);
        setHasSaved(true);
      }
      invalidateRouting();
      setDraft(restored);
      setLocale(restored.locale);
      setConsent(false);
      setStep(
        restored.context &&
          restored.context.reviewedRevision === restored.context.revision &&
          webDraftReady(restored)
          ? "review"
          : "write",
      );
      setNotice(
        restored.locale === "sw"
          ? "Rasimu imerejeshwa. Kagua taarifa kabla ya kutuma."
          : "Draft restored. Review the details before sending.",
      );
    } catch {
      setError(
        t(
          "Rasimu haijarejeshwa. Unaweza kuendelea na ombi jipya.",
          "Draft could not be restored. You can continue with a new request.",
        ),
      );
    }
  }
  const [file, setFile] = useState<File | null>(null);
  const uploadedFile = useRef<{
    file: File;
    requestId: string;
    storageId: Id<"_storage">;
  } | null>(null);
  const [attachmentRecorded, setAttachmentRecorded] = useState(false);
  const [cleanupFailed, setCleanupFailed] = useState(false);
  const [step, setStep] = useState<"write" | "context" | "review" | "done">(
    "write",
  );
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus({ preventScroll: true });
    headingRef.current?.scrollIntoView({ block: "start" });
  }, [step]);
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const existing = useQuery(
    api.legalHelp.getDraft,
    isSignedIn ? { clientRequestId: draft.id } : "skip",
  );
  const profile = useQuery(api.users.current, isSignedIn ? {} : "skip");
  const contactPreference = useQuery(api.users.contactPreference, isSignedIn && !!profile ? {} : "skip");
  const suggestedPhone = suggestedContactPhone(contactPreference, accountPhone);
  const saveDraft = useMutation(api.legalHelp.saveDraft);
  const generateUploadUrl = useMutation(
    api.legalHelp.generateAttachmentUploadUrl,
  );
  const attach = useMutation(api.legalHelp.attachToDraft);
  const removeAttachment=useMutation(api.legalHelp.removeDraftAttachment);
  const submit = useMutation(api.legalHelp.submit);
  const recordJourney = useMutation(api.journeyAnalytics.record);
  const offerToProvider = useMutation(api.helpRouting.confirmAndOffer);
  const sendForSupport = useMutation(api.helpRouting.submitForSupport);
  const [nearOrigin, setNearOrigin] = useState<SearchPoint | undefined>();
  const choices = useQuery(
    api.helpRouting.candidates,
    routineRoutingEnabled && isSignedIn && routingRequestId
      ? {
          requestId: routingRequestId,
          ...(nearOrigin
            ? {
                origin: {
                  latitude: nearOrigin.latitude,
                  longitude: nearOrigin.longitude,
                },
              }
            : {}),
        }
      : "skip",
  );
  const chosen = choices?.candidates.find(
    (candidate) =>
      candidate.profileId === selectedHelper?.profileId &&
      candidate.scopeVersion === selectedHelper.scopeVersion,
  );
  function selectHelper(candidate: HelpProviderCandidate) {
    setSelectedHelper(candidate);
    setSharingConsent(false);
    offerAttempt.current = null;
    supportAttempt.current = null;
  }
  async function saveSnapshot(snapshot: Draft) {
    ensureActive();
    const saved = await saveDraft({
      clientRequestId: snapshot.id,
      expectedVersion: snapshot.serverVersion,
      locale: snapshot.locale,
      intakeVersion: snapshot.intakeVersion,
      intakeContext: snapshot.context,
      description: snapshot.story.trim(),
      issueCategory: snapshot.issue,
      region: snapshot.region.trim(),
      district: snapshot.district.trim(),
      desiredHelp: snapshot.desiredHelp.trim(),
      safeContactMethod: snapshot.contact,
      safeContactValue: snapshot.safeContactValue,
      preferredLanguage: snapshot.locale,
      urgency: snapshot.urgency,
      hasDocuments: Boolean(
        file || attachmentRecorded || existing?.attachments.length,
      ),
      sourceServiceId: snapshot.sourceServiceId as
        | Id<"justice_services">
        | undefined,
    });
    ensureActive();
    setDraft((current) => ({ ...current, serverVersion: saved.version }));
    return saved;
  }
  async function review() {
    if (
      !webDraftReady({ ...draft, intakeVersion: 2 }) ||
      busy ||
      lock.current ||
      serverConflict ||
      (routineRoutingEnabled && isSignedIn && existing === undefined)
    )
      return;
    const reviewed = reviewWebDraft(draft);
    invalidateRouting();
    setDraft(reviewed);
    setConsent(false);
    setStep("review");
    setError("");
    void recordJourney({ surface: "web", step: "request_review" }).catch(
      () => undefined,
    );
    if (!routineRoutingEnabled || !isSignedIn) return;
    lock.current = true;
    setBusy(true);
    try {
      const saved = await saveSnapshot(reviewed);
      if (saved.status === "draft") setRoutingRequestId(saved.requestId);
      else if (saved.status === "withdrawn")
        throw new Error("This request was withdrawn.");
      else confirmSubmission(saved.publicId, saved.requestId);
    } catch (caught) {
      if (active.current)
        setError(
          readError(
            caught,
            "Could not prepare matching. Your request has not been sent.",
          ),
        );
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }
  function update(
    partial: Partial<Omit<Draft, "id" | "intakeVersion" | "context">>,
  ) {
    invalidateRouting();
    setDraft((current) => updateWebDraft(current, partial));
    setConsent(false);
    setNotice("");
  }
  const serverConflict =
    !!existing &&
    existing.request.status === "draft" &&
    draft.serverVersion !== existing.request.version;
  function loadServerDraft() {
    if (!existing || existing.request.status !== "draft") return;
    if (
      !window.confirm(
        t(
          "Hii itabadilisha maandishi yaliyo kwenye fomu kwa rasimu iliyohifadhiwa. Ungependa kuendelea?",
          "Replace the text currently in this form with the saved draft?",
        ),
      )
    )
      return;
    const row = existing.request;
    const restored: Draft = {
      id: row.clientRequestId,
      story: row.description ?? "",
      issue:
        row.issueCategory ?? (row.intakeVersion === 2 ? undefined : "other"),
      region: row.region ?? "",
      district: row.district ?? "",
      desiredHelp: row.desiredHelp ?? "",
      urgency: row.urgency ?? "standard",
      contact: row.safeContactMethod ?? "in_app",
      locale: row.locale,
      sourceServiceId: row.sourceServiceId,
      intakeVersion: row.intakeVersion,
      context: row.intakeContext,
      safeContactValue: row.safeContactValue,
      serverVersion: row.version,
    };
    invalidateRouting();
    setDraft(restored);
    setLocale(restored.locale);
    setConsent(false);
    setStep("context");
    setNotice(
      t(
        "Rasimu iliyohifadhiwa imefunguliwa. Kagua kabla ya kutuma.",
        "Saved draft loaded. Review it before sending.",
      ),
    );
  }
  function chooseFile(next: File | null) {
    setSharingConsent(false);
    offerAttempt.current = null;
    supportAttempt.current = null;
    setError("");
    setConsent(false);
    if (!next) {
      setFile(null);
      return;
    }
    if (!allowedTypes.has(next.type) || next.size < 1 || next.size > MAX_FILE) {
      setError(
        t(
          "Chagua PDF, JPG au PNG lisilozidi MB 10.",
          "Choose a PDF, JPG or PNG file up to 10 MB.",
        ),
      );
      return;
    }
    setFile(next);
  }
  async function removeRemoteAttachment(attachmentId:Id<'request_attachments'>){
    if(busy||lock.current||!existing||existing.request.status!=='draft'||serverConflict)return;
    lock.current=true;setBusy(true);setError('');setConsent(false);setSharingConsent(false);offerAttempt.current=null;supportAttempt.current=null;
    try {const result=await removeAttachment({requestId:existing.request._id,attachmentId,expectedVersion:draft.serverVersion??existing.request.version});ensureActive();setDraft(current=>({...current,serverVersion:result.version}));setFile(null);setAttachmentRecorded(false);uploadedFile.current=null;}
    catch(caught){if(active.current)setError(readError(caught,'Could not confirm file removal. Open the saved draft before retrying.'));}
    finally{lock.current=false;if(active.current)setBusy(false);}
  }
  function confirmSubmission(publicId: string, requestId: string) {
    ensureActive();
    setReference(publicId);
    setRecordId(requestId);
    setStep("done");
    try {
      sessionStorage.removeItem(webDraftKey(owner));
      setHasSaved(false);
      setCleanupFailed(false);
    } catch {
      setCleanupFailed(true);
    }
  }
  async function send() {
    if (
      !active.current ||
      step !== "review" ||
      lock.current ||
      busy ||
      !isSignedIn ||
      existing === undefined ||
      !consent ||
      !webDraftReady(draft) ||
      serverConflict
    )
      return;
    if (
      routineRoutingEnabled &&
      !(chosen && sharingConsent) &&
      !routingSupportOutcome(choices?.outcome)
    )
      return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      if (routineRoutingEnabled && offerAttempt.current) {
        const result = await offerToProvider(offerAttempt.current);
        ensureActive();
        confirmSubmission(
          existing?.request.publicId ?? "",
          offerAttempt.current.requestId,
        );
        return;
      }
      if (routineRoutingEnabled && supportAttempt.current) {
        const result = await sendForSupport(supportAttempt.current);
        ensureActive();
        confirmSubmission(result.publicId, result.requestId);
        return;
      }
      const saved = await saveSnapshot(draft);
      if (saved.status === "withdrawn")
        throw new Error(
          "This request was withdrawn. Check your requests before starting a new one.",
        );
      if (saved.status !== "draft") {
        confirmSubmission(saved.publicId, saved.requestId);
        return;
      }
      let expectedVersion = saved.version;
      setDraft((current) => ({ ...current, serverVersion: saved.version }));
      if (file && !attachmentRecorded && !existing?.attachments.length) {
        let storageId =
          uploadedFile.current?.file === file &&
          uploadedFile.current.requestId === saved.requestId
            ? uploadedFile.current.storageId
            : undefined;
        if (!storageId) {
          const uploadUrl = await generateUploadUrl({});
          ensureActive();
          const response = await fetch(uploadUrl, {
            method: "POST",
            headers: { "Content-Type": file.type },
            body: file,
          });
          ensureActive();
          if (!response.ok)
            throw new Error(
              "Evidence upload failed. Your request has not been sent. Please try again.",
            );
          storageId = ((await response.json()) as { storageId: Id<"_storage"> })
            .storageId;
          ensureActive();
          uploadedFile.current = {
            file,
            requestId: saved.requestId,
            storageId,
          };
        }
        ensureActive();
        const attached = await attach({
          requestId: saved.requestId,
          storageId,
          name: file.name,
          type: file.type,
          size: file.size,
        });
        ensureActive();
        setAttachmentRecorded(true);
        expectedVersion = attached.version;
        setDraft((current) => ({
          ...current,
          serverVersion: attached.version,
        }));
      }
      ensureActive();
      if (routineRoutingEnabled) {
        if (chosen && sharingConsent) {
          offerAttempt.current = {
            requestId: saved.requestId,
            expectedVersion,
            contextRevision: draft.context!.revision,
            profileId: chosen.profileId,
            scopeVersion: chosen.scopeVersion,
            clientActionId: `route-${crypto.randomUUID()}`,
            disclosureVersion: "provider-sharing-v1",
          };
          await offerToProvider(offerAttempt.current);
          ensureActive();
          confirmSubmission(saved.publicId, saved.requestId);
        } else if (routingSupportOutcome(choices?.outcome)) {
          supportAttempt.current = {
            requestId: saved.requestId,
            expectedVersion,
            contextRevision: draft.context!.revision,
            clientActionId: `support-${crypto.randomUUID()}`,
            askForHuman: true,
          };
          const result = await sendForSupport(supportAttempt.current);
          ensureActive();
          confirmSubmission(result.publicId, saved.requestId);
        }
      } else {
        const result = await submit({
          requestId: saved.requestId,
          expectedVersion,
          consentVersion:
            draft.intakeVersion === 2 ? "service-v2" : "service-v1",
        });
        ensureActive();
        confirmSubmission(result.publicId, saved.requestId);
      }
    } catch (caught) {
      if (active.current)
        setError(
          readError(
            caught,
            "We could not confirm the request. Check your requests before retrying.",
          ),
        );
    } finally {
      lock.current = false;
      if (active.current) setBusy(false);
    }
  }
  const issueLabels: Record<Issue, string> = {
    employment: t("Ajira", "Employment"),
    land: t("Ardhi na nyumba", "Land and housing"),
    family: t("Familia", "Family"),
    safety: t("Usalama", "Safety"),
    consumer: t("Bidhaa na huduma", "Goods and services"),
    other: t("Msaada mwingine", "Other help"),
  };
  const contactLabels: Record<Contact, string> = {
    in_app: t("Ndani ya programu au tovuti", "In the app or website"),
    phone: t("Simu", "Phone"),
    sms: "SMS",
    email: t("Barua pepe", "Email"),
    none: t("Usiwasiliane nami kwa sasa", "Do not contact me for now"),
  };
  const urgencyLabels: Record<Urgency, string> = {
    standard: t("Kawaida", "Standard"),
    urgent: t("Haraka", "Urgent"),
    immediate_safety: t(
      "Wasiwasi wa usalama wa sasa",
      "Immediate safety concern",
    ),
  };
  const districts = districtOptions(draft.region, [], draft.district);
  const stageNumber = step === "write" ? 1 : step === "context" ? 2 : 3;
  const searchRegion = draft.context?.facts.find(
    (fact) => fact.field === "searchRegion",
  )?.value;
  const searchDistrict = draft.context?.facts.find(
    (fact) => fact.field === "searchDistrict",
  )?.value;
  return (
    <Layout hideAssistant>
      <section className="bg-[#FAF5F3] py-7 sm:py-10">
        <Container>
          <div className="mx-auto max-w-2xl" lang={sw ? "sw" : "en"}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Link
                className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-primary"
                to="/legal-help"
              >
                <ArrowLeft size={17} aria-hidden="true" />
                {t("Pata msaada", "Get help")}
              </Link>
            </div>
            <h1
              ref={headingRef}
              tabIndex={-1}
              className="mt-5 scroll-mt-28 text-2xl font-semibold leading-tight text-[#241820]"
            >
              {step === "write"
                ? t("Tuambie kilichotokea.", "Tell us what happened.")
                : step === "context"
                  ? t(
                      "Mahali na mawasiliano salama.",
                      "Location and safe contact.",
                    )
                  : step === "review"
                    ? t("Kagua ombi lako.", "Review your request.")
                    : t("Ombi limepokelewa.", "Request received.")}
            </h1>
            {step !== "done" && (
              <ol
                aria-label={t("Hatua za ombi", "Request stages")}
                className="mt-5 grid grid-cols-3 gap-2 text-sm"
              >
                {[
                  t("Eleza", "Explain"),
                  t("Thibitisha", "Confirm"),
                  t("Kagua", "Review"),
                ].map((label, index) => (
                  <li
                    key={index}
                    aria-current={
                      stageNumber === index + 1 ? "step" : undefined
                    }
                    className={`border-b-2 pb-2 ${stageNumber === index + 1 ? "border-primary font-semibold text-primary" : "border-[#E6DDE2] text-[#776B72]"}`}
                  >
                    {index + 1}. {label}
                  </li>
                ))}
              </ol>
            )}
            {step === "done" ? (
              <section className="mt-6 space-y-5 rounded-2xl border border-[#E8E0E4] bg-white p-6">
                <Check className="h-8 w-8 text-[#238C8C]" aria-hidden="true" />
                <p>
                  {t("Namba ya ombi", "Request reference")}:{" "}
                  <strong className="break-all">{reference}</strong>
                </p>
                <p className="text-sm leading-6 text-[#686168]">
                  {t(
                    "Unaweza kufuatilia ombi lako na hatua inayofuata. Kupokelewa kwa ombi hakumaanishi kwamba msaidizi amelikubali.",
                    "You can track your request and its next step. Receipt of the request does not mean a helper has accepted it.",
                  )}
                </p>
                {recordId && (
                  <RoutingRequestPanel
                    requestId={recordId as Id<"legal_help_requests">}
                  />
                )}
                {cleanupFailed && (
                  <p
                    role="alert"
                    className="rounded-xl bg-amber-50 p-4 text-sm"
                  >
                    {t(
                      "Ombi limetumwa, lakini nakala ya rasimu haijaondolewa kwenye kichupo hiki.",
                      "Your request was sent, but the draft copy could not be cleared from this tab.",
                    )}
                  </p>
                )}
                <div className="flex flex-wrap gap-3">
                  <Button asChild>
                    <Link
                      to={
                        recordId
                          ? `/dashboard/user/requests/${encodeURIComponent(recordId)}`
                          : "/dashboard/user"
                      }
                    >
                      {t("Fuatilia ombi", "Track request")}
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link to="/find-help">
                      {t("Tafuta huduma", "Find services")}
                    </Link>
                  </Button>
                </div>
              </section>
            ) : (
              <>
                {(hasSaved || hasGuest) && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {hasSaved && (
                      <Button variant="outline" onClick={() => restore()}>
                        {t(
                          "Endelea na rasimu iliyohifadhiwa",
                          "Resume saved draft",
                        )}
                      </Button>
                    )}
                    {hasGuest && (
                      <Button variant="outline" onClick={() => restore(true)}>
                        {t(
                          "Endelea na rasimu ya kabla ya kuingia",
                          "Resume draft from before sign-in",
                        )}
                      </Button>
                    )}
                  </div>
                )}
                <section
                  aria-busy={busy}
                  className="mt-5 rounded-2xl border border-[#E8E0E4] bg-white p-5 sm:p-7"
                >
                  <fieldset disabled={busy} className="min-w-0 space-y-5">
                    <legend className="sr-only">
                      {step === "write"
                        ? t("Eleza tatizo", "Explain the problem")
                        : step === "context"
                          ? t("Thibitisha taarifa", "Confirm details")
                          : t("Kagua na utume", "Review and send")}
                    </legend>
                    {step === "write" ? (
                      <>
                        <label className="block text-sm font-semibold">
                          {t("Nini kimetokea?", "What happened?")}
                          <textarea
                            className="mt-2 min-h-40 w-full rounded-xl border border-[#E5DCE1] p-3 text-base font-normal leading-7"
                            value={draft.story}
                            maxLength={5000}
                            onChange={(event) =>
                              update({ story: event.target.value })
                            }
                            placeholder={t(
                              "Eleza kwa kifupi kwa maneno yako.",
                              "Tell us briefly in your own words.",
                            )}
                          />
                          <span className="mt-1 block text-xs font-normal text-[#686168]">
                            {t(
                              "Usiweke kitambulisho au taarifa binafsi zisizohitajika.",
                              "Avoid identity numbers and unnecessary personal details.",
                            )}
                          </span>
                        </label>
                        {draft.context && <IntakeClarification inquiryId={draft.id} context={draft.context} onIssue={issue => { invalidateRouting(); setDraft(current => acceptWebIssueSuggestion(current,issue)); setConsent(false); setNotice(""); }} onAnswer={(field,value)=>{ invalidateRouting(); setDraft(current=>{ if(!current.context) return current; try { const nextContext=applyClarificationAnswer(current.context,field,value); const patch: Partial<Draft>={context:nextContext}; if(field==="description")patch.story=nextContext.facts.find(f=>f.field==="description")?.value??current.story; if(field==="incidentRegion")patch.region=nextContext.facts.find(f=>f.field==="incidentRegion")?.value??current.region; if(field==="incidentDistrict")patch.district=nextContext.facts.find(f=>f.field==="incidentDistrict")?.value??current.district; if(field==="desiredHelp")patch.desiredHelp=nextContext.facts.find(f=>f.field==="desiredHelp")?.value??current.desiredHelp; return {...current,...patch}; } catch { return current; } }); setConsent(false); setNotice(""); }} />}
                        <label className="block text-sm font-semibold">
                          {t(
                            "Unahitaji msaada kwa haraka gani?",
                            "How urgent is the help?",
                          )}
                          <select
                            className="mt-2 min-h-12 w-full rounded-xl border p-3 text-base font-normal"
                            value={draft.urgency}
                            onChange={(event) =>
                              update({ urgency: event.target.value as Urgency })
                            }
                          >
                            {Object.entries(urgencyLabels).map(
                              ([value, label]) => (
                                <option key={value} value={value}>
                                  {label}
                                </option>
                              ),
                            )}
                          </select>
                        </label>
                        {draft.urgency === "immediate_safety" && (
                          <p
                            role="status"
                            className="rounded-xl bg-[#FFF3E8] p-4 text-sm leading-6"
                          >
                            {t(
                              "Ikiwa uko hatarini sasa, tumia njia salama zaidi inayopatikana kwako kutafuta msaada wa haraka. Ombi hili halihakikishi huduma ya dharura.",
                              "If you are in danger now, use the safest available way to seek immediate help. This request does not guarantee an emergency response.",
                            )}
                          </p>
                        )}
                        <Button
                          disabled={draft.story.trim().length < 10}
                          onClick={() => {
                            setError("");
                            setStep("context");
                          }}
                        >
                          {t("Endelea", "Continue")}
                        </Button>
                      </>
                    ) : step === "context" ? (
                      <>
                        {(searchRegion || searchDistrict) &&
                          (!draft.region || !draft.district) && (
                            <div className="rounded-xl bg-[#F1F7F5] p-4 text-sm leading-6">
                              <p>
                                {t(
                                  "Ulitafuta msaada eneo la",
                                  "You searched for help in",
                                )}{" "}
                                <strong>
                                  {[searchDistrict, searchRegion]
                                    .filter(Boolean)
                                    .join(", ")}
                                </strong>
                                .
                              </p>
                              <p>
                                {t(
                                  "Tatizo limetokea hapo pia?",
                                  "Did the problem happen there too?",
                                )}
                              </p>
                              {searchRegion && searchDistrict && (
                                <Button
                                  variant="outline"
                                  className="mt-2"
                                  onClick={() =>
                                    update({
                                      region: searchRegion,
                                      district: searchDistrict,
                                    })
                                  }
                                >
                                  {t("Ndiyo, eneo hilo", "Yes, that area")}
                                </Button>
                              )}
                            </div>
                          )}
                        <div className="grid gap-4 sm:grid-cols-2">
                          <label className="block text-sm font-semibold">
                            {t(
                              "Mkoa ambako tatizo limetokea",
                              "Region where this happened",
                            )}
                            <select
                              value={draft.region}
                              onChange={(event) =>
                                update({
                                  region: event.target.value,
                                  district: "",
                                })
                              }
                              className="mt-2 min-h-12 w-full rounded-xl border p-3 text-base font-normal"
                            >
                              <option value="">
                                {t("Chagua mkoa", "Choose region")}
                              </option>
                              {regionOptions.map((item) => (
                                <option key={item.value} value={item.value}>
                                  {item.label}
                                </option>
                              ))}
                              {draft.region &&
                                !regionOptions.some(
                                  (item) => item.value === draft.region,
                                ) && (
                                  <option value={draft.region}>
                                    {draft.region}
                                  </option>
                                )}
                            </select>
                          </label>
                          <label className="block text-sm font-semibold">
                            {t("Wilaya", "District")}
                            <Input
                              list="intake-districts"
                              maxLength={100}
                              disabled={!draft.region}
                              className="mt-2 min-h-12 text-base font-normal"
                              value={draft.district}
                              onChange={(event) =>
                                update({ district: event.target.value })
                              }
                              placeholder={t(
                                "Chagua au andika wilaya",
                                "Choose or enter district",
                              )}
                            />
                            <datalist id="intake-districts">
                              {districts.map((item) => (
                                <option key={item.value} value={item.value} />
                              ))}
                            </datalist>
                          </label>
                        </div>
                        <label className="block text-sm font-semibold">
                          {t("Njia salama ya kukujibu", "Safe way to reply")}
                          <select
                            className="mt-2 min-h-12 w-full rounded-xl border p-3 text-base font-normal"
                            value={draft.contact}
                            onChange={(event) => {
                              const contact = event.target.value as Contact;
                              update({
                                contact,
                                safeContactValue:
                                  contact === "email"
                                    ? (profile?.email ?? "")
                                    : contact === "phone" || contact === "sms"
                                      ? ((draft.contact === "phone" || draft.contact === "sms")
                                          ? draft.safeContactValue ?? suggestedPhone ?? ""
                                          : suggestedPhone ?? "")
                                      : undefined,
                              });
                            }}
                          >
                            {Object.entries(contactLabels).map(
                              ([value, label]) => (
                                <option key={value} value={value}>
                                  {label}
                                </option>
                              ),
                            )}
                          </select>
                        </label>
                        {["phone", "sms", "email"].includes(draft.contact) && (
                          <label className="block text-sm font-semibold">
                            {draft.contact === "email"
                              ? t("Barua pepe salama", "Safe email address")
                              : t("Namba salama ya simu", "Safe phone number")}
                            <Input
                              className="mt-2 min-h-12 text-base font-normal"
                              type={draft.contact === "email" ? "email" : "tel"}
                              autoComplete="off"
                              maxLength={draft.contact === "email" ? 254 : 40}
                              value={draft.safeContactValue ?? ""}
                              onChange={(event) =>
                                update({ safeContactValue: event.target.value })
                              }
                            />
                            <span className="mt-1 block text-xs font-normal text-[#686168]">
                              {draft.contact !== "email" && suggestedPhone && draft.safeContactValue === suggestedPhone
                                ? t("Tumejaza namba yako ya mawasiliano. Unaweza kuibadilisha kwa ombi hili au kuchagua ujumbe ndani ya programu.", "We filled in your contact number. You can change it for this request or choose in-app messages.")
                                : t("Thibitisha kwamba ni salama kutumia mawasiliano haya. Unaweza kuchagua ujumbe ndani ya programu badala yake.", "Check that these details are safe to use. You can choose in-app messages instead.")}
                            </span>
                          </label>
                        )}
                        {!!draft.safeContactValue &&
                          !validSafeContactValue(
                            draft.contact,
                            draft.safeContactValue,
                          ) && (
                            <p role="status" className="text-sm text-primary">
                              {draft.contact === "email"
                                ? t(
                                    "Weka anwani kamili ya barua pepe.",
                                    "Enter a complete email address.",
                                  )
                                : t(
                                    "Weka namba ya simu yenye tarakimu 7 hadi 15.",
                                    "Enter a phone number with 7 to 15 digits.",
                                  )}
                            </p>
                          )}
                        <div className="flex flex-wrap gap-3">
                          <Button
                            variant="outline"
                            onClick={() => setStep("write")}
                          >
                            {t("Rudi", "Back")}
                          </Button>
                          <Button
                            disabled={
                              !webDraftReady({ ...draft, intakeVersion: 2 }) ||
                              busy ||
                              (routineRoutingEnabled &&
                                isSignedIn &&
                                existing === undefined)
                            }
                            onClick={() => void review()}
                          >
                            {t("Kagua ombi", "Review request")}
                          </Button>
                        </div>
                        {routineRoutingEnabled && isSignedIn && (
                          <p className="text-xs leading-5 text-[#686168]">
                            {t(
                              "Hatua inayofuata itahifadhi rasimu kwenye akaunti yako ili kutafuta msaidizi. Haitaituma kwa mtoa huduma.",
                              "The next step saves your account draft to find a helper. It does not send it to a provider.",
                            )}
                          </p>
                        )}
                      </>
                    ) : (
                      <>
                        <div>
                          <div className="flex items-center justify-between gap-3">
                            <h2 className="text-base font-semibold">
                              {t("Maelezo yako", "Your situation")}
                            </h2>
                            <button
                              type="button"
                              className="min-h-11 text-sm font-semibold text-primary"
                              onClick={() => {
                                setConsent(false);
                                setStep("write");
                              }}
                            >
                              {t("Hariri", "Edit")}
                            </button>
                          </div>
                          <p className="whitespace-pre-wrap break-words rounded-xl bg-[#FAF5F3] p-4 text-base leading-7">
                            {draft.story}
                          </p>
                        </div>
                        <div className="flex items-start justify-between gap-3">
                          <dl className="space-y-3 text-sm">
                            <div>
                              <dt className="text-[#686168]">
                                {t(
                                  "Ambako tatizo limetokea",
                                  "Where this happened",
                                )}
                              </dt>
                              <dd className="mt-1 font-medium">
                                {draft.district}, {draft.region}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[#686168]">
                                {t(
                                  "Njia salama ya kukujibu",
                                  "Safe reply method",
                                )}
                              </dt>
                              <dd className="mt-1 break-words font-medium">
                                {contactLabels[draft.contact]}
                                {draft.safeContactValue
                                  ? ` · ${draft.safeContactValue}`
                                  : ""}
                              </dd>
                            </div>
                            <div>
                              <dt className="text-[#686168]">
                                {t("Lugha na uharaka", "Language and urgency")}
                              </dt>
                              <dd className="mt-1 font-medium">
                                {sw ? "Kiswahili" : "English"} ·{" "}
                                {urgencyLabels[draft.urgency]}
                              </dd>
                            </div>
                          </dl>
                          <button
                            type="button"
                            className="min-h-11 shrink-0 text-sm font-semibold text-primary"
                            onClick={() => {
                              setConsent(false);
                              setStep("context");
                            }}
                          >
                            {t("Badilisha", "Change")}
                          </button>
                        </div>
                        {draft.sourceServiceId && (
                          <p className="rounded-xl bg-[#F1F7F5] p-4 text-sm leading-6">
                            {t(
                              "Huduma uliyochagua imewekwa kwenye ombi. Hii bado si uthibitisho wa kuunganishwa.",
                              "Your selected service is included in the request. This is not confirmation of a connection.",
                            )}{" "}
                            <Link
                              className="font-semibold text-primary underline"
                              to={`/find-help/${encodeURIComponent(draft.sourceServiceId)}`}
                            >
                              {t("Tazama huduma", "View service")}
                            </Link>
                          </p>
                        )}
                        <details className="border-y border-[#ECE5E9] py-3">
                          <summary className="min-h-11 py-2 text-sm font-semibold text-primary">
                            {t(
                              "Ongeza maelezo au hati (si lazima)",
                              "Add details or a document (optional)",
                            )}
                          </summary>
                          <div className="space-y-4 pt-3">
                            <label className="block text-sm font-semibold">
                              {t(
                                "Aina ya tatizo, kama unaijua",
                                "Issue area, if you know it",
                              )}
                              <select
                                className="mt-2 min-h-12 w-full rounded-xl border p-3 text-base font-normal"
                                value={draft.issue ?? ""}
                                onChange={(event) =>
                                  update({
                                    issue: event.target.value
                                      ? (event.target.value as Issue)
                                      : undefined,
                                  })
                                }
                              >
                                <option value="">
                                  {t("Sina uhakika", "I'm not sure")}
                                </option>
                                {Object.entries(issueLabels).map(
                                  ([value, label]) => (
                                    <option key={value} value={value}>
                                      {label}
                                    </option>
                                  ),
                                )}
                              </select>
                            </label>
                            <label className="block text-sm font-semibold">
                              {t("Msaada unaotarajia", "Help you would like")}
                              <textarea
                                className="mt-2 min-h-24 w-full rounded-xl border p-3 text-base font-normal"
                                value={draft.desiredHelp}
                                maxLength={1000}
                                onChange={(event) =>
                                  update({ desiredHelp: event.target.value })
                                }
                              />
                            </label>
                            <div>
                              <label
                                htmlFor="request-evidence"
                                className="text-sm font-semibold"
                              >
                                {t("Hati au picha", "Document or photo")}
                              </label>
                              <p className="mt-1 text-xs leading-5 text-[#686168]">
                                {t(
                                  "PDF, JPG au PNG moja, hadi MB 10. Itapakiwa unapochagua kutuma.",
                                  "One PDF, JPG or PNG, up to 10 MB. Uploaded when you choose to send.",
                                )}
                              </p>
                              {existing?.attachments.length ? (
                                <p className="mt-2 text-sm">
                                  {existing.attachments.map(item=><span key={item._id} className="mr-3 inline-flex flex-wrap items-center gap-2">{item.name}{routineRoutingEnabled&&existing.request.status==='draft'&&<button type="button" disabled={busy||serverConflict} onClick={()=>void removeRemoteAttachment(item._id)} className="min-h-11 text-sm font-semibold text-primary underline">{t('Ondoa kwenye rasimu','Remove from draft')}</button>}</span>)}
                                </p>
                              ) : (
                                <input
                                  id="request-evidence"
                                  type="file"
                                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                                  className="mt-3 block w-full text-sm"
                                  onChange={(event) =>
                                    chooseFile(event.target.files?.[0] ?? null)
                                  }
                                />
                              )}
                            </div>
                          </div>
                        </details>
                        {routineRoutingEnabled && isSignedIn && (
                          <div className="border-t border-[#ECE5E9] pt-5 space-y-3">
                            <NearbySearch compact origin={nearOrigin} onChange={(point) => setNearOrigin(point)} />
                            {routingRequestId ? (
                              <ProviderChoice
                                locale={locale}
                                choices={choices}
                                selected={selectedHelper}
                                onSelect={selectHelper}
                                consent={sharingConsent}
                                onConsent={setSharingConsent}
                                disabled={busy}
                              />
                            ) : (
                              <div className="space-y-3 text-sm">
                                <p>
                                  {t(
                                    "Hifadhi rasimu hii ili kutafuta wasaidizi wanaofaa. Ombi halijatumwa.",
                                    "Save this draft to find suitable helpers. Your request has not been sent.",
                                  )}
                                </p>
                                <Button
                                  variant="outline"
                                  disabled={
                                    busy ||
                                    serverConflict ||
                                    existing === undefined
                                  }
                                  onClick={() => void review()}
                                >
                                  {t("Tafuta msaidizi", "Find a helper")}
                                </Button>
                              </div>
                            )}
                            {choices &&
                              ["offer_pending", "assistance_active"].includes(
                                choices.outcome,
                              ) &&
                              routingRequestId && (
                                <Button asChild className="mt-3">
                                  <Link
                                    to={`/dashboard/user/requests/${routingRequestId}`}
                                  >
                                    {t("Fuatilia ombi", "Track request")}
                                  </Link>
                                </Button>
                              )}
                          </div>
                        )}
                        {serverConflict && (
                          <div
                            role="alert"
                            className="rounded-xl bg-amber-50 p-4 text-sm leading-6"
                          >
                            <p>
                              {t(
                                "Kuna rasimu iliyohifadhiwa au iliyobadilishwa kwenye kifaa kingine. Fungua toleo hilo kabla ya kutuma.",
                                "A saved draft exists or changed on another device. Open that version before sending.",
                              )}
                            </p>
                            <Button
                              variant="outline"
                              className="mt-3"
                              onClick={loadServerDraft}
                            >
                              {t(
                                "Fungua rasimu iliyohifadhiwa",
                                "Open saved draft",
                              )}
                            </Button>
                          </div>
                        )}
                        {!isSignedIn ? (
                          <div className="rounded-xl bg-[#EEF5F3] p-4 text-sm leading-6">
                            <p>
                              {t(
                                "Ingia ili kutuma na kufuatilia ombi. Rasimu itahifadhiwa kwenye kichupo hiki. Chagua faili tena ukirudi.",
                                "Sign in to send and track your request. Your draft will be saved in this tab. Select the file again when you return.",
                              )}
                            </p>
                            <Button asChild className="mt-3">
                              <Link
                                to="/login?returnTo=%2Frequest-help"
                                onClick={(event) => {
                                  if (!persist()) event.preventDefault();
                                }}
                              >
                                {t("Hifadhi na ingia", "Save and sign in")}
                              </Link>
                            </Button>
                          </div>
                        ) : (
                          <label className="flex items-start gap-3 rounded-xl bg-[#EEF5F3] p-4 text-sm leading-6">
                            <input
                              type="checkbox"
                              className="mt-1 h-5 w-5 shrink-0"
                              checked={consent}
                              onChange={(event) => {
                                if (event.target.checked) {
                                  setDraft(reviewWebDraft(draft));
                                }
                                setConsent(event.target.checked);
                              }}
                            />
                            <span>
                              {t(
                                "Nimekagua taarifa hizi. Nakubali LSF kuzitumia kunijibu kwa njia niliyochagua. Kushiriki na huduma nyingine kutahitaji ruhusa yangu tofauti.",
                                "I have checked these details. LSF may use them to reply through my chosen safe channel. Sharing with another service needs my separate permission.",
                              )}
                            </span>
                          </label>
                        )}
                        <Button
                          disabled={
                            !isSignedIn ||
                            existing === undefined ||
                            busy ||
                            !consent ||
                            serverConflict ||
                            !webDraftReady(draft) ||
                            (routineRoutingEnabled &&
                              !(chosen && sharingConsent) &&
                              !routingSupportOutcome(choices?.outcome))
                          }
                          onClick={() => void send()}
                        >
                          {busy
                            ? t("Inatuma…", "Sending…")
                            : routineRoutingEnabled &&
                                routingSupportOutcome(choices?.outcome)
                              ? t(
                                  "Omba msaada wa timu ya LSF",
                                  "Ask the LSF team for support",
                                )
                              : t("Tuma ombi", "Send request")}
                        </Button>
                        <div className="flex items-center gap-2 text-xs text-[#686168]">
                          <ShieldCheck size={16} aria-hidden="true" />
                          <Link to="/privacy" className="underline">
                            {t("Faragha yako", "Your privacy")}
                          </Link>
                        </div>
                      </>
                    )}
                  </fieldset>
                  <div className="mt-5 border-t border-[#ECE5E9] pt-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => persist()}
                      className="min-h-11 text-sm font-semibold text-primary"
                    >
                      {t("Hifadhi, endelea baadaye", "Save for later")}
                    </button>
                  </div>
                  {!!notice && (
                    <p
                      role="status"
                      className="mt-3 text-sm leading-6 text-[#176A67]"
                    >
                      {notice}
                    </p>
                  )}
                  {!!error && (
                    <p
                      role="alert"
                      className="mt-3 text-sm leading-6 text-red-700"
                    >
                      {error}
                    </p>
                  )}
                </section>
              </>
            )}
          </div>
        </Container>
      </section>
    </Layout>
  );
}

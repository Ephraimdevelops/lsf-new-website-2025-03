import { useLayoutEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import { useAction } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { ConfirmedHelpContext } from "../../../shared/confirmedHelpContext";
import type { MissingIntakeField, SuggestedIssue } from "../../../shared/intakeClarification";
import { IntakeClarificationSession, emptyClarificationView } from "../../../shared/intakeClarificationSession";
import { displayLabel } from "../../../shared/plainLanguage";
import { useLanguage } from "@/providers/LanguageProvider";
import { Button } from "@/components/ui/button";
type Props = { inquiryId: string; context: ConfirmedHelpContext; disabled?: boolean; onIssue: (issue: SuggestedIssue) => void; onAnswer?: (field: MissingIntakeField, value: string) => void };
export function IntakeClarification(props: Props) {
  const { userId, isSignedIn } = useAuth();
  if (import.meta.env.VITE_INTAKE_CLARIFICATION_ENABLED !== "true" || !isSignedIn) return null;
  return <Control key={`${userId}:${props.inquiryId}`} {...props} />;
}
function Control({inquiryId,context,disabled,onIssue,onAnswer}: Props) {
  const {locale} = useLanguage(), t = (sw:string,en:string) => locale === "sw" ? sw : en;
  const interpret = useAction(api.intakeClarificationActions.interpret);
  const [reply,setReply] = useState(""), [view,setView] = useState(emptyClarificationView), session = useRef<IntakeClarificationSession | null>(null);
  useLayoutEffect(() => { const current = new IntakeClarificationSession(interpret,setView,inquiryId); session.current = current; return () => { current.dispose(); if (session.current === current) session.current = null; }; },[interpret,inquiryId]);
  useLayoutEffect(() => { session.current?.update(context,locale); },[context,locale,interpret]);
  const question = view.result?.question;
  function submitReply(value: string) {
    if (!question || !onAnswer || !value.trim()) return;
    onAnswer(question.field, value.trim());
    setReply("");
  }
  return <details className="rounded-xl border border-teal-200 bg-white p-4"><summary className="min-h-11 cursor-pointer text-sm font-semibold">{t("Nisaidie kueleza ombi · si lazima", "Help me explain · optional")}</summary><div className="mt-3 space-y-3" aria-busy={view.busy}>
    <p className="text-sm leading-6">{t("AI inaweza kusaidia kuelewa maelezo yako. Maneno yako ya awali hayatabadilishwa.", "AI can help digest your description. Your original words stay unchanged.")}</p>
    {!view.ready ? <p className="text-sm">{t("Andika kwanza kwa kifupi kilichotokea.", "First write a short description of what happened.")}</p> : view.result ? <>
      {view.result.summary ? <p className="whitespace-pre-wrap text-sm leading-6">{view.result.summary}</p> : <p className="text-sm">{t("AI haijapatikana. Endelea na hatua fupi.", "AI is unavailable. Continue with the short steps.")}</p>}
      {view.result.guidance ? <p className="rounded-lg bg-[#F1F7F5] p-3 text-sm leading-6 text-neutral-800">{view.result.guidance}</p> : null}
      {question ? <div className="space-y-2 pt-1">
        <p role="status" className="text-sm font-medium">{question.text}</p>
        {question.options?.length && onAnswer ? <div className="flex flex-wrap gap-2">{question.options.map(option => <Button key={option} type="button" variant="outline" size="sm" disabled={disabled || view.busy} onClick={() => submitReply(option)}>{option}</Button>)}</div>
        : onAnswer ? <div className="flex gap-2"><input type="text" value={reply} disabled={disabled || view.busy} maxLength={200} onChange={e => setReply(e.target.value)} placeholder={t("Jibu fupi…", "Short answer…")} className="min-h-10 flex-1 rounded-lg border px-3 text-sm" /><Button type="button" variant="outline" size="sm" disabled={disabled || view.busy || !reply.trim()} onClick={() => submitReply(reply)}>{t("Weka", "Apply")}</Button></div>
        : <p className="text-xs text-neutral-600">{question.field === "description" ? t("Ongeza maelezo kwenye sehemu ya juu.", "Add this in your description above.") : t("Utajibu kwenye hatua inayofuata.", "You can answer in the next step.")}</p>}
      </div> : null}
      {view.result.issueCategory ? <Button type="button" variant="outline" disabled={disabled || view.busy} onClick={() => { const issue = session.current?.takeIssue(); if (issue) onIssue(issue); }}>{t("Ndiyo, inahusu: ", "Yes, this concerns: ")}{displayLabel(view.result.issueCategory,locale)}</Button> : null}
      <p className="text-xs leading-5 text-neutral-600">{t("Pendekezo hili si uamuzi wa kisheria au uthibitisho wa huduma.", "This suggestion is not a legal finding or confirmation of service.")}</p>
    </> : view.rounds >= 3 ? <p className="text-sm">{t("Endelea na fomu fupi. Huhitaji AI kutuma ombi.", "Continue with the short form. AI is not required to send a request.")}</p> : <>
      <label className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" className="mt-1 h-5 w-5 shrink-0 accent-primary" checked={view.permission} disabled={disabled || view.busy} onChange={event => session.current?.permission(event.target.checked)} />{t("Naruhusu huduma ya AI kuchakata maelezo haya. Sitaweka taarifa binafsi zisizohitajika.", "I allow the AI service to process this description. I will avoid unnecessary personal details.")}</label>
      <Button type="button" variant="outline" disabled={disabled || view.busy || !view.permission} onClick={() => void session.current?.run()}>{view.busy ? t("Inaelewa maelezo…", "Understanding your description…") : t("Nisaidie kueleza", "Help me explain")}</Button>
      {view.failed ? <p role="status" className="text-sm">{t("AI haijapatikana. Endelea kuandika au tumia hatua zinazofuata.", "AI is unavailable. Keep writing or use the next steps.")}</p> : null}
    </>}
  </div></details>;
}

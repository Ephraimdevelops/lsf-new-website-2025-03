import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useAction } from "convex/react";
import { useFocusEffect } from "expo-router";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ConfirmedHelpContext } from "../../../shared/confirmedHelpContext";
import type { MissingIntakeField, SuggestedIssue } from "../../../shared/intakeClarification";
import { IntakeClarificationSession, emptyClarificationView } from "../../../shared/intakeClarificationSession";
import { displayLabel } from "../../../shared/plainLanguage";
import { api } from "../backend/api";
import { useAuth } from "../auth";
import { Button } from "../components/Button";
import { useLanguage } from "../i18n";
import { colors, radius, type } from "../theme";
type Props = { inquiryId: string; context: ConfirmedHelpContext; initiallyOpen?: boolean; disabled?: boolean; onIssue: (issue: SuggestedIssue) => void; onAnswer?: (field: MissingIntakeField, value: string) => void };
export function IntakeClarification(props: Props) {
  const { userId, isSignedIn } = useAuth();
  if (process.env.EXPO_PUBLIC_INTAKE_CLARIFICATION_ENABLED !== "true" || !isSignedIn) return null;
  return <Control key={`${userId}:${props.inquiryId}`} {...props} />;
}
function Control({inquiryId,context,initiallyOpen=false,disabled,onIssue,onAnswer}: Props) {
  const {locale} = useLanguage(), t = (sw:string,en:string) => locale === "sw" ? sw : en;
  const interpret = useAction(api.intakeClarificationActions.interpret);
  const [open,setOpen] = useState(initiallyOpen), [reply,setReply] = useState(""), [view,setView] = useState(emptyClarificationView), session = useRef<IntakeClarificationSession | null>(null), input = useRef({context,locale});
  useLayoutEffect(() => { input.current = {context,locale}; session.current?.update(context,locale); },[context,locale,interpret]);
  useFocusEffect(useCallback(() => {
    const current = new IntakeClarificationSession(interpret,setView,inquiryId); session.current = current; current.update(input.current.context,input.current.locale);
    return () => { current.dispose(); if (session.current === current) session.current = null; };
  },[interpret,inquiryId]));
  const question = view.result?.question;
  function submitReply(value: string) {
    if (!question || !onAnswer || !value.trim()) return;
    onAnswer(question.field, value.trim());
    setReply("");
  }
  return <View style={styles.panel}><Button variant="quiet" label={t("Nisaidie kueleza ombi · si lazima", "Help me explain · optional")} onPress={() => setOpen(value => !value)} disabled={disabled} />{open ? <View style={styles.content} accessibilityState={{busy:view.busy}}>
    <Text style={styles.body}>{t("AI inaweza kusaidia kuelewa maelezo yako. Maneno yako ya awali hayatabadilishwa.", "AI can help digest your description. Your original words stay unchanged.")}</Text>
    {!view.ready ? <Text style={styles.body}>{t("Andika kwanza kwa kifupi kilichotokea.", "First write a short description of what happened.")}</Text> : view.result ? <>
      {view.result.summary ? <Text style={styles.body}>{view.result.summary}</Text> : <Text style={styles.body}>{t("AI haijapatikana. Endelea na hatua fupi.", "AI is unavailable. Continue with the short steps.")}</Text>}
      {view.result.guidance ? <View style={styles.guidance}><Text style={styles.body}>{view.result.guidance}</Text></View> : null}
      {question ? <View style={styles.questionBox}>
        <Text style={styles.heading}>{question.text}</Text>
        {question.options?.length && onAnswer ? <View style={styles.pills}>{question.options.map(option => <Pressable key={option} disabled={disabled || view.busy} accessibilityRole="button" onPress={() => submitReply(option)} style={styles.pill}><Text style={styles.pillText}>{option}</Text></Pressable>)}</View>
        : onAnswer ? <View style={styles.inlineRow}><TextInput editable={!disabled && !view.busy} value={reply} onChangeText={setReply} placeholder={t("Jibu fupi…", "Short answer…")} placeholderTextColor={colors.inkMuted} style={styles.inlineInput} maxLength={200} /><Button variant="secondary" disabled={disabled || view.busy || !reply.trim()} label={t("Weka", "Apply")} onPress={() => submitReply(reply)} /></View>
        : <Text style={styles.meta}>{question.field === "description" ? t("Ongeza maelezo kwenye sehemu ya juu.", "Add this in your description above.") : t("Utajibu kwenye hatua inayofuata.", "You can answer in the next step.")}</Text>}
      </View> : null}
      {view.result.issueCategory ? <Button variant="secondary" disabled={disabled || view.busy} label={t("Ndiyo, inahusu: ", "Yes, this concerns: ")+displayLabel(view.result.issueCategory,locale)} onPress={() => { const issue = session.current?.takeIssue(); if (issue) onIssue(issue); }} /> : null}
      <Text style={styles.meta}>{t("Pendekezo hili si uamuzi wa kisheria au uthibitisho wa huduma.", "This suggestion is not a legal finding or confirmation of service.")}</Text>
    </> : view.rounds >= 3 ? <Text style={styles.body}>{t("Endelea na fomu fupi. Huhitaji AI kutuma ombi.", "Continue with the short form. AI is not required to send a request.")}</Text> : <>
      {initiallyOpen ? <Button variant="secondary" loading={view.busy} disabled={disabled || view.busy} label={t("Ruhusu AI kupendekeza msaada", "Allow AI to suggest help")} onPress={() => {
        session.current?.permission(true);
        void session.current?.run();
      }} /> : <>
      <Pressable style={styles.permission} accessibilityRole="checkbox" accessibilityState={{checked:view.permission,disabled:!!disabled || view.busy}} disabled={disabled || view.busy} onPress={() => session.current?.permission(!view.permission)}><Ionicons name={view.permission ? "checkbox" : "square-outline"} size={24} color={colors.burgundy} /><Text style={[styles.body,{flex:1}]}>{t("Naruhusu huduma ya AI kuchakata maelezo haya. Sitaweka taarifa binafsi zisizohitajika.", "I allow the AI service to process this description. I will avoid unnecessary personal details.")}</Text></Pressable>
      <Button variant="secondary" disabled={disabled || view.busy || !view.permission} loading={view.busy} label={view.busy ? t("Inaelewa maelezo…", "Understanding your description…") : t("Nisaidie kueleza", "Help me explain")} onPress={() => void session.current?.run()} />
      </>}
      {view.failed ? <Text accessibilityRole="alert" style={styles.body}>{t("AI haijapatikana. Endelea kuandika au tumia hatua zinazofuata.", "AI is unavailable. Keep writing or use the next steps.")}</Text> : null}
    </>}
  </View> : null}</View>;
}
const styles = StyleSheet.create({panel:{borderWidth:1,borderColor:colors.line,borderRadius:radius.lg,padding:12,backgroundColor:colors.surface},content:{gap:10,paddingTop:10},body:{fontFamily:type.regular,color:colors.ink,fontSize:14,lineHeight:21},heading:{fontFamily:type.medium,color:colors.ink,fontSize:14,lineHeight:21},meta:{fontFamily:type.regular,color:colors.inkMuted,fontSize:12,lineHeight:18},guidance:{borderRadius:radius.md,padding:10,backgroundColor:colors.tealSoft},questionBox:{gap:8,paddingTop:4},pills:{flexDirection:"row",flexWrap:"wrap",gap:8},pill:{minHeight:40,justifyContent:"center",paddingHorizontal:14,paddingVertical:8,borderRadius:999,borderWidth:1,borderColor:colors.burgundy,backgroundColor:colors.surface},pillText:{fontFamily:type.medium,color:colors.burgundy,fontSize:14},inlineRow:{flexDirection:"row",alignItems:"center",gap:8},inlineInput:{flex:1,minHeight:44,borderWidth:1,borderColor:colors.line,borderRadius:radius.md,paddingHorizontal:12,fontFamily:type.regular,fontSize:14,color:colors.ink,backgroundColor:colors.surface},permission:{flexDirection:"row",alignItems:"flex-start",gap:10}});

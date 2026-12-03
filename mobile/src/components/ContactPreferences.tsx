import { useState } from "react";
import { Text, View } from "react-native";
import { useMutation } from "convex/react";
import type { ContactPreference } from "../../../shared/contactPreferences";
import { normalizeTanzanianMobile } from "../../../shared/tanzaniaPhone";
import { api } from "../backend/api";
import { useLanguage } from "../i18n";
import { colors, spacing } from "../theme";
import { AuthField } from "./AuthField";
import { Button } from "./Button";

export function ContactPreferences({ accountPhone, preference }: {
  accountPhone?: string;
  preference: ContactPreference | null;
}) {
  const { locale } = useLanguage();
  const sw = locale === "sw";
  const save = useMutation(api.users.saveContactPreference);
  const [editing, setEditing] = useState(false);
  const [other, setOther] = useState(preference?.method === "phone" ? preference.phoneNumber : "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  async function choose(value: ContactPreference) {
    if (busy) return;
    const phoneNumber = value.method === "phone" ? normalizeTanzanianMobile(value.phoneNumber) : null;
    if (value.method === "phone" && !phoneNumber) {
      setError(true);
      setMessage(sw ? "Weka namba sahihi ya simu ya Tanzania." : "Enter a valid Tanzanian mobile number.");
      return;
    }
    setBusy(true);
    setError(false);
    setMessage("");
    try {
      await save({ preference: phoneNumber ? { method: "phone", phoneNumber } : { method: "in_app" } });
      setEditing(false);
      setMessage(sw ? "Chaguo lako limehifadhiwa." : "Contact preference saved.");
    } catch {
      setError(true);
      setMessage(sw ? "Chaguo halijahifadhiwa. Jaribu tena." : "Couldn’t save your choice. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return <View style={{ padding: spacing.md, gap: spacing.sm }}>
    <Text style={{ color: colors.ink }}>
      {preference?.method === "phone" ? preference.phoneNumber
        : preference?.method === "in_app" ? (sw ? "Ujumbe ndani ya programu" : "In-app messages")
        : (sw ? "Je, tukihitaji kuwasiliana nawe tutumie namba gani?" : "Which number can we use to contact you?")}
    </Text>
    <Text style={{ color: colors.inkMuted }}>
      {sw ? "Unaweza kubadili chaguo hili kwa kila ombi la msaada." : "You can change this choice for any help request."}
    </Text>
    {accountPhone ? <Button variant="secondary" disabled={busy} label={(sw ? "Tumia namba ya akaunti" : "Use my account number") + " · " + accountPhone} onPress={() => void choose({ method: "phone", phoneNumber: accountPhone })} /> : null}
    <Button variant="quiet" disabled={busy} label={sw ? "Tumia namba nyingine" : "Use a different number"} onPress={() => setEditing((value) => !value)} />
    {editing ? <>
      <AuthField label={sw ? "Namba salama ya simu" : "Safe contact number"} value={other} onChangeText={setOther} keyboardType="phone-pad" placeholder="0712 345 678" />
      <Button disabled={busy} label={sw ? "Hifadhi namba" : "Save number"} onPress={() => void choose({ method: "phone", phoneNumber: other })} />
    </> : null}
    <Button variant="quiet" disabled={busy} label={sw ? "Ujumbe ndani ya programu tu" : "Keep messages in the app"} onPress={() => void choose({ method: "in_app" })} />
    {message ? <Text accessibilityRole={error ? "alert" : undefined} accessibilityLiveRegion="polite" style={{ color: error ? colors.danger : colors.ink }}>{message}</Text> : null}
  </View>;
}

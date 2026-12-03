import { useState } from "react";
import { Text, View } from "react-native";
import { normalizeTanzanianMobile } from "../../../shared/tanzaniaPhone";
import { useUser } from "../auth";
import { useLanguage } from "../i18n";
import { colors, spacing } from "../theme";
import { Button } from "./Button";
import { AuthField as Field } from "./AuthField";

type PhoneResource = Awaited<ReturnType<NonNullable<ReturnType<typeof useUser>["user"]>["createPhoneNumber"]>>;

export function SignInPhone() {
  const { user } = useUser();
  const { locale } = useLanguage();
  const sw = locale === "sw";
  const [number, setNumber] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState<PhoneResource>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [sentAt, setSentAt] = useState(0);
  if (!user) return null;

  const verified = user.phoneNumbers.filter((phone) => phone.verification?.status === "verified");
  const signedInPhone = verified.find((phone) => phone.id === user.primaryPhoneNumberId) ?? verified[0];

  async function send() {
    if (!user || busy) return;
    const normalized = normalizeTanzanianMobile(number);
    if (!normalized) {
      setError(sw ? "Weka namba sahihi ya simu ya Tanzania." : "Enter a valid Tanzania mobile number.");
      return;
    }
    if (Date.now() - sentAt < 30_000) {
      setError(sw ? "Subiri sekunde 30 kabla ya kutuma tena." : "Wait 30 seconds before sending another code.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const existing = user.phoneNumbers.find((phone) => phone.phoneNumber === normalized);
      if (existing?.verification?.status === "verified") {
        setError(sw ? "Namba hii tayari imethibitishwa." : "This number is already verified.");
        return;
      }
      const phone = pending ?? existing ?? await user.createPhoneNumber({ phoneNumber: normalized });
      await phone.prepareVerification();
      setPending(phone);
      setSentAt(Date.now());
      setCode("");
    } catch {
      setError(sw ? "Hatukuweza kutuma msimbo. Ingia tena au tumia mipangilio ya akaunti kwenye tovuti." : "We couldn’t send a code. Sign in again or use account settings on the website.");
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    if (!user || !pending || busy) return;
    if (!/^\d{6}$/.test(code.trim())) {
      setError(sw ? "Weka msimbo wa tarakimu sita." : "Enter the six-digit code.");
      return;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await pending.attemptVerification({ code: code.trim() });
      if (result.verification?.status !== "verified") throw new Error("Verification incomplete");
      await user.reload();
      setPending(undefined);
      setNumber("");
      setCode("");
      setNotice(sw ? "Namba mpya imethibitishwa." : "New number verified.");
    } catch {
      setError(sw ? "Hatukuweza kuthibitisha namba. Angalia msimbo na ujaribu tena." : "We couldn’t verify the number. Check the code and try again.");
    } finally {
      setBusy(false);
    }
  }

  async function makePrimary(phone: PhoneResource) {
    if (!user || busy || phone.verification?.status !== "verified") return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await user.update({ primaryPhoneNumberId: phone.id });
      setNotice(sw ? "Namba kuu imebadilishwa. Unaweza kurekebisha namba ya mawasiliano kando." : "Primary phone changed. You can update your contact number separately.");
    } catch {
      setError(sw ? "Hatukuweza kubadili namba kuu. Tumia mipangilio ya akaunti kwenye tovuti ukihitaji uthibitisho zaidi." : "Couldn’t change the primary phone. Use account settings on the website if more verification is required.");
    } finally {
      setBusy(false);
    }
  }

  return <View style={{ gap: spacing.sm, padding: spacing.md }}>
    <Text style={{ color: colors.ink }}>
      {signedInPhone
        ? (sw ? "Namba iliyothibitishwa" : "Verified number") + " · " + signedInPhone.phoneNumber
        : (sw ? "Ongeza namba ya kupokea misimbo ya kuingia." : "Add a number to receive sign-in codes.")}
    </Text>
    {!pending ? verified.filter((phone) => phone.id !== user.primaryPhoneNumberId).map((phone) => (
      <Button key={phone.id} variant="secondary" disabled={busy}
        label={(sw ? "Weka kuwa namba kuu" : "Make primary") + " · " + phone.phoneNumber}
        onPress={() => void makePrimary(phone)} />
    )) : null}
    {pending ? <>
      <Text style={{ color: colors.inkMuted }}>{pending.phoneNumber}</Text>
      <Field label={sw ? "Msimbo wa SMS" : "SMS code"} value={code} onChangeText={setCode} keyboardType="number-pad" maxLength={6} oneTimeCode />
      <Button label={sw ? "Thibitisha namba" : "Verify number"} disabled={busy} loading={busy} onPress={() => void verify()} />
      <Button label={sw ? "Tuma tena" : "Resend code"} disabled={busy} onPress={() => void send()} />
      <Button label={sw ? "Badili namba" : "Use a different number"} disabled={busy} onPress={() => { setPending(undefined); setCode(""); setError(""); }} />
    </> : <>
      <Field label={sw ? "Namba ya simu" : "Mobile number"} value={number} onChangeText={setNumber} keyboardType="phone-pad" placeholder="0712 345 678" />
      <Button label={sw ? "Tuma msimbo wa SMS" : "Send SMS code"} disabled={busy} loading={busy} onPress={() => void send()} />
    </>}
    {notice ? <Text accessibilityLiveRegion="polite" style={{ color: colors.ink }}>{notice}</Text> : null}
    {error ? <Text accessibilityRole="alert" style={{ color: colors.danger }}>{error}</Text> : null}
  </View>;
}

import { useState } from "react";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { ContactPreference } from "../../../shared/contactPreferences";
import { normalizeTanzanianMobile } from "../../../shared/tanzaniaPhone";
import { useCopy } from "@/i18n/useCopy";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function ContactPreferences({ accountPhone, preference }: {
  accountPhone?: string;
  preference: ContactPreference | null;
}) {
  const c = useCopy();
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
      setMessage(c("Enter a valid Tanzanian mobile number."));
      return;
    }
    setBusy(true);
    setError(false);
    setMessage("");
    try {
      await save({ preference: phoneNumber ? { method: "phone", phoneNumber } : { method: "in_app" } });
      setEditing(false);
      setMessage(c("Contact preference saved."));
    } catch {
      setError(true);
      setMessage(c("Couldn’t save your choice. Try again."));
    } finally {
      setBusy(false);
    }
  }

  return <div className="space-y-3">
    <p className="text-sm font-medium">{preference?.method === "phone" ? preference.phoneNumber
      : preference?.method === "in_app" ? c("In-app messages") : c("Which number can we use to contact you?")}</p>
    <p className="text-sm text-muted-foreground">{c("You can change this choice for any help request.")}</p>
    <div className="flex flex-wrap gap-2">
      {accountPhone ? <Button type="button" variant="outline" disabled={busy} onClick={() => void choose({ method: "phone", phoneNumber: accountPhone })}>
        {c("Use my account number")} · {accountPhone}
      </Button> : null}
      <Button type="button" variant="ghost" disabled={busy} aria-expanded={editing} onClick={() => setEditing((value) => !value)}>{c("Use a different number")}</Button>
      <Button type="button" variant="ghost" disabled={busy} onClick={() => void choose({ method: "in_app" })}>{c("Keep messages in the app")}</Button>
    </div>
    {editing ? <form className="flex flex-wrap items-end gap-2" onSubmit={(event) => { event.preventDefault(); void choose({ method: "phone", phoneNumber: other }); }}>
      <label className="grid flex-1 gap-1 text-sm">{c("Safe contact number")}
        <Input type="tel" autoComplete="tel" value={other} onChange={(event) => setOther(event.target.value)} placeholder="0712 345 678" required />
      </label>
      <Button type="submit" disabled={busy}>{c("Save number")}</Button>
    </form> : null}
    <p role={error ? "alert" : "status"} className={error ? "text-sm text-destructive" : "text-sm"}>{message}</p>
  </div>;
}

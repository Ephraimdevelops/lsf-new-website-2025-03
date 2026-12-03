import { useLayoutEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/clerk-react";
import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import type { Id } from "../../../convex/_generated/dataModel";
import { api } from "../../../convex/_generated/api";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/providers/LanguageProvider";
import { usePlainError } from "@/i18n/usePlainError";
type Grant = NonNullable<FunctionReturnType<typeof api.providerRouting.coordinatorGrant>>;
export function CoordinatorGrant({ profileId, name }: { profileId: Id<"provider_routing_profiles">; name: string }) {
  const { userId } = useAuth();
  const grant = useQuery(api.providerRouting.coordinatorGrant, { profileId });
  return grant ? <GrantDecision key={`${userId}:${profileId}:${grant.updatedAt}:${grant.current}`} grant={grant} name={name} /> : null;
}
function GrantDecision({ grant, name }: { grant: Grant; name: string }) {
  const { locale } = useLanguage(), t = (sw: string, en: string) => locale === "sw" ? sw : en, readError = usePlainError();
  const save = useMutation(api.providerRouting.coordinatorAuthority);
  const [date, setDate] = useState(""), [checked, setChecked] = useState(false), [busy, setBusy] = useState(false), [message, setMessage] = useState("");
  const alive = useRef(true), lock = useRef(false);
  useLayoutEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  async function decide(decision: "grant" | "revoke") {
    if (!alive.current || lock.current || !checked) return;
    const validUntil = date ? Date.parse(`${date}T23:59:59+03:00`) : undefined;
    if (decision === "grant" && (!grant.canGrant || !validUntil || !Number.isFinite(validUntil) || validUntil <= Date.now() || validUntil > Date.now() + 366 * 86400000)) { setMessage(t("Chagua tarehe halali ya baadaye ndani ya mwaka mmoja.", "Choose a valid future expiry within one year.")); return; }
    lock.current = true; setBusy(true); setMessage("");
    try { await save({ organizationId: grant.organizationId, userId: grant.userId, decision, validUntil: decision === "grant" ? validUntil : undefined, expectedUpdatedAt: grant.updatedAt }); if (alive.current) { setChecked(false); setMessage(t("Ruhusa imesasishwa.", "Authority updated.")); } }
    catch (error) { if (alive.current) setMessage(readError(error, "Could not update coordinator authority. Review the current status before retrying.")); }
    finally { lock.current = false; if (alive.current) setBusy(false); }
  }
  return <details className="mt-4 rounded-xl border bg-white p-4"><summary className="min-h-11 cursor-pointer text-sm font-semibold">{t("Ruhusa ya kuratibu timu", "Team coordinator authority")}</summary><div className="space-y-3 pt-2" aria-busy={busy}><p className="text-sm font-semibold">{name} · {grant.current ? t("Inatumika", "Current") : t("Haitumiki sasa", "Not current")}</p>{grant.validUntil ? <p className="text-sm">{t("Mwisho wa ruhusa: ", "Authority expires: ")}{new Date(grant.validUntil).toLocaleDateString(locale === "sw" ? "sw-TZ" : "en-TZ")}</p> : null}<p className="text-sm leading-6">{t("Hii inaruhusu kupendekeza msaidizi wa timu katika kesi alizokabidhiwa tayari. Haitoi ruhusa ya kuona kesi zote za taasisi. Mnufaika bado lazima aruhusu kila mabadiliko.", "This permits suggesting a colleague for cases already assigned to this coordinator. It does not grant access to all organisation cases. Each handover still needs the beneficiary's permission.")}</p>
    <label className="block text-sm">{t("Tarehe ya mwisho (ndani ya mwaka mmoja)", "Expiry date (within one year)")}<input type="date" value={date} disabled={busy || !grant.canGrant} onChange={event => setDate(event.target.value)} className="mt-2 min-h-11 w-full rounded-lg border p-3" /></label>
    <label className="flex items-start gap-3 text-sm leading-6"><input type="checkbox" checked={checked} disabled={busy} onChange={event => setChecked(event.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-primary" />{t("Nimethibitisha uteuzi au kuondolewa kwa mratibu huyu kwa taasisi hii.", "I have verified this person's coordinator appointment or removal for this organisation.")}</label>
    <div className="flex flex-wrap gap-3"><Button disabled={busy || !checked || !date || !grant.canGrant} onClick={() => void decide("grant")}>{t("Weka au ongeza muda", "Grant or renew")}</Button>{grant.status === "active" ? <Button variant="outline" disabled={busy || !checked} onClick={() => void decide("revoke")}>{t("Ondoa ruhusa", "Revoke authority")}</Button> : null}</div>{!grant.canGrant ? <p className="text-sm">{t("Uanachama na ruhusa halali za huduma zinahitajika; huwezi kujipa ruhusa hii.", "Current membership and service permissions are required; you cannot grant this authority to yourself.")}</p> : null}{message ? <p role="status" className="text-sm">{message}</p> : null}
  </div></details>;
}

import { CoordinatorGrant } from "@/components/provider/CoordinatorGrant";
import { useLayoutEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { Link } from "react-router-dom";
import type { FunctionReturnType } from "convex/server";
import { api } from "../../convex/_generated/api";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/providers/LanguageProvider";
import { usePlainError } from "@/i18n/usePlainError";
import { routingReasonCopy } from "../../shared/helpRoutingCopy";

type Profile = FunctionReturnType<
  typeof api.providerRouting.reviewQueue
>["page"][number];
export default function ProviderRoutingReviews() {
  const { locale } = useLanguage(),
    t = (a: string, b: string) => (locale === "sw" ? a : b);
  const access = useQuery(api.users.currentAccess, {});
  const capabilities=useQuery(api.ops.getSystemStatus,{});
  const setupAvailable=capabilities?.providerSetupAvailable===true;
  const [status, setStatus] = useState<"proposed" | "approved" | "suspended">(
      "proposed",
    ),
    [cursor, setCursor] = useState<string | null>(null),
    [history, setHistory] = useState<(string | null)[]>([]),
    [selected, setSelected] = useState<string | null>(null);
  const allowed = access?.roles.some((role) =>
    ["admin", "staff", "supervisor"].includes(role),
  );
  const page = useQuery(
    api.providerRouting.reviewQueue,
    setupAvailable && allowed
      ? { status, paginationOpts: { numItems: 12, cursor } }
      : "skip",
  );
  const profile = page?.page.find((item) => item._id === selected);
  return (
    <Layout>
      <main className="work-page mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-8">
        <Link
          to="/dashboard/staff"
          className="inline-flex min-h-11 items-center text-sm font-semibold underline"
        >
          {t("Rudi kwenye kazi", "Back to work")}
        </Link>
        <header>
          <h1 className="text-2xl font-semibold">
            {t("Uwezo wa huduma za wasaidizi", "Helper service scopes")}
          </h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-neutral-600">
            {t(
              "Kagua uwezo wa huduma kabla ya kulinganisha maombi. Haya si maombi ya wanufaika. Mtoa huduma ndiye anayesema kama ana nafasi.",
              "Review service scopes before matching requests. These are provider settings, not beneficiary cases. Providers declare their own availability.",
            )}
          </p>
        </header>
        {!setupAvailable ? (
          <p>
            {t(
              "Sehemu ya kuandaa huduma haipatikani kwa sasa. Jaribu tena baadaye.",
              "Service setup is currently unavailable. Please try again later.",
            )}
          </p>
        ) : !access ? (
          <p role="status">{t("Tunapakia ruhusa…", "Loading access…")}</p>
        ) : !allowed ? (
          <p>
            {t(
              "Akaunti yako haina ruhusa ya ukaguzi huu.",
              "Your account does not have review access.",
            )}
          </p>
        ) : (
          <>
            <label className="block max-w-sm text-sm font-medium">
              {t("Hali ya ukaguzi", "Review status")}
              <select
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value as typeof status);
                  setCursor(null);
                  setHistory([]);
                  setSelected(null);
                }}
                className="mt-2 min-h-11 w-full rounded-lg border p-3"
              >
                {[
                  ["proposed", "Zinasubiri ukaguzi", "Awaiting review"],
                  ["approved", "Zilizoidhinishwa", "Approved"],
                  ["suspended", "Zilizosimamishwa", "Suspended"],
                ].map(([value, sw, en]) => (
                  <option key={value} value={value}>
                    {t(sw, en)}
                  </option>
                ))}
              </select>
            </label>
            <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
              <section
                className="space-y-3"
                aria-label={t("Orodha ya ukaguzi", "Review list")}
              >
                {page === undefined ? (
                  <p role="status">{t("Tunapakia…", "Loading…")}</p>
                ) : page.page.length === 0 ? (
                  <p className="rounded-xl border bg-white p-5 text-sm">
                    {t(
                      "Hakuna wasifu katika hali hii.",
                      "No profiles in this status.",
                    )}
                  </p>
                ) : (
                  page.page.map((item) => (
                    <button
                      key={item._id}
                      type="button"
                      onClick={() => setSelected(item._id)}
                      aria-pressed={selected === item._id}
                      className={`flex min-h-32 w-full items-center justify-between gap-4 rounded-xl border bg-white p-4 text-left ${selected === item._id ? "border-teal-700" : "border-neutral-200"}`}
                    >
                      <span className="min-w-0">
                        <span className="block text-base font-semibold">
                          {item.publicName}
                        </span>
                        <span className="mt-1 block text-sm text-neutral-600">
                          {item.organizationName ??
                            (item.organizationId
                              ? t(
                                  "Ushirika unahitaji ukaguzi",
                                  "Affiliation needs review",
                                )
                              : t("Msaidizi binafsi", "Independent paralegal"))}
                        </span>
                        <span className="mt-2 block text-xs text-neutral-500">
                          {item.scope.areas.length} {t("mikoa", "regions")} ·{" "}
                          {item.scope.languages
                            .map((value) =>
                              value === "sw" ? "Kiswahili" : "English",
                            )
                            .join(", ")}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold text-primary">
                        {t("Kagua", "Review")} →
                      </span>
                    </button>
                  ))
                )}
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    disabled={!history.length}
                    onClick={() => {
                      setCursor(history.at(-1) ?? null);
                      setHistory(history.slice(0, -1));
                      setSelected(null);
                    }}
                  >
                    {t("Nyuma", "Previous")}
                  </Button>
                  <Button
                    variant="outline"
                    disabled={!page || page.isDone}
                    onClick={() => {
                      if (page) {
                        setHistory([...history, cursor]);
                        setCursor(page.continueCursor);
                        setSelected(null);
                      }
                    }}
                  >
                    {t("Mbele", "Next")}
                  </Button>
                </div>
              </section>
              <aside>
                {profile ? (
                  <><ReviewProfile
                    key={`${profile._id}-${profile.scopeVersion}-${profile.status}`}
                    profile={profile}
                    reviewerId={access.user._id}
                  />{profile.organizationId && access.roles.some(role => ["admin", "supervisor"].includes(role)) ? <CoordinatorGrant key={profile._id} profileId={profile._id} name={profile.publicName} /> : null}</>
                ) : (
                  <p className="rounded-xl border bg-white p-5 text-sm text-neutral-600">
                    {t(
                      "Chagua wasifu ukague maeneo, uwezo na ruhusa.",
                      "Choose a profile to review coverage, capabilities and permissions.",
                    )}
                  </p>
                )}
              </aside>
            </div>
          </>
        )}
      </main>
    </Layout>
  );
}
function ReviewProfile({
  profile,
  reviewerId,
}: {
  profile: Profile;
  reviewerId: string;
}) {
  const { locale } = useLanguage(),
    t = (a: string, b: string) => (locale === "sw" ? a : b),
    readError = usePlainError();
  const review = useMutation(api.providerRouting.review),
    lock = useRef(false),
    alive = useRef(true);
  useLayoutEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const [note, setNote] = useState(""),
    [expiry, setExpiry] = useState(""),
    [checked, setChecked] = useState(false),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const independent =
    profile.proposedBy !== reviewerId && profile.userId !== reviewerId;
  async function decide(decision: "approve" | "suspend") {
    if (!alive.current || lock.current) return;
    const reviewExpiresAt = expiry
      ? new Date(`${expiry}T23:59:59+03:00`).getTime()
      : undefined;
    if (
      note.trim().length < 10 ||
      (decision === "approve" &&
        (!checked ||
          !independent ||
          !profile.professionalCurrent ||
          !reviewExpiresAt ||
          reviewExpiresAt <= Date.now() ||
          reviewExpiresAt > Date.now() + 366 * 86400000))
    ) {
      setMessage(
        t(
          "Kamilisha ukaguzi, sababu na tarehe halali ya ukaguzi mwingine. Mwenye wasifu au aliyeuandaa hawezi kuujiidhinishia.",
          "Complete the checks, reason and a valid review date. A profile owner or proposer cannot approve their own submission.",
        ),
      );
      return;
    }
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      await review({
        profileId: profile._id,
        expectedScopeVersion: profile.scopeVersion,
        decision,
        note: note.trim(),
        reviewExpiresAt: decision === "approve" ? reviewExpiresAt : undefined,
      });
      if (alive.current)
        setMessage(t("Uamuzi umehifadhiwa.", "Decision saved."));
    } catch (caught) {
      if (alive.current)
        setMessage(
          readError(
            caught,
            "Could not confirm the review. Open the latest profile before retrying.",
          ),
        );
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  const issueNames: Record<string, [string, string]> = {
    employment: ["Ajira", "Employment"],
    land: ["Ardhi", "Land"],
    family: ["Familia", "Family"],
    consumer: ["Haki za mlaji", "Consumer rights"],
    other: ["Msaada mwingine", "Other support"],
  };
  return (
    <section className="space-y-4 rounded-xl border bg-white p-5">
      <h2 className="text-lg font-semibold">{profile.publicName}</h2>
      <p className="text-sm leading-6">
        {profile.professionalCurrent
          ? t(
              "Uthibitisho na ruhusa za sasa zimepatikana. Hii haibadilishi jukumu lako la kukagua ushahidi.",
              "Current verification and permissions are present. You must still check the supporting evidence.",
            )
          : t(
              "Uthibitisho au ruhusa za sasa hazijakamilika. Haiwezi kuidhinishwa.",
              "Current verification or permissions are incomplete. Approval is blocked.",
            )}
      </p>
      {!independent ? (
        <p className="rounded-lg bg-amber-50 p-3 text-sm">
          {t(
            "Mhudumu mwingine lazima aidhinishe wasifu huu.",
            "A different reviewer must approve this profile.",
          )}
        </p>
      ) : null}
      <dl className="space-y-3 text-sm leading-6">
        <div>
          <dt className="font-semibold">{t("Mamlaka", "Jurisdiction")}</dt>
          <dd>
            {profile.scope.jurisdiction === "both"
              ? t("Bara na Zanzibar", "Mainland and Zanzibar")
              : profile.scope.jurisdiction === "zanzibar"
                ? "Zanzibar"
                : t("Tanzania Bara", "Mainland Tanzania")}
          </dd>
        </div>
        <div>
          <dt className="font-semibold">{t("Maeneo", "Coverage")}</dt>
          <dd>
            {profile.scope.areas.map((area) => (
              <p key={area.region}>
                {area.region}:{" "}
                {area.allDistricts
                  ? t("wilaya zote", "all districts")
                  : area.districts.join(", ")}
              </p>
            ))}
          </dd>
        </div>
        <div>
          <dt className="font-semibold">
            {t("Msaada unaotolewa", "Capabilities")}
          </dt>
          <dd>
            {profile.scope.issues
              .map((issue) => issueNames[issue]?.[locale === "sw" ? 0 : 1])
              .join(" · ")}
            {profile.scope.acceptsUnclassified ? (
              <p>{routingReasonCopy("general_intake", locale)}</p>
            ) : null}
          </dd>
        </div>
        <div>
          <dt className="font-semibold">{t("Lugha", "Languages")}</dt>
          <dd>
            {profile.scope.languages
              .map((value) => (value === "sw" ? "Kiswahili" : "English"))
              .join(", ")}
          </dd>
        </div>
      </dl>
      <p className="rounded-lg bg-[#F1F7F5] p-3 text-sm leading-6">
        {t(
          "Idhini hii haiweki upatikanaji au kuongeza nafasi kwa niaba ya mtoa huduma.",
          "This decision does not declare availability or increase capacity on the provider’s behalf.",
        )}
      </p>
      <fieldset disabled={busy} className="space-y-4">
        <label className="flex items-start gap-3 text-sm leading-6">
          <input
            className="mt-1 h-5 w-5 shrink-0"
            type="checkbox"
            checked={checked}
            onChange={(event) => setChecked(event.target.checked)}
          />
          {t(
            "Nimekagua ushahidi wa kitaaluma, maeneo na aina za huduma; pamoja na ushirika na makubaliano ya taasisi inapohusika.",
            "I checked professional evidence, service coverage and capabilities, including organisation affiliation and agreements where relevant.",
          )}
        </label>
        <label className="block text-sm font-medium">
          {t(
            "Tarehe ya mwisho ya idhini (saa za Tanzania)",
            "Approval expiry date (Tanzania time)",
          )}
          <input
            type="date"
            value={expiry}
            onChange={(event) => setExpiry(event.target.value)}
            className="mt-2 min-h-11 w-full rounded-lg border p-3"
          />
        </label>
        <label className="block text-sm font-medium">
          {t(
            "Ushahidi na sababu ya uamuzi",
            "Evidence checked and decision reason",
          )}
          <textarea
            value={note}
            maxLength={1000}
            rows={4}
            onChange={(event) => setNote(event.target.value)}
            className="mt-2 w-full rounded-lg border p-3"
          />
          <span className="mt-1 block text-xs font-normal text-neutral-500">
            {t(
              "Usiweke maelezo ya kesi ya mnufaika hapa.",
              "Do not include a beneficiary’s case details here.",
            )}
          </span>
        </label>
        <div className="flex flex-wrap gap-3">
          <Button
            disabled={
              busy ||
              !independent ||
              !profile.professionalCurrent ||
              !checked ||
              note.trim().length < 10 ||
              !expiry
            }
            onClick={() => void decide("approve")}
          >
            {t("Idhinisha uwezo wa huduma", "Approve service scope")}
          </Button>
          <Button
            variant="outline"
            disabled={busy || note.trim().length < 10}
            onClick={() => void decide("suspend")}
          >
            {t("Simamisha ulinganishaji", "Suspend matching")}
          </Button>
        </div>
      </fieldset>
      {message ? (
        <p role="status" className="text-sm leading-6">
          {message}
        </p>
      ) : null}
    </section>
  );
}

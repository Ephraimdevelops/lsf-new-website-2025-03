import { useLayoutEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";
import type { Doc } from "../../../convex/_generated/dataModel";
import {
  MAINLAND_REGIONS,
  ZANZIBAR_REGIONS,
  ROUTING_ISSUES,
  normaliseRoutingScope,
  type RoutingScope,
} from "../../../shared/providerRouting";
import { useLanguage } from "@/providers/LanguageProvider";
import { usePlainError } from "@/i18n/usePlainError";
import { Button } from "@/components/ui/button";

type Profile = Doc<"provider_routing_profiles">;
const blankScope = (): RoutingScope => ({
  jurisdiction: "tanzania_mainland",
  areas: [],
  issues: [],
  acceptsUnclassified: false,
  languages: [],
});
export default function ProviderRoutingSetup() {
  const capabilities=useQuery(api.ops.getSystemStatus,{});
  if (capabilities?.providerSetupAvailable!==true) return null;
  return <ConnectedSetup />;
}
function ConnectedSetup() {
  const { locale } = useLanguage(),
    t = (a: string, b: string) => (locale === "sw" ? a : b);
  const data = useQuery(api.providerRouting.setupOptions, {});
  const [contextKey, setContextKey] = useState<string | null>(null);
  if (!data)
    return (
      <p role="status">
        {t(
          "Tunapakia mipangilio ya kupokea maombi…",
          "Loading request settings…",
        )}
      </p>
    );
  const selected = data.contexts.find(
    (item) => item.key === (contextKey ?? data.contexts[0]?.key),
  );
  const profile = selected
    ? data.profiles.find(
        (item) => item.organizationId === selected.organizationId,
      )
    : undefined;
  return (
    <section className="mt-6 space-y-4 rounded-2xl border border-[#D9E8E3] bg-white p-5">
      <div>
        <h2 className="text-lg font-semibold">
          {t(
            "Kupokea maombi yanayolingana nawe",
            "Receiving suitable help requests",
          )}
        </h2>
        <p className="mt-2 text-sm leading-6 text-neutral-600">
          {t(
            "Weka maeneo, aina za msaada na nafasi yako. LSF itakagua uwezo wako wa huduma kabla ya kulinganishwa na maombi.",
            "Declare your service coverage and capacity. LSF reviews your service scope before you can be matched with requests.",
          )}
        </p>
      </div>
      {!selected ? (
        <p className="text-sm leading-6">
          {t(
            "Kamilisha uthibitisho wa kitaaluma na ruhusa za taasisi kwanza. Kuonekana kwenye orodha ya umma pekee hakuruhusu kupokea maombi.",
            "Complete professional verification and organisation permissions first. A public directory listing alone does not authorise receiving requests.",
          )}
        </p>
      ) : (
        <>
          {data.contexts.length > 1 ? (
            <label className="block text-sm font-medium">
              {t("Ninatoa msaada kama", "I provide help as")}
              <select
                className="mt-2 min-h-11 w-full rounded-lg border p-3"
                value={selected.key}
                onChange={(event) => setContextKey(event.target.value)}
              >
                {data.contexts.map((item) => (
                  <option key={item.key} value={item.key}>
                    {item.organizationName ??
                      t("Msaidizi binafsi", "Independent paralegal")}
                  </option>
                ))}
              </select>
            </label>
          ) : selected.organizationName ? (
            <p className="text-sm font-semibold">{selected.organizationName}</p>
          ) : null}
          <ScopeEditor
            key={`${selected.key}-${profile?.scopeVersion ?? 0}`}
            profile={profile}
            organizationId={selected.organizationId}
            defaultName={data.publicName}
          />
        </>
      )}
      {data.profiles
        .filter(
          (item) =>
            !data.contexts.some(
              (context) => context.organizationId === item.organizationId,
            ),
        )
        .map((item) => (
          <p
            key={item._id}
            className="rounded-lg bg-amber-50 p-3 text-sm leading-6"
          >
            {t(
              "Wasifu wa zamani haupo kwenye ruhusa zako za sasa. Wasiliana na LSF ili ukaguliwe; hautatumika ikiwa uthibitisho au ushirika hauko halali.",
              "An earlier profile is outside your current permissions. Ask LSF to review it; it cannot match while verification or affiliation is invalid.",
            )}{" "}
            {item.publicName}
          </p>
        ))}
    </section>
  );
}
function ScopeEditor({
  profile,
  organizationId,
  defaultName,
}: {
  profile?: Profile;
  organizationId?: Profile["organizationId"];
  defaultName: string;
}) {
  const { locale } = useLanguage(),
    t = (a: string, b: string) => (locale === "sw" ? a : b),
    readError = usePlainError();
  const [scope, setScope] = useState<RoutingScope>(
      profile?.scope ?? blankScope,
    ),
    [name, setName] = useState(profile?.publicName ?? defaultName),
    [availability, setAvailability] = useState<Profile["availability"]>(
      profile?.availability ?? "unavailable",
    ),
    [limit, setLimit] = useState(String(profile?.maxActiveRequests ?? 0));
  const [region, setRegion] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const alive = useRef(true);
  useLayoutEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const lock = useRef(false),
    propose = useMutation(api.providerRouting.propose),
    updateAvailability = useMutation(api.providerRouting.setAvailability);
  const regions =
    scope.jurisdiction === "both"
      ? [...MAINLAND_REGIONS, ...ZANZIBAR_REGIONS]
      : scope.jurisdiction === "zanzibar"
        ? [...ZANZIBAR_REGIONS]
        : [...MAINLAND_REGIONS];
  const issues: Record<string, [string, string]> = {
    employment: ["Ajira", "Employment"],
    land: ["Ardhi", "Land"],
    family: ["Familia", "Family"],
    consumer: ["Haki za mlaji", "Consumer rights"],
    other: ["Msaada mwingine", "Other support"],
  };
  function capacity() {
    const value = Number(limit);
    if (!limit.trim() || !Number.isInteger(value) || value < 0 || value > 50)
      throw Error("capacity");
    return value;
  }
  async function save(onlyAvailability: boolean) {
    if (!alive.current || lock.current) return;
    let maximum: number, normal: RoutingScope;
    try {
      maximum = capacity();
      normal = onlyAvailability ? scope : normaliseRoutingScope(scope);
      if (!onlyAvailability && name.trim().length < 2) throw Error("name");
    } catch {
      setMessage(
        t(
          "Kagua jina, maeneo, aina za msaada, lugha na idadi ya maombi (0–50).",
          "Check your name, areas, supported issues, languages and request limit (0–50).",
        ),
      );
      return;
    }
    lock.current = true;
    setBusy(true);
    setMessage("");
    try {
      if (onlyAvailability && profile)
        await updateAvailability({
          profileId: profile._id,
          availability,
          maxActiveRequests: maximum,
        });
      else
        await propose({
          profileId: profile?._id,
          expectedScopeVersion: profile?.scopeVersion,
          organizationId,
          publicName: name.trim(),
          scope: normal,
          availability,
          maxActiveRequests: maximum,
          publicMeetingServiceId: profile?.publicMeetingServiceId,
        });
      if (alive.current)
        setMessage(
          onlyAvailability
            ? t("Upatikanaji umehifadhiwa.", "Availability saved.")
            : t(
                "Uwezo wa huduma umetumwa kwa ukaguzi. Bado si idhini ya kupokea maombi.",
                "Service scope sent for review. This is not yet approval to receive requests.",
              ),
        );
    } catch (caught) {
      if (alive.current)
        setMessage(
          readError(
            caught,
            "Could not save your request settings. Open the latest profile before retrying.",
          ),
        );
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  return (
    <div className="space-y-4">
      {profile ? (
        <div className="rounded-xl bg-[#F1F7F5] p-4 text-sm leading-6">
          <p className="font-semibold">
            {profile.status === "approved" &&
            (!profile.reviewExpiresAt || profile.reviewExpiresAt <= Date.now())
              ? t("Ukaguzi mpya unahitajika", "A new review is needed")
              : profile.status === "approved"
                ? t("Uwezo wa huduma umeidhinishwa", "Service scope approved")
                : profile.status === "suspended"
                  ? t("Kupokea maombi kumesitishwa", "Matching suspended")
                  : t("Inasubiri ukaguzi wa LSF", "Awaiting LSF review")}
          </p>
          {profile.reviewExpiresAt ? (
            <p>
              {t("Ukaguzi unaisha", "Review expires")}:{" "}
              {new Date(profile.reviewExpiresAt).toLocaleDateString(
                locale === "sw" ? "sw-TZ" : "en-TZ",
              )}
            </p>
          ) : null}
          <p>
            {t(
              "Nafasi huhesabu maombi yaliyokubaliwa pamoja na ofa ambazo bado zinasubiri jibu.",
              "Capacity includes accepted work and outstanding offers awaiting your response.",
            )}
          </p>
        </div>
      ) : null}
      <fieldset disabled={busy} className="space-y-4">
        <legend className="text-base font-semibold">
          {t("Nafasi yangu sasa", "My current capacity")}
        </legend>
        <label className="block text-sm font-medium">
          {t("Upatikanaji", "Availability")}
          <select
            className="mt-2 min-h-11 w-full rounded-lg border p-3"
            value={availability}
            onChange={(event) =>
              setAvailability(event.target.value as Profile["availability"])
            }
          >
            {(
              [
                ["accepting", "Ninapokea maombi", "Accepting requests"],
                ["limited", "Nina nafasi chache", "Limited capacity"],
                ["paused", "Nimesitisha kwa muda", "Paused"],
                ["unavailable", "Sipatikani", "Unavailable"],
              ] as const
            ).map(([key, sw, en]) => (
              <option key={key} value={key}>
                {t(sw, en)}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-medium">
          {t(
            "Maombi ninayoweza kushughulikia kwa wakati mmoja",
            "Maximum requests I can handle at once",
          )}
          <input
            className="mt-2 min-h-11 w-full rounded-lg border p-3"
            inputMode="numeric"
            type="number"
            min={0}
            max={50}
            value={limit}
            onChange={(event) => setLimit(event.target.value)}
          />
        </label>
        {profile ? (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={() => void save(true)}
          >
            {t("Hifadhi nafasi yangu", "Save my capacity")}
          </Button>
        ) : null}
      </fieldset>
      <details className="rounded-xl border p-4" open={!profile}>
        <summary className="cursor-pointer text-sm font-semibold">
          {profile
            ? t(
                "Kagua au badili uwezo wa huduma",
                "Review or change service scope",
              )
            : t("Weka uwezo wa huduma", "Set up service scope")}
        </summary>
        <p className="my-3 text-sm leading-6 text-neutral-600">
          {t(
            "Mabadiliko ya uwezo wa huduma yanahitaji ukaguzi mpya. Haya si maelezo ya wasifu wa umma pekee.",
            "Changing service scope requires a new review. These settings control matching, separately from your public biography.",
          )}
        </p>
        <fieldset disabled={busy} className="space-y-4">
          <label className="block text-sm font-medium">
            {t(
              "Jina linaloonyeshwa kwa mteja",
              "Name shown to the person seeking help",
            )}
            <input
              className="mt-2 min-h-11 w-full rounded-lg border p-3"
              value={name}
              maxLength={120}
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="block text-sm font-medium">
            {t("Eneo la mamlaka", "Jurisdiction")}
            <select
              className="mt-2 min-h-11 w-full rounded-lg border p-3"
              value={scope.jurisdiction}
              onChange={(event) => {
                setScope({
                  ...scope,
                  jurisdiction: event.target
                    .value as RoutingScope["jurisdiction"],
                  areas: [],
                });
                setRegion("");
              }}
            >
              {[
                ["tanzania_mainland", "Tanzania Bara", "Mainland Tanzania"],
                ["zanzibar", "Zanzibar", "Zanzibar"],
                ["both", "Bara na Zanzibar", "Mainland and Zanzibar"],
              ].map(([value, sw, en]) => (
                <option key={value} value={value}>
                  {t(sw, en)}
                </option>
              ))}
            </select>
          </label>
          <div>
            <p className="text-sm font-medium">
              {t("Maeneo ninayohudumia", "Areas I serve")}
            </p>
            {scope.areas.map((area, index) => (
              <div
                key={area.region}
                className="mt-3 space-y-3 rounded-lg bg-neutral-50 p-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold">{area.region}</span>
                  <button
                    type="button"
                    className="min-h-11 text-sm underline"
                    onClick={() =>
                      setScope({
                        ...scope,
                        areas: scope.areas.filter((_, i) => i !== index),
                      })
                    }
                  >
                    {t("Ondoa", "Remove")}
                  </button>
                </div>
                <label className="flex items-center gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={area.allDistricts}
                    onChange={(event) =>
                      setScope({
                        ...scope,
                        areas: scope.areas.map((item, i) =>
                          i === index
                            ? {
                                ...item,
                                allDistricts: event.target.checked,
                                districts: [],
                              }
                            : item,
                        ),
                      })
                    }
                  />
                  {t(
                    "Ninahudumia wilaya zote za mkoa huu",
                    "I serve every district in this region",
                  )}
                </label>
                {!area.allDistricts ? (
                  <label className="block text-sm">
                    {t(
                      "Wilaya (tenganisha kwa koma)",
                      "Districts (separate with commas)",
                    )}
                    <input
                      className="mt-2 min-h-11 w-full rounded-lg border p-3"
                      value={area.districts.join(",")}
                      maxLength={1000}
                      onChange={(event) =>
                        setScope({
                          ...scope,
                          areas: scope.areas.map((item, i) =>
                            i === index
                              ? {
                                  ...item,
                                  districts: event.target.value.split(","),
                                }
                              : item,
                          ),
                        })
                      }
                    />
                  </label>
                ) : null}
              </div>
            ))}
            <div className="mt-3 flex flex-wrap gap-3">
              <select
                aria-label={t("Ongeza mkoa", "Add a region")}
                value={region}
                className="min-h-11 min-w-0 flex-1 rounded-lg border p-3"
                onChange={(event) => setRegion(event.target.value)}
              >
                <option value="">{t("Chagua mkoa", "Choose a region")}</option>
                {regions
                  .filter(
                    (value) =>
                      !scope.areas.some((area) => area.region === value),
                  )
                  .map((value) => (
                    <option key={value}>{value}</option>
                  ))}
              </select>
              <Button
                type="button"
                variant="outline"
                disabled={!region}
                onClick={() => {
                  setScope({
                    ...scope,
                    areas: [
                      ...scope.areas,
                      { region, allDistricts: false, districts: [] },
                    ],
                  });
                  setRegion("");
                }}
              >
                {t("Ongeza", "Add")}
              </Button>
            </div>
          </div>
          <fieldset className="space-y-3">
            <legend className="mb-3 text-sm font-medium">
              {t("Aina za msaada ninaotoa", "Support I provide")}
            </legend>
            {ROUTING_ISSUES.map((value) => (
              <label
                key={value}
                className="flex min-h-11 items-center gap-3 text-sm"
              >
                <input
                  type="checkbox"
                  checked={scope.issues.includes(value)}
                  onChange={(event) =>
                    setScope({
                      ...scope,
                      issues: event.target.checked
                        ? [...scope.issues, value]
                        : scope.issues.filter((item) => item !== value),
                    })
                  }
                />
                {issues[value][locale === "sw" ? 0 : 1]}
              </label>
            ))}
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={scope.acceptsUnclassified}
                onChange={(event) =>
                  setScope({
                    ...scope,
                    acceptsUnclassified: event.target.checked,
                  })
                }
              />
              {t(
                "Ninaweza kupokea mtu ambaye bado hajui aina ya tatizo lake",
                "I can assess a request whose issue area is not yet known",
              )}
            </label>
          </fieldset>
          <fieldset className="space-y-3">
            <legend className="mb-3 text-sm font-medium">
              {t("Lugha ninazotumia", "Languages I support")}
            </legend>
            {(["sw", "en"] as const).map((value) => (
              <label
                key={value}
                className="flex min-h-11 items-center gap-3 text-sm"
              >
                <input
                  type="checkbox"
                  checked={scope.languages.includes(value)}
                  onChange={(event) =>
                    setScope({
                      ...scope,
                      languages: event.target.checked
                        ? [...scope.languages, value]
                        : scope.languages.filter((item) => item !== value),
                    })
                  }
                />
                {value === "sw" ? "Kiswahili" : "English"}
              </label>
            ))}
          </fieldset>
          <Button
            type="button"
            disabled={busy}
            onClick={() => void save(false)}
          >
            {t(
              "Tuma uwezo wa huduma ukaguliwe",
              "Submit service scope for review",
            )}
          </Button>
        </fieldset>
      </details>
      {message ? (
        <p role="status" className="text-sm leading-6">
          {message}
        </p>
      ) : null}
    </div>
  );
}

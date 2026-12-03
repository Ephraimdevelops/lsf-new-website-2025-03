import { useLayoutEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import type { Doc } from "../../../convex/_generated/dataModel";
import { api } from "../backend/api";
import { Button } from "../components/Button";
import { IntakeSelect } from "../intake/IntakeSelect";
import { useLanguage } from "../i18n";
import { colors, radius, type } from "../theme";
import { plainError } from "../../../shared/plainLanguage";
import {
  MAINLAND_REGIONS,
  ZANZIBAR_REGIONS,
  ROUTING_ISSUES,
  normaliseRoutingScope,
  type RoutingScope,
} from "../../../shared/providerRouting";
type Profile = Doc<"provider_routing_profiles">;
const blankScope = (): RoutingScope => ({
  jurisdiction: "tanzania_mainland",
  areas: [],
  issues: [],
  acceptsUnclassified: false,
  languages: [],
});
export function ProviderRoutingSetup() {
  const { locale } = useLanguage(),
    sw = locale === "sw",
    t = (a: string, b: string) => (sw ? a : b);
  const data = useQuery(api.providerRouting.setupOptions, {}),
    [contextKey, setContextKey] = useState<string | null>(null);
  if (!data)
    return (
      <Text accessibilityLiveRegion="polite" style={styles.body}>
        {t("Tunapakia mipangilio…", "Loading settings…")}
      </Text>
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
    <View style={styles.section}>
      <Text accessibilityRole="header" style={styles.title}>
        {t("Kupokea maombi yanayolingana nawe", "Receiving suitable requests")}
      </Text>
      <Text style={styles.body}>
        {t(
          "Weka maeneo na aina za msaada unaotoa. LSF itakagua uwezo wa huduma kabla ya kulinganisha maombi.",
          "Declare the areas and support you provide. LSF reviews your service scope before matching requests.",
        )}
      </Text>
      {!selected ? (
        <Text style={styles.body}>
          {t(
            "Kamilisha uthibitisho wa kitaaluma na ruhusa za taasisi kwanza. Jina kwenye orodha ya umma pekee haliruhusu kupokea maombi.",
            "Complete professional verification and organisation permissions first. A public directory name alone does not authorise receiving requests.",
          )}
        </Text>
      ) : (
        <>
          {data.contexts.length > 1 ? (
            <IntakeSelect
              label={t("Ninatoa msaada kama", "I provide help as")}
              value={selected.key}
              options={data.contexts.map((item) => ({
                value: item.key,
                label:
                  item.organizationName ??
                  t("Msaidizi binafsi", "Independent paralegal"),
              }))}
              onChange={setContextKey}
              sw={sw}
            />
          ) : selected.organizationName ? (
            <Text style={styles.name}>{selected.organizationName}</Text>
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
          <View key={item._id} style={styles.notice}>
            <Text style={styles.name}>{item.publicName}</Text>
            <Text style={styles.body}>
              {t(
                "Ushirika au uthibitisho wa wasifu huu unahitaji ukaguzi wa LSF.",
                "This profile’s affiliation or verification needs LSF review.",
              )}
            </Text>
          </View>
        ))}
    </View>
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
    sw = locale === "sw",
    t = (a: string, b: string) => (sw ? a : b);
  const [scope, setScope] = useState<RoutingScope>(
      profile?.scope ?? blankScope,
    ),
    [name, setName] = useState(profile?.publicName ?? defaultName),
    [availability, setAvailability] = useState<Profile["availability"]>(
      profile?.availability ?? "unavailable",
    ),
    [limit, setLimit] = useState(String(profile?.maxActiveRequests ?? 0));
  const [region, setRegion] = useState(""),
    [expanded, setExpanded] = useState(!profile),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const alive = useRef(true),
    lock = useRef(false);
  useLayoutEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const propose = useMutation(api.providerRouting.propose),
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
  async function save(onlyAvailability: boolean) {
    if (!alive.current || lock.current) return;
    const maximum = Number(limit);
    let normal: RoutingScope;
    try {
      if (
        !limit.trim() ||
        !Number.isInteger(maximum) ||
        maximum < 0 ||
        maximum > 50
      )
        throw Error("capacity");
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
          plainError(
            caught,
            locale,
            t(
              "Imeshindikana kuhifadhi. Fungua wasifu wa sasa kabla ya kujaribu tena.",
              "Could not save. Open the latest profile before retrying.",
            ),
          ),
        );
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  }
  return (
    <View style={styles.section}>
      {profile ? (
        <View style={styles.notice}>
          <Text style={styles.name}>
            {profile.status === "approved" &&
            (!profile.reviewExpiresAt || profile.reviewExpiresAt <= Date.now())
              ? t("Ukaguzi mpya unahitajika", "A new review is needed")
              : profile.status === "approved"
                ? t("Uwezo wa huduma umeidhinishwa", "Service scope approved")
                : profile.status === "suspended"
                  ? t("Ulinganishaji umesitishwa", "Matching suspended")
                  : t("Inasubiri ukaguzi wa LSF", "Awaiting LSF review")}
          </Text>
          <Text style={styles.body}>
            {t(
              "Nafasi huhesabu kazi zilizokubaliwa na ofa ambazo bado zinasubiri jibu.",
              "Capacity includes accepted work and outstanding offers awaiting a response.",
            )}
          </Text>
        </View>
      ) : null}
      <IntakeSelect
        label={t("Nafasi yangu sasa", "My current availability")}
        value={availability}
        options={(
          [
            ["accepting", "Ninapokea maombi", "Accepting requests"],
            ["limited", "Nina nafasi chache", "Limited capacity"],
            ["paused", "Nimesitisha kwa muda", "Paused"],
            ["unavailable", "Sipatikani", "Unavailable"],
          ] as const
        ).map(([value, sw, en]) => ({ value, label: t(sw, en) }))}
        onChange={(value) => setAvailability(value as Profile["availability"])}
        disabled={busy}
        sw={sw}
      />
      <Field
        label={t(
          "Maombi ninayoweza kushughulikia kwa wakati mmoja",
          "Maximum requests I can handle at once",
        )}
        value={limit}
        onChange={setLimit}
        disabled={busy}
        numeric
      />
      {profile ? (
        <Button
          variant="secondary"
          label={t("Hifadhi nafasi yangu", "Save my capacity")}
          disabled={busy}
          onPress={() => void save(true)}
        />
      ) : null}
      <Pressable
        disabled={busy}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={styles.row}
        onPress={() => setExpanded(!expanded)}
      >
        <Text style={[styles.name, { flex: 1 }]}>
          {profile
            ? t(
                "Kagua au badili uwezo wa huduma",
                "Review or change service scope",
              )
            : t("Weka uwezo wa huduma", "Set up service scope")}
        </Text>
        <Ionicons
          name={expanded ? "chevron-up" : "chevron-down"}
          size={20}
          color={colors.teal}
        />
      </Pressable>
      {expanded ? (
        <View style={styles.section}>
          <Text style={styles.body}>
            {t(
              "Mabadiliko ya uwezo wa huduma yanahitaji ukaguzi mpya. Haya si maelezo ya wasifu wa umma pekee.",
              "Changing service scope requires a new review. These settings control matching, separately from your public biography.",
            )}
          </Text>
          <Field
            label={t(
              "Jina linaloonyeshwa kwa mteja",
              "Name shown to the person seeking help",
            )}
            value={name}
            onChange={setName}
            disabled={busy}
            maxLength={120}
          />
          <IntakeSelect
            label={t("Eneo la mamlaka", "Jurisdiction")}
            value={scope.jurisdiction}
            options={[
              {
                value: "tanzania_mainland",
                label: t("Tanzania Bara", "Mainland Tanzania"),
              },
              { value: "zanzibar", label: "Zanzibar" },
              {
                value: "both",
                label: t("Bara na Zanzibar", "Mainland and Zanzibar"),
              },
            ]}
            onChange={(value) => {
              setScope({
                ...scope,
                jurisdiction: value as RoutingScope["jurisdiction"],
                areas: [],
              });
              setRegion("");
            }}
            disabled={busy}
            sw={sw}
          />
          <Text style={styles.name}>
            {t("Maeneo ninayohudumia", "Areas I serve")}
          </Text>
          {scope.areas.map((area, index) => (
            <View key={area.region} style={styles.card}>
              <View style={styles.row}>
                <Text style={[styles.name, { flex: 1 }]}>{area.region}</Text>
                <Button
                  variant="quiet"
                  disabled={busy}
                  label={t("Ondoa", "Remove")}
                  onPress={() =>
                    setScope({
                      ...scope,
                      areas: scope.areas.filter((_, i) => i !== index),
                    })
                  }
                />
              </View>
              <Check
                label={t(
                  "Ninahudumia wilaya zote za mkoa huu",
                  "I serve every district in this region",
                )}
                checked={area.allDistricts}
                disabled={busy}
                onChange={(allDistricts) =>
                  setScope({
                    ...scope,
                    areas: scope.areas.map((item, i) =>
                      i === index
                        ? { ...item, allDistricts, districts: [] }
                        : item,
                    ),
                  })
                }
              />
              {!area.allDistricts ? (
                <Field
                  label={t(
                    "Wilaya (tenganisha kwa koma)",
                    "Districts (separate with commas)",
                  )}
                  value={area.districts.join(",")}
                  onChange={(value) =>
                    setScope({
                      ...scope,
                      areas: scope.areas.map((item, i) =>
                        i === index
                          ? { ...item, districts: value.split(",") }
                          : item,
                      ),
                    })
                  }
                  disabled={busy}
                  maxLength={1000}
                />
              ) : null}
            </View>
          ))}
          <IntakeSelect
            label={t("Ongeza mkoa", "Add a region")}
            value={region}
            options={[
              { value: "", label: t("Chagua mkoa", "Choose a region") },
              ...regions
                .filter(
                  (value) => !scope.areas.some((area) => area.region === value),
                )
                .map((value) => ({ value, label: value })),
            ]}
            onChange={setRegion}
            disabled={busy}
            sw={sw}
          />
          <Button
            variant="secondary"
            disabled={busy || !region}
            label={t("Ongeza mkoa", "Add region")}
            onPress={() => {
              setScope({
                ...scope,
                areas: [
                  ...scope.areas,
                  { region, allDistricts: false, districts: [] },
                ],
              });
              setRegion("");
            }}
          />
          <Text style={styles.name}>
            {t("Aina za msaada ninaotoa", "Support I provide")}
          </Text>
          {ROUTING_ISSUES.map((value) => (
            <Check
              key={value}
              label={issues[value][sw ? 0 : 1]}
              checked={scope.issues.includes(value)}
              disabled={busy}
              onChange={(checked) =>
                setScope({
                  ...scope,
                  issues: checked
                    ? [...scope.issues, value]
                    : scope.issues.filter((item) => item !== value),
                })
              }
            />
          ))}
          <Check
            label={t(
              "Ninaweza kupokea mtu ambaye hajui aina ya tatizo lake",
              "I can assess a request whose issue area is not yet known",
            )}
            checked={scope.acceptsUnclassified}
            disabled={busy}
            onChange={(acceptsUnclassified) =>
              setScope({ ...scope, acceptsUnclassified })
            }
          />
          <Text style={styles.name}>
            {t("Lugha ninazotumia", "Languages I support")}
          </Text>
          {(["sw", "en"] as const).map((value) => (
            <Check
              key={value}
              label={value === "sw" ? "Kiswahili" : "English"}
              checked={scope.languages.includes(value)}
              disabled={busy}
              onChange={(checked) =>
                setScope({
                  ...scope,
                  languages: checked
                    ? [...scope.languages, value]
                    : scope.languages.filter((item) => item !== value),
                })
              }
            />
          ))}
          <Button
            disabled={busy}
            loading={busy}
            label={t(
              "Tuma uwezo wa huduma ukaguliwe",
              "Submit service scope for review",
            )}
            onPress={() => void save(false)}
          />
        </View>
      ) : null}
      {message ? (
        <Text accessibilityRole="alert" style={styles.body}>
          {message}
        </Text>
      ) : null}
    </View>
  );
}
function Field({
  label,
  value,
  onChange,
  disabled,
  numeric,
  maxLength = 100,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  numeric?: boolean;
  maxLength?: number;
}) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.name}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        value={value}
        onChangeText={onChange}
        editable={!disabled}
        keyboardType={numeric ? "number-pad" : "default"}
        maxLength={maxLength}
        style={styles.input}
      />
    </View>
  );
}
function Check({
  label,
  checked,
  onChange,
  disabled,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled }}
      aria-checked={checked}
      disabled={disabled}
      onPress={() => onChange(!checked)}
      style={styles.row}
    >
      <Ionicons
        name={checked ? "checkbox" : "square-outline"}
        size={24}
        color={colors.teal}
      />
      <Text style={[styles.body, { flex: 1 }]}>{label}</Text>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  section: { gap: 16 },
  title: {
    fontFamily: type.semibold,
    fontSize: 20,
    lineHeight: 28,
    color: colors.ink,
  },
  name: {
    fontFamily: type.semibold,
    fontSize: 15,
    lineHeight: 23,
    color: colors.ink,
  },
  body: {
    fontFamily: type.regular,
    fontSize: 14,
    lineHeight: 23,
    color: colors.inkMuted,
  },
  notice: {
    gap: 8,
    padding: 16,
    borderRadius: radius.lg,
    backgroundColor: colors.tealSoft,
  },
  card: {
    gap: 12,
    padding: 16,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
  },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 48 },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.md,
    padding: 12,
    fontFamily: type.regular,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.surface,
  },
});

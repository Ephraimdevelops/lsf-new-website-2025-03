import { useCallback, useRef, useState } from "react";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { AppState, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as Location from "expo-location";
import { DIRECTORY_PROVIDER_TYPES, directoryIntakeLabel } from "../../shared/findHelp";
import { api } from "../src/backend/api";
import { usePublicDirectoryQuery } from "../src/backend/usePublicDirectoryQuery";
import { withRequestDeadline } from "../src/backend/requestDeadline";
import { DirectoryConnectionError } from "../src/components/DirectoryConnectionError";
import { BrandLoading } from "../src/components/BrandLoading";
import { Button } from "../src/components/Button";
import { Screen } from "../src/components/Screen";
import { CivicIllustration } from "../src/components/CivicIllustration";
import { CivicPageHeader } from "../src/components/CivicPageHeader";
import { ProviderThumbnail } from "../src/components/ProviderThumbnail";
import { ParalegalSearchResults } from "../src/components/ParalegalSearchResults";
import { IntakeSelect } from "../src/intake/IntakeSelect";
import { useIntakeDraft } from "../src/intake/IntakeDraftContext";
import { regionOptions, districtOptions } from "../src/regionOptions";
import { resolveHelpIssue } from "../src/helpIssues";
import { helpGoals } from "../src/helpGoals";
import { useLanguage } from "../src/i18n";
import { colors, type } from "../src/theme";

type ProviderType = typeof DIRECTORY_PROVIDER_TYPES[number];
type Point = { latitude: number; longitude: number; capturedAt: number };
const MAX_LOCATION_AGE = 5 * 60_000;

export function FindServicesScreen() {
  const { locale } = useLanguage();
  const sw = locale === "sw", t = (a: string, b: string) => sw ? a : b;
  const { draft, updateDraft } = useIntakeDraft();
  const params = useLocalSearchParams<{ issue?: string; goal?: string; region?: string; district?: string; search?: string }>();
  const savedArea = draft.intakeContext?.facts.find(fact => fact.field === "searchRegion")?.value ?? "";
  const [region, setRegion] = useState(params.region ?? savedArea);
  const [district, setDistrict] = useState(params.district ?? draft.intakeContext?.facts.find(fact => fact.field === "searchDistrict")?.value ?? "");
  const [kind, setKind] = useState<ProviderType>("paralegal");
  const [onlineOnly, setOnlineOnly] = useState(false);
  const [compare, setCompare] = useState<string[]>([]);
  const [areaOpen, setAreaOpen] = useState(false);
  const [detectedArea, setDetectedArea] = useState<{ region: string; district: string; capturedAt: number }>();
  const [point, setPoint] = useState<Point>();
  const [locating, setLocating] = useState(false);
  const [freshTick, setFreshTick] = useState(Date.now());
  const [locationAttempt, setLocationAttempt] = useState(0);
  const manual = useRef(Boolean(params.region));
  const issue = resolveHelpIssue(params.issue ?? "");
  const goal = helpGoals.find(item => item.value === params.goal);
  const search = typeof params.search === "string" ? params.search.trim().slice(0, 100) : "";

  useFocusEffect(useCallback(() => {
    if (manual.current) return;
    let active = true;
    let pending = false;
    async function refresh(prompt: boolean) {
      if (!active || manual.current || pending || (Platform.OS !== "web" && AppState.currentState !== "active")) return;
      pending = true;
      if (prompt) setLocating(true);
      try {
        const permission = prompt
          ? await Location.requestForegroundPermissionsAsync()
          : await Location.getForegroundPermissionsAsync();
        if (!active || manual.current) return;
        if (!permission.granted) { setPoint(undefined); return; }
        const position = await withRequestDeadline(Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        }), 8000);
        if (!active || manual.current) return;
        const now = Date.now();
        if (position.coords.accuracy != null && position.coords.accuracy > 2_000) return;
        if (position.timestamp <= now && now - position.timestamp < MAX_LOCATION_AGE) {
          setPoint({ latitude: position.coords.latitude, longitude: position.coords.longitude, capturedAt: position.timestamp });
          setFreshTick(now);
        }
        if (Platform.OS === "web") return;
        const [place] = await withRequestDeadline(Location.reverseGeocodeAsync(position.coords), 2500).catch(() => []);
        if (!active || manual.current) return;
        const parts = [place?.region, place?.city, place?.subregion, place?.district].filter(Boolean).join(" ").toLowerCase();
        const found = regionOptions.find(option => parts.includes(option.value.toLowerCase()));
        if (found) {
          const localDistrict = districtOptions(found.value, []).find(option => parts.includes(option.value.toLowerCase()));
          setDetectedArea({ region: found.value, district: localDistrict?.value ?? "", capturedAt: position.timestamp });
        } else {
          setDetectedArea(undefined);
        }
      } catch {
        // Keep the chosen area available when positioning fails.
      } finally {
        pending = false;
        if (active) setLocating(false);
      }
    }
    void refresh(true);
    const timer = setInterval(() => {
      setFreshTick(Date.now());
      void refresh(false);
    }, 60_000);
    return () => { active = false; clearInterval(timer); };
  }, [locationAttempt]));

  const origin = point && freshTick - point.capturedAt < MAX_LOCATION_AGE
    ? { latitude: point.latitude, longitude: point.longitude }
    : undefined;
  const area = origin ? (detectedArea?.capturedAt === point?.capturedAt ? detectedArea : undefined) : region ? { region, district } : undefined;
  const pickerRegion = area?.region ?? region;
  const pickerDistrict = area?.district ?? district;
  const serviceSearch = usePublicDirectoryQuery(api.justiceServices.listPublicServices, {
    origin,
    radiusKm: origin ? 40 : undefined,
    region: origin ? undefined : region || undefined,
    district: origin ? undefined : district || undefined,
    issueCategory: issue?.key || undefined,
    serviceType: goal?.serviceType,
    providerType: kind === "all" || kind === "paralegal" ? undefined : kind,
    search: search || undefined,
  }, { enabled: kind !== "paralegal" && Boolean(origin || region || search) });

  function chooseArea(nextRegion: string, nextDistrict: string) {
    manual.current = true;
    setPoint(undefined);
    setLocating(false);
    setRegion(nextRegion);
    setDistrict(nextDistrict);
    updateDraft({ region: nextRegion, district: nextDistrict }, { area: "search", origin: "directory_hint" });
  }

  function askForHelp() {
    updateDraft({ region: area?.region ?? "", district: area?.district ?? "", ...(issue?.key ? {issueCategory:issue.key,issueDetail:issue.id} : {}), ...(goal ? {helpGoal:goal.value} : {}) }, { area: "search", origin: "directory_hint" });
    router.push("/intake");
  }

  return <Screen>
    <CivicPageHeader back compact title={t("Tafuta msaada", "Find help")} actionIcon="bookmark-outline" actionLabel={t("Huduma nilizohifadhi", "Saved help")} onAction={() => router.push("/saved-services")} />
    <View style={styles.helpArtwork}>
      <CivicIllustration pose={kind === "paralegal" ? "contact" : "location"} size={64} />
      <Text style={styles.artworkTitle}>{kind === "paralegal"
        ? t("Msaada karibu nawe", "Help near you")
        : t("Huduma katika eneo lako", "Services in your area")}</Text>
    </View>
    <View style={styles.controls}>
      <View style={styles.toolbar}>
        <View style={styles.kind}>
          <IntakeSelect compact label={t("Aina ya msaada", "Type of help")} value={kind} sw={sw} onChange={value => {setKind(value as ProviderType);setCompare([]);}} options={[
            { value: "paralegal", label: t("Wasaidizi wa kisheria", "Paralegals") },
            { value: "legal_aid_provider", label: t("Vituo vya msaada", "Legal aid centres") },
            { value: "government_office", label: t("Ofisi za serikali", "Government offices") },
            { value: "court_or_tribunal", label: t("Mahakama na mabaraza", "Courts and tribunals") },
            { value: "protection_service", label: t("Huduma za ulinzi", "Protection services") },
            { value: "all", label: t("Huduma zote", "All services") },
          ]} />
        </View>
        {kind === "paralegal" ? <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: onlineOnly }} style={[styles.filter, onlineOnly && styles.filterActive]} onPress={() => setOnlineOnly(value => !value)}>
          <View style={styles.dot} /><Text style={styles.link}>{t("Mtandaoni", "Online")}</Text>
        </Pressable> : null}
      </View>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: areaOpen }} style={styles.area} onPress={() => setAreaOpen(value => !value)}>
        <Ionicons name="location-outline" size={18} color={colors.teal} />
        <Text style={styles.areaText}>{locating ? t("Inatafuta eneo…", "Checking location…") : origin ? t("Karibu nami", "Near me") : [district, region].filter(Boolean).join(", ") || t("Chagua eneo", "Choose an area")}</Text>
        <Text style={styles.link}>{t("Badili", "Change")}</Text>
      </Pressable>
      {areaOpen || (!origin && !region && !locating) ? <View>
        <Button variant="quiet" label={t("Tumia eneo la sasa", "Use current location")} disabled={locating} onPress={() => { manual.current = false; setLocationAttempt(value => value + 1); }} />
        <IntakeSelect compact sw={sw} label={t("Mkoa", "Region")} value={pickerRegion} options={regionOptions} onChange={value => chooseArea(value, "")} />
        {pickerRegion ? <IntakeSelect compact sw={sw} label={t("Wilaya", "District")} value={pickerDistrict} options={[{ value: "", label: t("Wilaya zote", "All districts") }, ...districtOptions(pickerRegion, [], pickerDistrict)]} onChange={value => chooseArea(pickerRegion, value)} /> : null}
      </View> : null}
    </View>
    {kind === "paralegal" ? (origin || area || search ? <ParalegalSearchResults region={area?.region ?? ""} district={area?.district ?? ""} origin={origin} onlineOnly={onlineOnly} search={search} issue={issue?.key ?? ""} onChangeSearch={() => setAreaOpen(true)} onEscalate={askForHelp} /> : <>
      {locating ? <BrandLoading compact task="services" /> : null}
      <Button variant="quiet" label={t("Omba msaada", "Ask for help")} onPress={askForHelp} />
    </>) : <>
      {serviceSearch.failed ? <DirectoryConnectionError sw={sw} retry={serviceSearch.retry} /> : serviceSearch.data === undefined && (origin || region || search) ? <BrandLoading compact task="services" /> : null}
      {serviceSearch.data?.map(service => <View key={String(service._id)}><Pressable accessibilityRole="button" style={styles.result} onPress={() => router.push({ pathname: "/service/[id]", params: { id: String(service._id) } })}>
        <ProviderThumbnail kind={service.servicePointType} name={service.name} size={44} />
        <View style={styles.kind}><Text style={styles.title}>{service.name}</Text><Text style={styles.meta}>{[service.district, service.region].filter(Boolean).join(", ")}{service.distanceKm != null ? ` · ${service.distanceKm.toFixed(1)} km` : ""}</Text><Text style={styles.meta}>{directoryIntakeLabel(service.currentIntakeState, locale)}</Text></View>
        <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
      </Pressable>
      {(serviceSearch.data?.length ?? 0)>1 ? <Pressable accessibilityRole="checkbox" accessibilityState={{checked:compare.includes(String(service._id))}} style={styles.area} onPress={()=>{
        const id=String(service._id);
        setCompare(current=>current.includes(id)?current.filter(item=>item!==id):current.length<3?[...current,id]:current);
      }}><Ionicons name={compare.includes(String(service._id))?"checkbox-outline":"square-outline"} size={18} color={colors.teal}/><Text style={styles.link}>{t("Linganisha","Compare")}</Text></Pressable>:null}
      </View>)}
      {compare.length>1 ? <Button variant="secondary" label={t("Linganisha huduma","Compare services")} onPress={()=>router.push({pathname:"/compare-services",params:{ids:compare.join(",")}})}/>:null}
      {serviceSearch.data?.length === 0 ? <Text style={styles.empty}>{t("Hakuna huduma iliyoorodheshwa hapa. Jaribu eneo jingine.", "No listed service here. Try another area.")}</Text> : null}
      <Button variant="quiet" label={t("Omba msaada", "Ask for help")} onPress={askForHelp} />
    </>}
  </Screen>;
}

const styles = StyleSheet.create({
  helpArtwork: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 8, marginBottom: 8 },
  artworkTitle: { flex: 1, fontFamily: type.semibold, fontSize: 16, color: colors.ink },
  controls: { gap: 4, paddingBottom: 8 },
  toolbar: { flexDirection: "row", alignItems: "center", gap: 10 },
  kind: { flex: 1, minWidth: 0 },
  filter: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, borderRadius: 12 },
  filterActive: { backgroundColor: "#E9F5F0" },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.teal },
  link: { fontFamily: type.medium, fontSize: 13, color: colors.burgundy },
  area: { flexDirection: "row", alignItems: "center", gap: 7, minHeight: 44 },
  areaText: { flex: 1, fontFamily: type.regular, fontSize: 13, color: colors.inkMuted },
  result: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  title: { fontFamily: type.semibold, fontSize: 16, lineHeight: 23, color: colors.ink },
  meta: { fontFamily: type.regular, fontSize: 12, lineHeight: 19, color: colors.inkMuted },
  empty: { paddingVertical: 20, fontFamily: type.regular, color: colors.inkMuted },
});
export default FindServicesScreen;

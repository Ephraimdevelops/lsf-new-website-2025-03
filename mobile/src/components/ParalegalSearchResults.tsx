import { useAction, useQuery } from "convex/react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { router, useFocusEffect } from "expo-router";
import type { FunctionReturnType } from "convex/server";
import Ionicons from "@expo/vector-icons/Ionicons";
import { api } from "../backend/api";
import { usePublicDirectoryQuery } from "../backend/usePublicDirectoryQuery";
import { withRequestDeadline } from "../backend/requestDeadline";
import { matchesParalegalArea } from "../../../convex/lib/paralegalSearch";
import { useLanguage } from "../i18n";
import { colors, type } from "../theme";
import { Button } from "./Button";
import { BrandLoading } from "./BrandLoading";
import { ProviderThumbnail } from "./ProviderThumbnail";

type Page = FunctionReturnType<typeof api.paralegals.searchPublishedDirectory>;
export function ParalegalSearchResults({ region, district, search, issue, origin, onlineOnly=false, onChangeSearch, onEscalate }: { region: string; district: string; search: string; issue: string; origin?: {latitude:number;longitude:number}; onlineOnly?: boolean; onChangeSearch?: () => void; onEscalate?: () => void }) {
  const { locale } = useLanguage(), sw = locale === "sw", t = (a:string,b:string) => sw?a:b;
  const capability = useQuery(api.ops.getSystemStatus, {});
  const available = capability?.publishedDirectorySearchAvailable === true;
  const find = useAction(api.paralegals.searchPublishedDirectory);
  const [presenceRefresh,setPresenceRefresh]=useState(0);
  useFocusEffect(useCallback(()=>{
    setPresenceRefresh(Date.now());
    const timer=setInterval(()=>setPresenceRefresh(Date.now()),45_000);
    return ()=>clearInterval(timer);
  },[]));
  const {data: registered, failed: registeredFailed, retry: retryRegistered} = usePublicDirectoryQuery(api.paralegals.listApprovedParalegals, { verifiedOnly: true, origin, refresh:presenceRefresh });
  const [page, setPage] = useState<Page>(), [busy,setBusy] = useState(false), [failed,setFailed] = useState(false), [retry,setRetry] = useState(0);
  const generation = useRef(0), lock=useRef(false);
  const trimmedRegion = region.trim();
  const key = JSON.stringify([trimmedRegion, district, search]);
  useEffect(() => {
    const current = ++generation.current;
    lock.current = false;
    setPage(undefined);
    setFailed(false);
    const canSearchPublished = available && trimmedRegion.length > 0 && !onlineOnly;
    setBusy(canSearchPublished);
    if (canSearchPublished) {
      lock.current = true;
      void withRequestDeadline(find({ region: trimmedRegion, district: district || undefined, search: search.trim() || undefined }))
        .then(result => { if (generation.current === current) setPage(result); })
        .catch(() => { if (generation.current === current) setFailed(true); })
        .finally(() => { if (generation.current === current) { lock.current = false; setBusy(false); } });
    }
    return () => { generation.current++; };
  }, [available, key, retry, find, trimmedRegion, district, search, onlineOnly]);
  async function more() {
    if (onlineOnly || page?.nextOffset == null || lock.current || !trimmedRegion) return;
    const current = generation.current; lock.current = true; setBusy(true); setFailed(false);
    try { const next = await withRequestDeadline(find({ region: trimmedRegion, district: district || undefined, search: search.trim() || undefined, offset: page.nextOffset })); if (generation.current === current) { if (!next.available) { setFailed(true); return; } setPage(previous => ({ ...next, contacts: [...(previous?.contacts ?? []), ...next.contacts].filter((row, index, all) => all.findIndex(item => item.sourceId === row.sourceId) === index) })); } }
    catch { if (generation.current === current) setFailed(true); }
    finally { if (generation.current === current) { lock.current = false; setBusy(false); } }
  }
  const people = (registered ?? []).filter(person =>
    (!onlineOnly || person.presence === "online") &&
    (origin ? (person.distanceKm !== null ? person.distanceKm <= 40 : !!trimmedRegion && matchesParalegalArea(person, trimmedRegion, district)) : (!trimmedRegion || matchesParalegalArea(person, trimmedRegion, district))) &&
    (!search.trim() || [person.fullName, person.district, person.region, ...(person.specializations ?? [])].join(" ").toLowerCase().includes(search.trim().toLowerCase()))
  ).sort((a,b) => Number(b.presence === "online") - Number(a.presence === "online") ||
    (a.distanceKm ?? Infinity) - (b.distanceKm ?? Infinity) || a.fullName.localeCompare(b.fullName));

  const phoneKey = (phone: string) => { const digits = phone.replace(/\D/g, ""); return digits.startsWith("0") ? "255" + digits.slice(1) : digits; };
  const phones = new Set(people.map(person => phoneKey(person.phone ?? "")));
  const published = (onlineOnly ? [] : page?.contacts ?? []).filter(person => !phones.has(phoneKey(person.phone)));
  const loading = busy || (registered === undefined && !registeredFailed) || capability === undefined || (available && trimmedRegion.length > 0 && !onlineOnly && page === undefined && !failed);
  async function call(phone: string) { try { await Linking.openURL('tel:' + phone.replace(/[^\d+]/g, '')); } catch { setFailed(true); } }
  const hasResults = people.length > 0 || published.length > 0;
  return <View style={styles.list}>
    {hasResults ? (
      <Text style={styles.guidanceText}>
        {origin ? t("Walio mtandaoni kwanza, kisha kwa umbali unaokadiriwa.", "Online first, then by estimated distance where available.") : trimmedRegion ? t("Wasaidizi wa eneo lililoorodheshwa.", "Paralegals by listed area.") : t("Chagua eneo kupanga matokeo ya karibu.", "Choose an area for nearby results.")}
      </Text>
    ) : null}
    {people.map(person => <View key={person._id} style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t("Angalia wasifu wa", "View profile of")} ${person.fullName}`} style={styles.row} onPress={() => router.push({ pathname: '/paralegal-profile', params: { id: person._id } })}>
        <ProviderThumbnail kind="paralegal" name={person.fullName} photoUri={person.photoUrl} size={48} />
        <View style={styles.copy}>
          <Text style={styles.name}>{person.fullName}</Text>
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={13} color={colors.inkMuted} />
            <Text style={styles.note}>{[person.district, person.region].filter(Boolean).join(', ')}{person.distanceKm != null ? ` · ~${Math.round(person.distanceKm)} km` : ""}</Text>
          </View>
          <View style={styles.badgePill}><Text style={styles.badge}>{t("Ameidhinishwa na LSF", "LSF approved")}{person.presence === "online" ? t(" · Mtandaoni"," · Online") : ""}</Text></View>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
      </Pressable>
      <View style={styles.actions}>
        {person.phone ? (
          <Pressable accessibilityRole="button" accessibilityLabel={`${t("Piga simu kwa", "Call")} ${person.fullName}`} style={styles.callButton} onPress={() => void call(person.phone!)}>
            <Ionicons name="call-outline" size={16} color={colors.burgundy} />
            <Text style={styles.phone}>{person.phone}</Text>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" style={styles.profileButton} onPress={() => router.push({ pathname: '/paralegal-profile', params: { id: person._id } })}>
          <Text style={styles.profileButtonText}>{t("Angalia wasifu", "View profile")}</Text>
          <Ionicons name="arrow-forward" size={15} color={colors.teal} />
        </Pressable>
      </View>
    </View>)}
    {published.map(person => <View key={person.sourceId} style={styles.card}>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t("Angalia wasifu wa", "View profile of")} ${person.fullName}`} style={styles.row} onPress={() => router.push({ pathname: '/paralegal-profile', params: { sourceId: person.sourceId } })}>
        <ProviderThumbnail kind="paralegal" name={person.fullName} size={48} />
        <View style={styles.copy}>
          <Text style={styles.name}>{person.fullName}</Text>
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={13} color={colors.inkMuted} />
            <Text style={styles.note}>{[person.ward, person.district, person.region].filter(Boolean).join(', ')}</Text>
          </View>
          <View style={styles.badgePill}><Text style={styles.badge}>{t("Orodha ya LSF · mawasiliano pekee", "LSF directory · contact only")}</Text></View>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.inkMuted} />
      </Pressable>
      <View style={styles.actions}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${t("Piga simu kwa", "Call")} ${person.fullName}`} style={styles.callButton} onPress={() => void call(person.phone)}>
          <Ionicons name="call-outline" size={16} color={colors.burgundy} />
          <Text style={styles.phone}>{person.phone}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" style={styles.profileButton} onPress={() => router.push({ pathname: '/paralegal-profile', params: { sourceId: person.sourceId } })}>
          <Text style={styles.profileButtonText}>{t("Angalia wasifu", "View profile")}</Text>
          <Ionicons name="arrow-forward" size={15} color={colors.teal} />
        </Pressable>
      </View>
    </View>)}
    {loading ? <BrandLoading compact task="services" /> : null}
    {page?.available === false ? <View style={styles.emptyCard}><Text accessibilityRole="alert" style={styles.note}>{t("Orodha ya umma haipatikani kwa sasa. Jaribu tena au fungua tovuti ya LSF.", "The public directory is unavailable right now. Retry or open LSF’s website.")}</Text></View> : null}
    {(failed || registeredFailed) ? <View style={styles.emptyCard}><Text accessibilityRole="alert" style={styles.note}>{t("Baadhi ya mawasiliano hayajapatikana. Jaribu tena.", "Some contacts could not load. Try again.")}</Text><Button variant="quiet" label={t("Jaribu tena", "Retry")} onPress={() => { setRetry(v => v + 1); retryRegistered(); }} /></View> : null}
    {!onlineOnly && page?.nextOffset != null ? <Button variant="secondary" label={t("Onyesha wengine", "Show more")} loading={busy} onPress={() => void more()} /> : null}
    {!loading && !failed && !registeredFailed && page?.available !== false && !hasResults ? (
      <View style={styles.emptyCard}>
        <Ionicons name="search-outline" size={28} color={colors.inkMuted} />
        <Text style={styles.emptyTitle}>{t("Hakuna matokeo", "No matches found")}</Text>
        <Text style={styles.note}>{trimmedRegion ? t("Jaribu eneo lingine, au omba msaada wa LSF.", "Try another area, or ask LSF to help you.") : t("Chagua mkoa wako ili kuona wasaidizi wa kisheria.", "Choose your region to see paralegals in your area.")}</Text>
        {onEscalate ? <Button label={t("Omba msaada", "Ask for help")} onPress={onEscalate} /> : null}
        {onChangeSearch ? (
          <Pressable accessibilityRole="button" style={styles.changeLink} onPress={onChangeSearch}>
            <Text style={styles.phone}>{t("Badili utafutaji", "Change search")}</Text>
          </Pressable>
        ) : null}
      </View>
    ) : null}
    {hasResults ? (
      <>
        <Button variant="quiet" label={t("Fungua orodha ya LSF", "Open LSF directory")} onPress={() => void Linking.openURL('https://lsftz.org/legal-help').catch(() => setFailed(true))} />
        {onEscalate ? <Button variant="secondary" label={t("Nisaidie kupata msaidizi", "Help me find a helper")} onPress={onEscalate} /> : null}
      </>
    ) : null}
  </View>;
}
const styles = StyleSheet.create({
  list: { gap: 4 },
  guidanceBanner: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingVertical: 10 },
  guidanceText: { flex: 1, fontFamily: type.regular, fontSize: 12.5, lineHeight: 18, color: colors.inkMuted },
  card: { paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line, backgroundColor: colors.surface, gap: 10 },
  actions: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", paddingTop: 2 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  copy: { flex: 1, gap: 3 },
  name: { fontFamily: type.semibold, fontSize: 16, lineHeight: 22, color: colors.ink },
  locationRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  note: { fontFamily: type.regular, fontSize: 12.5, lineHeight: 18, color: colors.inkMuted },
  badgePill: { alignSelf: "flex-start", marginTop: 2 },
  badge: { fontFamily: type.medium, fontSize: 11.5, color: colors.teal },
  callButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 6 },
  phone: { fontFamily: type.semibold, fontSize: 13.5, color: colors.burgundy },
  profileButton: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 5, marginLeft: "auto" },
  profileButtonText: { fontFamily: type.semibold, fontSize: 13, color: colors.teal },
  emptyCard: { alignItems: "center", gap: 10, paddingVertical: 32 },
  emptyTitle: { fontFamily: type.bold, fontSize: 17, color: colors.ink, textAlign: "center" },
  changeLink: { minHeight: 44, justifyContent: "center", paddingHorizontal: 12 },
  footnote: { fontFamily: type.regular, fontSize: 12, lineHeight: 18, color: colors.inkMuted, textAlign: "center", marginTop: 6 },
});

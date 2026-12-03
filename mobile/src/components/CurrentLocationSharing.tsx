import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { AppState, Switch, Text, View } from "react-native";
import * as Location from "expo-location";
import { useMutation, useQuery } from "convex/react";
import { api } from "../backend/api";
import { withRequestDeadline } from "../backend/requestDeadline";
import { useLanguage } from "../i18n";
import { colors, type } from "../theme";

const SharingContext = createContext<{
  enabled: boolean;
  setEnabled: (value: boolean) => void;
  sharing: boolean;
} | null>(null);

export function ParalegalLocationProvider({
  ready,
  children,
}: {
  ready: boolean;
  children: ReactNode;
}) {
  const [enabled, setEnabled] = useState(false);
  const [sharing, setSharing] = useState(false);
  const share = useMutation(api.paralegalLocation.share);
  const stop = useMutation(api.paralegalLocation.stop);
  const generation = useRef(0);
  const access = useQuery(
    api.users.currentAccess,
    ready && enabled ? {} : "skip",
  );
  const canShare =
    ready && enabled && access?.roles.includes("paralegal") === true;

  useEffect(() => {
    if (!ready) {
      setEnabled(false);
      setSharing(false);
    }
  }, [ready]);

  useEffect(() => {
    if (!canShare) return;
    let active = true;
    let pending = false;
    let prompted = false;
    const foreground = () =>
      AppState.currentState === "active" &&
      (typeof document === "undefined" ||
        document.visibilityState === "visible");

    async function refresh() {
      if (!active || !foreground() || pending) return;
      const current = ++generation.current;
      pending = true;
      try {
        const permission = prompted
          ? await Location.getForegroundPermissionsAsync()
          : await Location.requestForegroundPermissionsAsync();
        prompted = true;
        if (!active || generation.current !== current || !foreground()) return;
        if (!permission.granted) {
          setSharing(false);
          await stop({});
          return;
        }
        const { coords, timestamp } = await withRequestDeadline(
          Location.getCurrentPositionAsync({
            accuracy: Location.Accuracy.Balanced,
          }),
          10_000,
        );
        if (
          !active ||
          generation.current !== current ||
          !foreground() ||
          coords.accuracy === null
        )
          return;
        await share({
          latitude: coords.latitude,
          longitude: coords.longitude,
          accuracy: coords.accuracy,
          capturedAt: timestamp,
        });
        if (active && generation.current === current && foreground())
          setSharing(true);
        else if (!active || !foreground())
          await stop({}).catch(() => undefined);
      } catch {
        if (active && generation.current === current) setSharing(false);
      } finally {
        pending = false;
      }
    }

    function visibilityChanged() {
      if (foreground()) {
        void refresh();
        return;
      }
      generation.current += 1;
      setSharing(false);
      void stop({}).catch(() => undefined);
    }

    void refresh();
    const timer = setInterval(() => void refresh(), 60_000);
    const subscription = AppState.addEventListener("change", visibilityChanged);
    if (typeof document !== "undefined")
      document.addEventListener("visibilitychange", visibilityChanged);
    return () => {
      active = false;
      generation.current += 1;
      clearInterval(timer);
      subscription.remove();
      if (typeof document !== "undefined")
        document.removeEventListener("visibilitychange", visibilityChanged);
      void stop({}).catch(() => undefined);
    };
  }, [canShare, share, stop]);

  return (
    <SharingContext.Provider
      value={{ enabled, setEnabled, sharing: canShare && sharing }}
    >
      {children}
    </SharingContext.Provider>
  );
}

export function CurrentLocationSharing() {
  const status = useContext(SharingContext);
  const sw = useLanguage().locale === "sw";
  if (!status) return null;
  const label = sw
    ? "Shiriki eneo nikiwa kwenye programu"
    : "Share location while using the app";
  return (
    <View style={{ gap: 8, paddingVertical: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text style={{ flex: 1, fontFamily: type.medium, color: colors.ink }}>
          {label}
        </Text>
        <Switch
          accessibilityLabel={label}
          value={status.enabled}
          onValueChange={status.setEnabled}
        />
      </View>
      <Text style={{ fontFamily: type.regular, color: colors.inkMuted }}>
        {status.sharing
          ? sw
            ? "Umbali wa makadirio unaonekana kwenye utafutaji."
            : "Approximate distance is visible in search."
          : sw
            ? "Eneo likikosekana, utafutaji utatumia ofisi yako iliyothibitishwa."
            : "Search uses your verified office when a current location is unavailable."}
      </Text>
    </View>
  );
}

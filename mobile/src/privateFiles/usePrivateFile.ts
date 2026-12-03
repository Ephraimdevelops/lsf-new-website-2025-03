import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import {
  fetchPrivateFile,
  privateDownloadEndpoint,
  type PrivateFileReference,
} from "../../../shared/privateFileDelivery";
import { materializePrivateFile, onPrivateFileCacheInvalidated, type PrivateFileLease } from "./cache";
import { useAuth } from "../auth";
import { appConfig } from "../config";
import { plainError } from "../../../shared/plainLanguage";
import { useLanguage } from "../i18n";
export function usePrivateFile(
  reference: PrivateFileReference | null | undefined,
) {
  const { getToken, userId } = useAuth(),
    { locale } = useLanguage();
  const [uri, setUri] = useState<string | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const active = useRef(false),
    controller = useRef<AbortController | null>(null),
    lease = useRef<PrivateFileLease | null>(null);
  function clear() {
    active.current = false;
    controller.current?.abort();
    controller.current = null;
    const old = lease.current;
    lease.current = null;
    if (old) void old.dispose().catch(() => undefined);
  }
  useLayoutEffect(
    () => () => clear(),
    [userId, reference?.kind, reference?.id],
  );
  useLayoutEffect(() => onPrivateFileCacheInvalidated(() => {
    const focused = active.current;
    clear();
    active.current = focused;
    if (focused) { setUri(null); setBusy(false); }
  }), [userId, reference?.kind, reference?.id]);
  useFocusEffect(
    useCallback(() => {
      active.current = true;
      setUri(null);
      setBusy(false);
      setError("");
      return clear;
    }, [userId, reference?.kind, reference?.id]),
  );
  async function load() {
    if (!reference || !active.current || controller.current) return null;
    if (lease.current) return lease.current;
    const operation = new AbortController();
    controller.current = operation;
    setBusy(true);
    setError("");
    try {
      const token = await getToken({ template: "convex" });
      if (!token) throw Error("Sign in again to open this file.");
      if (operation.signal.aborted || !active.current) return null;
      const endpoint = privateDownloadEndpoint(
          appConfig.convexUrl,
          process.env.EXPO_PUBLIC_CONVEX_SITE_URL,
        ),
        blob = await fetchPrivateFile(
          endpoint,
          reference,
          token,
          operation.signal,
        );
      if (operation.signal.aborted || !active.current) return null;
      const result = await materializePrivateFile(blob, operation.signal);
      if (operation.signal.aborted || !active.current) {
        await result.dispose();
        return null;
      }
      const dispose = result.dispose;
      result.dispose = async () => {
        operation.abort();
        await dispose();
      };
      lease.current = result;
      setUri(result.uri);
      return result;
    } catch (caught) {
      if (active.current && !operation.signal.aborted)
        setError(
          plainError(
            caught,
            locale,
            locale === "sw"
              ? "Faili haipatikani. Kagua ruhusa zako ujaribu tena."
              : "File unavailable. Check your access and try again.",
          ),
        );
      return null;
    } finally {
      if (controller.current === operation) {
        controller.current = null;
        if (active.current) setBusy(false);
      }
    }
  }
  async function preview() {
    const result = await load();
    if (!result || !active.current) return;
    try {
      await result.preview();
    } catch (caught) {
      if (active.current)
        setError(
          plainError(
            caught,
            locale,
            locale === "sw"
              ? "Imeshindikana kufungua faili kwenye kifaa hiki."
              : "Could not open this file on this device.",
          ),
        );
    }
  }
  return { uri, busy, error, load, preview };
}

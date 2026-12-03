import { useAuth } from "@clerk/clerk-react";
import { useLayoutEffect, useRef, useState } from "react";
import {
  fetchPrivateFile,
  privateDownloadEndpoint,
  type PrivateFileReference,
} from "../../../shared/privateFileDelivery";
import { useLanguage } from "@/providers/LanguageProvider";
import { usePlainError } from "@/i18n/usePlainError";
export function PrivateVoicePlayer({
  download,
  url,
  label,
}: {
  download?: PrivateFileReference | null;
  url?: string | null;
  label?: string;
}) {
  const { getToken, userId } = useAuth(),
    { locale } = useLanguage(),
    readError = usePlainError();
  const [source, setSource] = useState<string | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const alive = useRef(true),
    operation = useRef<AbortController | null>(null),
    objectUrl = useRef<string | null>(null);
  useLayoutEffect(() => {
    alive.current = true;
    setSource(null);
    setBusy(false);
    setError("");
    return () => {
      alive.current = false;
      operation.current?.abort();
      operation.current = null;
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
    };
  }, [userId, download?.kind, download?.id]);
  async function load() {
    if (
      !download ||
      download.kind !== "case_voice" ||
      !alive.current ||
      operation.current ||
      source
    )
      return;
    const controller = new AbortController();
    operation.current = controller;
    setBusy(true);
    setError("");
    try {
      const token = await getToken({ template: "convex" });
      if (!token) throw Error("Sign in again to open this file.");
      if (!alive.current || controller.signal.aborted) return;
      const endpoint = privateDownloadEndpoint(
          import.meta.env.VITE_CONVEX_URL ||
            import.meta.env.VITE_NEXT_PUBLIC_CONVEX_URL ||
            "",
          import.meta.env.VITE_CONVEX_SITE_URL,
        ),
        blob = await fetchPrivateFile(
          endpoint,
          download,
          token,
          controller.signal,
        );
      if (!alive.current || controller.signal.aborted) return;
      const value = URL.createObjectURL(blob);
      objectUrl.current = value;
      setSource(value);
    } catch (caught) {
      if (alive.current && !controller.signal.aborted)
        setError(
          readError(
            caught,
            "Could not load this voice note. Check your access and try again.",
          ),
        );
    } finally {
      if (operation.current === controller) {
        operation.current = null;
        if (alive.current) setBusy(false);
      }
    }
  }
  const title = label ?? (locale === "sw" ? "Ujumbe wa sauti" : "Voice note");
  if (!download)
    return url ? (
      <audio
        controls
        preload="none"
        src={url}
        aria-label={title}
        className="mt-2 w-full max-w-full"
      />
    ) : null;
  return (
    <div className="mt-2 space-y-2">
      {source ? (
        <audio
          controls
          preload="none"
          src={source}
          aria-label={title}
          className="w-full max-w-full"
        />
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => void load()}
          className="min-h-11 text-sm font-semibold text-primary underline"
        >
          {busy
            ? locale === "sw"
              ? "Inapakia sauti…"
              : "Loading voice note…"
            : locale === "sw"
              ? "Fungua ujumbe wa sauti"
              : "Open voice note"}
        </button>
      )}
      {error ? (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

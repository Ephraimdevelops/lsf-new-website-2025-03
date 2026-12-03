import { useAuth } from "@clerk/clerk-react";
import { useLayoutEffect, useRef, useState } from "react";
import {
  fetchPrivateFile,
  privateDownloadEndpoint,
  type PrivateFileReference,
} from "../../../shared/privateFileDelivery";
import { useLanguage } from "@/providers/LanguageProvider";
import { usePlainError } from "@/i18n/usePlainError";

type Props = {
  download?: PrivateFileReference | null;
  url?: string | null;
  name?: string;
  label?: string;
  className?: string;
};
export function PrivateFileOpen({
  download,
  url,
  name = "document",
  label,
  className = "text-primary underline",
}: Props) {
  const { getToken, userId } = useAuth(),
    { locale } = useLanguage(),
    readError = usePlainError();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const alive = useRef(true),
    operation = useRef<AbortController | null>(null),
    urls = useRef(new Set<string>());
  useLayoutEffect(() => {
    alive.current = true;
    setBusy(false);
    setError("");
    return () => {
      alive.current = false;
      operation.current?.abort();
      operation.current = null;
      for (const value of urls.current) URL.revokeObjectURL(value);
      urls.current.clear();
    };
  }, [userId, download?.kind, download?.id]);
  async function open() {
    if (!download || !alive.current || operation.current) return;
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
      );
      const blob = await fetchPrivateFile(
        endpoint,
        download,
        token,
        controller.signal,
      );
      if (!alive.current || controller.signal.aborted) return;
      const objectUrl = URL.createObjectURL(blob);
      urls.current.add(objectUrl);
      const anchor = document.createElement("a");
      anchor.href = objectUrl;
      anchor.download =
        name.replace(/[\u0000-\u001f\u007f/\\]/g, "").slice(0, 140) ||
        "document";
      anchor.rel = "noopener noreferrer";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setTimeout(() => {
        URL.revokeObjectURL(objectUrl);
        urls.current.delete(objectUrl);
      }, 60000);
    } catch (caught) {
      if (alive.current && !controller.signal.aborted)
        setError(
          readError(
            caught,
            "Could not open this file. Check your access and try again.",
          ),
        );
    } finally {
      if (operation.current === controller) {
        operation.current = null;
        if (alive.current) setBusy(false);
      }
    }
  }
  const text = label ?? (locale === "sw" ? "Fungua faili" : "Open file");
  if (download)
    return (
      <span className="inline-flex flex-col gap-2">
        <button
          type="button"
          className={`min-h-11 text-sm ${className}`}
          disabled={busy}
          onClick={() => void open()}
        >
          {busy ? (locale === "sw" ? "Inapakua…" : "Downloading…") : text}
        </button>
        {error ? (
          <span role="alert" className="text-sm text-red-700">
            {error}
          </span>
        ) : null}
      </span>
    );
  return url ? (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={className}
    >
      {text}
    </a>
  ) : null;
}

import { parsePrivateFileReference } from "../../shared/privateFileDelivery";
export function privateFileHeaders(origin: string | null) {
  const headers = new Headers({
    "Cache-Control": "private, no-store, max-age=0",
    Pragma: "no-cache",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    Vary: "Origin",
  });
  if (origin) headers.set("Access-Control-Allow-Origin", origin);
  return headers;
}
export function permittedPrivateFileOrigin(
  origin: string | null,
  configured: string | undefined,
) {
  if (!origin) return true;
  return (configured ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean)
    .some((value) => {
      try {
        const url = new URL(value);
        return (
          value === origin &&
          url.origin === value &&
          !url.username &&
          !url.password &&
          (url.protocol === "https:" ||
            (url.protocol === "http:" &&
              ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)))
        );
      } catch {
        return false;
      }
    });
}
export async function readPrivateFileReference(request: Request) {
  if (
    request.headers.get("content-type")?.split(";")[0].trim() !==
      "application/json" ||
    !request.body
  )
    throw Error("Invalid file request.");
  const reader = request.body.getReader(),
    chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > 1024) {
        await reader.cancel();
        throw Error("Invalid file request.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const bytes = new Uint8Array(total);
  let position = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, position);
    position += chunk.byteLength;
  }
  return parsePrivateFileReference(
    JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes)),
  );
}
export function privateFileDisposition(name: string, voice = false) {
  const clean =
    name.replace(/[\u0000-\u001f\u007f/\\\ud800-\udfff]/g, "").slice(0, 140) ||
    "document";
  return `${voice ? "inline" : "attachment"}; filename="${voice ? "voice-note" : "document"}"; filename*=UTF-8''${encodeURIComponent(clean).replace(/['()*]/g, (char) => "%" + char.charCodeAt(0).toString(16).toUpperCase())}`;
}

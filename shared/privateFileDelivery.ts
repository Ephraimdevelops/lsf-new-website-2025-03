export const PRIVATE_FILE_KINDS = [
  "case_document",
  "case_voice",
  "personal_document",
  "request_attachment",
  "referral_consent",
  "application_identity",
  "application_certificate",
  "application_resume",
  "ai_source",
  "research_original",
  "research_indexing",
] as const;
export type PrivateFileKind = (typeof PRIVATE_FILE_KINDS)[number];
export type PrivateFileReference = { kind: PrivateFileKind; id: string };
export const MAX_PRIVATE_FILE_BYTES = 20 * 1024 * 1024;
// Archive originals were admitted up to 50 MiB; ordinary private files stay at 20 MiB.
export function privateFileByteLimit(kind: PrivateFileKind) {
  return kind === "research_original" ? 50 * 1024 * 1024 : kind === "ai_source" || kind === "research_indexing" ? 15 * 1024 * 1024 : MAX_PRIVATE_FILE_BYTES;
}
export function parsePrivateFileReference(
  value: unknown,
): PrivateFileReference {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw Error("Invalid file reference.");
  const object = value as Record<string, unknown>;
  if (
    Object.keys(object).length !== 2 ||
    !PRIVATE_FILE_KINDS.includes(object.kind as PrivateFileKind) ||
    typeof object.id !== "string" ||
    !/^[-a-zA-Z0-9_:]{1,160}$/.test(object.id)
  )
    throw Error("Invalid file reference.");
  return { kind: object.kind as PrivateFileKind, id: object.id };
}
export function privateDownloadEndpoint(
  convexUrl: string,
  explicitSiteUrl?: string,
) {
  const source = explicitSiteUrl?.trim() || convexUrl.trim();
  const url = new URL(source);
  if (!explicitSiteUrl) {
    if (!url.hostname.endsWith(".convex.cloud"))
      throw Error("Configure the private file HTTP endpoint.");
    url.hostname = url.hostname.replace(/\.convex\.cloud$/, ".convex.site");
  }
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/"
  )
    throw Error("Invalid private file HTTP endpoint.");
  return new URL("/private-file", url).toString();
}
export async function fetchPrivateFile(
  endpoint: string,
  reference: PrivateFileReference,
  token: string,
  signal?: AbortSignal,
): Promise<Blob> {
  if (!token || token.length > 16384)
    throw Error("Sign in again to open this file.");
  const body = parsePrivateFileReference(reference);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
    credentials: "omit",
    cache: "no-store",
    redirect: "error",
    referrerPolicy: "no-referrer",
    signal,
  });
  if (!response.ok)
    throw Error(
      response.status === 401
        ? "Sign in again to open this file."
        : "File unavailable. Check your access and try again.",
    );
  const limit = privateFileByteLimit(body.kind);
  const length = Number(response.headers.get("Content-Length"));
  if (Number.isFinite(length) && length > limit)
    throw Error("File exceeds the private download limit.");
  const blob = await response.blob();
  if (!blob.size || blob.size > limit)
    throw Error("File unavailable or too large.");
  return blob;
}

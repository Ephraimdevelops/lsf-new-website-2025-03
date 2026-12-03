import { Directory, File, Paths } from "expo-file-system";
import { Platform } from "react-native";
import { MAX_PRIVATE_FILE_BYTES } from "../../../shared/privateFileDelivery";
export type PrivateFileLease = {
  uri: string;
  mime: string;
  dispose: () => Promise<void>;
  preview: () => Promise<void>;
};
let directory: Directory | undefined;
let dirty = true;
let generation = 0;
let tail: Promise<void> = Promise.resolve();
const listeners = new Set<() => void>();
const webUrls = new Set<string>();
// Serialize writes, deletions and sweeps so an old write cannot recreate a
// previous account's file after its directory was removed.
function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const result = tail.then(operation);
  tail = result.then(() => undefined, () => undefined);
  return result;
}
function invalidate() {
  generation++;
  for (const uri of webUrls) URL.revokeObjectURL(uri);
  webUrls.clear();
  for (const listener of [...listeners]) {
    try { listener(); } catch { /* A UI listener must not stop the safety sweep. */ }
  }
}
function cleanupFailed() {
  if (!dirty) { dirty = true; invalidate(); }
}
async function readyDirectory() {
  directory ??= new Directory(Paths.cache, "haki-private-files-v1");
  if (dirty || !directory.exists) {
    if (directory.exists) await directory.delete();
    await directory.create();
    dirty = false;
  }
  return directory;
}
export function onPrivateFileCacheInvalidated(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
// One dedicated directory; never sweep picked uploads, general cache or drafts.
export function preparePrivateFileCache() {
  return serialize(readyDirectory);
}
export function resetPrivateFileCache(): Promise<void> {
  dirty = true;
  invalidate(); // Abort visible leases immediately, before awaiting disk work.
  return serialize(async () => {
    if (Platform.OS !== "web") await readyDirectory();
  });
}
export async function materializePrivateFile(
  blob: Blob,
  signal: AbortSignal,
): Promise<PrivateFileLease> {
  if (signal.aborted || !blob.size || blob.size > MAX_PRIVATE_FILE_BYTES)
    throw Error("File unavailable.");
  const epoch = generation;
  if (Platform.OS === "web") {
    const uri = URL.createObjectURL(blob);
    webUrls.add(uri);
    let removed = false;
    return {
      uri,
      mime: blob.type,
      dispose: async () => {
        if (!removed) {
          removed = true;
          webUrls.delete(uri);
          URL.revokeObjectURL(uri);
        }
      },
      preview: async () => {
        if (signal.aborted || removed || epoch !== generation) throw Error("File unavailable.");
        const anchor = document.createElement("a");
        anchor.href = uri;
        anchor.download = "document";
        anchor.rel = "noopener noreferrer";
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
      },
    };
  }
  return serialize(async () => {
    const current = () => !signal.aborted && epoch === generation;
    if (!current()) throw Error("File unavailable.");
    const directory = await readyDirectory();
    if (!current()) throw Error("File unavailable.");
    const extensions: Record<string, string> = {
      "application/pdf": "pdf",
      "application/msword": "doc",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
        "docx",
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "text/plain": "txt",
      "audio/mp4": "m4a",
      "audio/m4a": "m4a",
      "audio/mpeg": "mp3",
      "audio/webm": "webm",
      "audio/wav": "wav",
      "audio/x-wav": "wav",
      "audio/ogg": "ogg",
    };
    const file = new File(
      directory,
      `private-${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}.${extensions[blob.type] ?? "bin"}`,
    );
    let disposed = false;
    const remove = async () => {
      disposed = true;
      try { if (file.exists) await file.delete(); }
      catch (error) { cleanupFailed(); throw error; }
    };
    const dispose = () => { disposed = true; return serialize(remove); };
    try {
      const bytes = new Uint8Array(await blob.arrayBuffer());
      if (!current()) throw Error("File unavailable.");
      await file.create();
      if (!current()) throw Error("File unavailable.");
      await file.write(bytes);
      if (!current()) {
        await remove();
        throw Error("File unavailable.");
      }
      return {
        uri: file.uri,
        mime: blob.type,
        dispose,
        preview: async () => {
          if (!current() || disposed || dirty || !(await file.canPreview({ mimeType: blob.type })))
            throw Error("A file viewer is unavailable.");
          if (!current() || disposed || dirty) throw Error("File unavailable.");
          await file.preview({ mimeType: blob.type });
        },
      };
    } catch (error) {
      await remove().catch(() => undefined);
      throw error;
    }
  });
}

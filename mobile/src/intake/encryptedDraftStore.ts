// Every value, including the manifest/journal, is stored by the encrypted adapter.
// Small entries avoid platform Keychain value limits. The root changes only after
// all chunks exist; the journal makes interrupted writes/deletes recoverable.
export type EncryptedStringStore = {
  read: (key: string) => Promise<string | null>;
  write: (key: string, value: string) => Promise<void>;
  remove: (key: string) => Promise<void>;
};
type Generation = { id: string; count: number };
type Manifest = { format: "haki-draft-chunks-v1"; active: Generation };
type Journal = { next?: Generation; previous?: Generation };
const FORMAT = "haki-draft-chunks-v1";
const MAX_CHUNKS = 256;
const CHUNK_BYTES = 1000;

function generation(value: unknown): Generation {
  const g = value as Generation | undefined;
  if (!g || typeof g.id !== "string" || !/^[a-z0-9-]{1,80}$/.test(g.id) || !Number.isInteger(g.count) || g.count < 1 || g.count > MAX_CHUNKS) throw new Error("Invalid encrypted draft manifest.");
  return { id: g.id, count: g.count };
}
function manifest(raw: string | null): Generation | null {
  if (!raw) return null;
  const parsed = JSON.parse(raw);
  if (parsed?.format !== FORMAT) return null; // Existing single-entry drafts remain readable.
  return generation(parsed.active);
}
function chunks(value: string): string[] {
  const result: string[] = [];
  let part = "", size = 0;
  for (const char of value) {
    const code = char.codePointAt(0)!;
    const bytes = code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
    if (size + bytes > CHUNK_BYTES) { result.push(part); part = ""; size = 0; }
    part += char; size += bytes;
    if (result.length >= MAX_CHUNKS) throw new Error("Saved draft is too large. Remove unnecessary details or attachments.");
  }
  result.push(part);
  return result;
}
const chunkKey = (key: string, g: Generation, i: number) => `${key}.part.${g.id}.${i}`;

export function createEncryptedDraftStore(store: EncryptedStringStore): EncryptedStringStore {
  // The shared instance serialises reads, writes and removals for each owner.
  const queues = new Map<string, Promise<unknown>>();
  function serial<T>(key: string, action: () => Promise<T>): Promise<T> {
    const result = (queues.get(key) ?? Promise.resolve()).catch(() => {}).then(action);
    queues.set(key, result);
    void result.finally(() => { if (queues.get(key) === result) queues.delete(key); }).catch(() => {});
    return result;
  }
  async function removeParts(key: string, g: Generation) {
    for (let i = 0; i < g.count; i++) await store.remove(chunkKey(key, g, i));
  }
  async function recover(key: string, active: Generation | null) {
    const raw = await store.read(`${key}.journal`);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Journal;
    for (const candidate of [parsed.next, parsed.previous]) {
      if (!candidate) continue;
      const g = generation(candidate);
      if (g.id !== active?.id) await removeParts(key, g);
    }
    await store.remove(`${key}.journal`);
  }
  return {
    read: key => serial(key, async () => {
      const raw = await store.read(key);
      const active = manifest(raw);
      await recover(key, active);
      if (!active) return raw;
      const parts: string[] = [];
      for (let i = 0; i < active.count; i++) {
        const part = await store.read(chunkKey(key, active, i));
        if (part === null) throw new Error("Saved draft is incomplete. Your request has not been submitted.");
        parts.push(part);
      }
      return parts.join("");
    }),
    write: (key, value) => serial(key, async () => {
      const parts = chunks(value);
      const previous = manifest(await store.read(key));
      await recover(key, previous);
      const next: Generation = { id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`, count: parts.length };
      await store.write(`${key}.journal`, JSON.stringify({ next, previous: previous ?? undefined }));
      // On failure retain the old root and journal. A later operation removes
      // incomplete staging data before attempting another save.
      for (let i = 0; i < parts.length; i++) await store.write(chunkKey(key, next, i), parts[i]);
      await store.write(key, JSON.stringify({ format: FORMAT, active: next } satisfies Manifest));
      // A committed save remains successful if only housekeeping fails; recovery
      // will retry it without losing the newly saved draft.
      await recover(key, next).catch(() => {});
    }),
    remove: key => serial(key, async () => {
      const previous = manifest(await store.read(key));
      await recover(key, previous);
      if (previous) await store.write(`${key}.journal`, JSON.stringify({ previous }));
      await store.remove(key);
      // Deletion errors stay visible until encrypted remnants are removed.
      await recover(key, null);
    }),
  };
}

const maxAgeMs = 5 * 60_000;

export async function validClerkSmsSignature(secret: string, raw: string, headers: Headers, now = Date.now()) {
  const id = headers.get("svix-id");
  const timestamp = headers.get("svix-timestamp");
  const signature = headers.get("svix-signature");
  if (!secret.startsWith("whsec_") || !id || !timestamp || !/^\d+$/.test(timestamp)
      || !signature || Math.abs(now - Number(timestamp) * 1000) > maxAgeMs) return false;

  try {
    const bytes = Uint8Array.from(atob(secret.slice(6)), (byte) => byte.charCodeAt(0));
    const key = await crypto.subtle.importKey("raw", bytes, { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const payload = new TextEncoder().encode(id + "." + timestamp + "." + raw);
    for (const versioned of signature.split(" ")) {
      if (!/^v1,[A-Za-z0-9+/]{43}=$/.test(versioned)) continue;
      const candidate = Uint8Array.from(atob(versioned.slice(3)), (byte) => byte.charCodeAt(0));
      if (await crypto.subtle.verify("HMAC", key, candidate, payload)) return true;
    }
  } catch {
    return false;
  }
  return false;
}

export function clerkSmsEvent(raw: string, instanceId: string, now = Date.now()) {
  const event = JSON.parse(raw);
  const data = event?.data;
  if (event?.type !== "sms.created" || event.instance_id !== instanceId
      || typeof event.timestamp !== "number" || Math.abs(now - event.timestamp) > maxAgeMs
      || data?.delivered_by_clerk !== false || typeof data.id !== "string"
      || !/^[A-Za-z0-9_-]{1,50}$/.test(data.id) || typeof data.to_phone_number !== "string"
      || typeof data.message !== "string" || !data.message.trim() || data.message.length > 160) return null;
  return { reference: data.id as string, to: data.to_phone_number as string, text: data.message as string };
}

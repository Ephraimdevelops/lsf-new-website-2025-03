import { normalizeTanzanianMobile } from "../../shared/tanzaniaPhone";

const endpoint = "https://messaging-service.co.tz/api/sms/v2";

export function tanzanianSmsRecipient(number: string): string | null {
  return normalizeTanzanianMobile(number)?.slice(1) ?? null;
}

type SmsResult =
  | { status: "submitted" | "simulated" }
  | { status: "invalid" | "rejected" | "unconfirmed" };

type SmsConfig = { token: string; sender: string; mode: "sandbox" | "live" };

export async function submitNextSms(
  config: SmsConfig,
  message: { to: string; text: string; reference: string },
  transport: typeof fetch = fetch,
): Promise<SmsResult> {
  const to = tanzanianSmsRecipient(message.to);
  if (!to || !message.text.trim() || !/^[A-Za-z0-9_-]{1,50}$/.test(message.reference)
      || !config.token.trim() || !/^[A-Za-z0-9 ]{1,11}$/.test(config.sender)) {
    return { status: "invalid" };
  }
  const sandbox = config.mode === "sandbox";
  try {
    const response = await transport(endpoint + (sandbox ? "/test" : "") + "/text/single", {
      method: "POST",
      redirect: "error",
      signal: AbortSignal.timeout(8_000),
      headers: {
        Authorization: "Bearer " + config.token,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: config.sender,
        to: [to],
        text: message.text,
        reference: message.reference,
      }),
    });
    if (response.ok && response.headers.get("content-type")?.includes("application/json")) {
      const result: { messages?: Array<{ status?: { groupName?: string } }> } = await response.json();
      const status = result?.messages?.[0]?.status?.groupName;
      if (status === "PENDING") return { status: sandbox ? "simulated" : "submitted" };
      if (status === "REJECTED") return { status: "rejected" };
    }
    return { status: response.status >= 400 && response.status < 500 ? "rejected" : "unconfirmed" };
  } catch {
    // The provider may already have received the request. The caller must
    // reconcile an uncertain send before retrying.
    return { status: "unconfirmed" };
  }
}

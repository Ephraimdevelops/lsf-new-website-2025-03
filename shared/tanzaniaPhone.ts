/** Normalize a Tanzanian mobile number for Clerk and carrier delivery. */
export function normalizeTanzanianMobile(input: string): string | null {
  const compact = input.trim().replace(/[ ()-]/g, "");
  const digits = compact.startsWith("0") ? "255" + compact.slice(1) : compact.replace(/^\+/, "");
  return /^255[67]\d{8}$/.test(digits) ? "+" + digits : null;
}

type AccountPhone = { phoneNumber: string; verification?: { status?: string | null } | null };

export function verifiedAccountPhone(account?: {
  primaryPhoneNumber?: AccountPhone | null;
  phoneNumbers?: readonly AccountPhone[];
} | null): string | undefined {
  if (account?.primaryPhoneNumber?.verification?.status === "verified") {
    return account.primaryPhoneNumber.phoneNumber;
  }
  return account?.phoneNumbers?.find((phone) => phone.verification?.status === "verified")?.phoneNumber;
}

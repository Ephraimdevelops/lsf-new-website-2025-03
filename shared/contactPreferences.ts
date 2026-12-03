export type ContactPreference = { method: "in_app" } | { method: "phone"; phoneNumber: string };

export function suggestedContactPhone(preference: ContactPreference | null | undefined, accountPhone?: string) {
  return preference?.method === "phone" ? preference.phoneNumber : accountPhone;
}

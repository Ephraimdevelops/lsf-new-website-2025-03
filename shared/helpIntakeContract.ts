/** Shared submission readiness only. This does not establish matching or sharing consent. */
export const SIMPLIFIED_INTAKE_VERSION = 2 as const;

export type IntakeSubmissionFields = {
  intakeVersion?: 2;
  description?: string;
  region?: string;
  district?: string;
  desiredHelp?: string;
  safeContactMethod?: string;
  safeContactValue?: string;
  preferredLanguage?: string;
  preferredLanguageOther?: string;
  urgency?: string;
};

export type MissingIntakeField =
  | "description" | "region" | "district" | "desiredHelp"
  | "safeContactMethod" | "safeContactValue" | "preferredLanguage" | "preferredLanguageOther" | "urgency";

export function validSafeContactValue(method: string | undefined, value: unknown) {
  if (method === "in_app" || method === "none") return true;
  if (typeof value !== "string") return false;
  const text = value.trim();
  if (method === "email") return text.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);
  if (method !== "phone" && method !== "sms") return false;
  return /^\+?[0-9 ()-]+$/.test(text) && text.replace(/\D/g, "").length >= 7 && text.replace(/\D/g, "").length <= 15 && text.length <= 40;
}

/**
 * Legacy requests retain their existing desired-help requirement. Version 2
 * does not force a person to name a remedy before asking for assistance.
 * Location here is the confirmed incident/service jurisdiction area: a caller
 * must not fill it from an office address or an unconfirmed AI suggestion.
 * Identity, contact readiness, consent and provider eligibility remain server checks.
 */
export function intakeReadiness(
  input: IntakeSubmissionFields,
  options: { minimumDescriptionLength?: number; minimumDesiredHelpLength?: number } = {},
) {
  const missing: MissingIntakeField[] = [];
  const hasText = (value: unknown, minimum = 1) => typeof value === "string" && value.trim().length >= minimum;
  const descriptionMinimum = options.minimumDescriptionLength ?? (input.intakeVersion === SIMPLIFIED_INTAKE_VERSION ? 10 : 1);
  if (!hasText(input.description, descriptionMinimum)) missing.push("description");
  if (!hasText(input.region)) missing.push("region");
  if (!hasText(input.district)) missing.push("district");
  if (input.intakeVersion !== SIMPLIFIED_INTAKE_VERSION && !hasText(input.desiredHelp, options.minimumDesiredHelpLength ?? 1)) missing.push("desiredHelp");
  if (!["in_app", "phone", "sms", "email", "none"].includes(input.safeContactMethod ?? "")) missing.push("safeContactMethod");
  else if (input.intakeVersion === 2 && !validSafeContactValue(input.safeContactMethod, input.safeContactValue)) missing.push("safeContactValue");
  if (!["sw", "en", "both", "other"].includes(input.preferredLanguage ?? "")) missing.push("preferredLanguage");
  if (input.preferredLanguage === "other" && !hasText(input.preferredLanguageOther)) missing.push("preferredLanguageOther");
  if (!["standard", "urgent", "immediate_safety"].includes(input.urgency ?? "")) missing.push("urgency");
  return { ready: missing.length === 0, missing };
}

import { intakeReadiness, type IntakeSubmissionFields } from "./helpIntakeContract";

// Provenance describes a fact's origin, not authority to access or share data.
// A directory hint or AI suggestion remains unconfirmed until a user accepts it.
export const HELP_FACT_FIELDS = [
  "description", "issueCategory", "desiredHelp", "incidentRegion", "incidentDistrict",
  "searchRegion", "searchDistrict", "jurisdiction", "safeContactMethod",
  "preferredLanguage", "preferredLanguageOther", "urgency", "selectedServiceId",
] as const;
export type HelpFactField = typeof HELP_FACT_FIELDS[number];
export type HelpFactOrigin = "user" | "ai_suggestion" | "directory_hint" | "preference";
export type HelpFact = { field: HelpFactField; value: string; origin: HelpFactOrigin; confirmed: boolean };
export type ConfirmedHelpContext = {
  schemaVersion: 2;
  revision: number;
  facts: HelpFact[];
  reviewedRevision?: number;
};
const choices: Partial<Record<HelpFactField, readonly string[]>> = {
  issueCategory: ["employment", "land", "family", "safety", "consumer", "other", "unknown"],
  jurisdiction: ["national", "tanzania_mainland", "zanzibar"],
  safeContactMethod: ["in_app", "phone", "sms", "email", "none"],
  preferredLanguage: ["sw", "en", "both", "other"],
  urgency: ["standard", "urgent", "immediate_safety"],
};
const origins: readonly HelpFactOrigin[] = ["user", "ai_suggestion", "directory_hint", "preference"];
const limits: Partial<Record<HelpFactField, number>> = { description: 5000, desiredHelp: 1000, preferredLanguageOther: 80 };

function isField(value: unknown): value is HelpFactField {
  return typeof value === "string" && (HELP_FACT_FIELDS as readonly string[]).includes(value);
}
function cleanValue(field: HelpFactField, value: unknown) {
  if (typeof value !== "string" || value.length > (limits[field] ?? 100)) throw new Error("Invalid help fact: " + field);
  const text = value.trim();
  if (!text || (choices[field] && !choices[field]!.includes(text))) throw new Error("Invalid help fact: " + field);
  return text;
}

/** Decode persisted or client-supplied context, without trusting its shape/provenance. */
export function parseHelpContext(value: unknown): ConfirmedHelpContext {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid help context");
  const row = value as Record<string, unknown>;
  if (row.schemaVersion !== 2 || !Number.isSafeInteger(row.revision) || (row.revision as number) < 0 ||
      !Array.isArray(row.facts) || row.facts.length > HELP_FACT_FIELDS.length) throw new Error("Invalid help context");
  if (row.reviewedRevision !== undefined && (row.reviewedRevision !== row.revision || !Number.isSafeInteger(row.reviewedRevision))) throw new Error("Stale help review");
  const seen = new Set<string>();
  const facts: HelpFact[] = row.facts.map((item: unknown) => {
    if (!item || typeof item !== "object" || Array.isArray(item)) throw new Error("Invalid help fact");
    const fact = item as Record<string, unknown>;
    if (!isField(fact.field) || seen.has(fact.field) || !origins.includes(fact.origin as HelpFactOrigin) || typeof fact.confirmed !== "boolean") throw new Error("Invalid help fact");
    seen.add(fact.field);
    return {field:fact.field,value:cleanValue(fact.field,fact.value),origin:fact.origin as HelpFactOrigin,confirmed:fact.confirmed};
  });
  facts.sort((a,b) => HELP_FACT_FIELDS.indexOf(a.field)-HELP_FACT_FIELDS.indexOf(b.field));
  return {schemaVersion:2,revision:row.revision as number,facts,...(row.reviewedRevision !== undefined ? {reviewedRevision:row.reviewedRevision as number} : {})};
}

export function emptyHelpContext(): ConfirmedHelpContext {
  return {schemaVersion:2,revision:0,facts:[]};
}

/** Corrections invalidate review; AI cannot silently replace a confirmed fact. */
export function updateHelpFacts(
  current: ConfirmedHelpContext,
  changes: Partial<Record<HelpFactField, string | undefined>>,
  origin: HelpFactOrigin = "user",
): ConfirmedHelpContext {
  const context = parseHelpContext(current);
  if (!origins.includes(origin)) throw new Error("Invalid help fact origin");
  const byField = new Map(context.facts.map(fact => [fact.field, fact]));
  let changed = false;
  for (const [key, incoming] of Object.entries(changes)) {
    if (!isField(key)) throw new Error("Unsupported help fact");
    const old = byField.get(key);
    // Untrusted suggestions never downgrade or overwrite something confirmed.
    if (origin !== "user" && old?.confirmed) continue;
    if (incoming === undefined || incoming.trim() === "") {
      if (old) { byField.delete(key); changed = true; }
      continue;
    }
    const value = cleanValue(key, incoming);
    const fact: HelpFact = {field:key,value,origin,confirmed:origin === "user"};
    if (old && old.value === value && old.origin === fact.origin && old.confirmed === fact.confirmed) continue;
    byField.set(key, fact); changed = true;
  }
  if (!changed) return context;
  if (context.revision >= Number.MAX_SAFE_INTEGER) throw new Error("Help context revision limit");
  return {schemaVersion:2,revision:context.revision+1,facts:HELP_FACT_FIELDS.flatMap(field => byField.has(field) ? [byField.get(field)!] : [])};
}

/** Use only after an explicit user confirmation; never from model output alone. */
export function confirmHelpFacts(current: ConfirmedHelpContext, fields: readonly HelpFactField[]): ConfirmedHelpContext {
  const context = parseHelpContext(current);
  if (fields.some(field => !isField(field) || !context.facts.some(fact => fact.field === field))) throw new Error("Cannot confirm a missing fact");
  const selected = new Set(fields);
  if (!context.facts.some(fact => selected.has(fact.field) && !fact.confirmed)) return context;
  if (context.revision >= Number.MAX_SAFE_INTEGER) throw new Error("Help context revision limit");
  return {schemaVersion:2,revision:context.revision+1,facts:context.facts.map(fact => selected.has(fact.field) ? {...fact,confirmed:true} : fact)};
}

const submissionMap = {
  description:"description",issueCategory:"issueCategory",desiredHelp:"desiredHelp",
  region:"incidentRegion",district:"incidentDistrict",safeContactMethod:"safeContactMethod",
  preferredLanguage:"preferredLanguage",preferredLanguageOther:"preferredLanguageOther",
  urgency:"urgency",sourceServiceId:"selectedServiceId",
} as const;
export function helpContextSubmission(current: ConfirmedHelpContext, confirmedOnly = true) {
  const context = parseHelpContext(current);
  const values = new Map(context.facts.filter(fact => !confirmedOnly || fact.confirmed).map(fact => [fact.field, fact.value]));
  const result: Record<string,string|number|undefined> = {intakeVersion:2};
  for (const [key, field] of Object.entries(submissionMap)) {
    const value = values.get(field);
    result[key] = key === "issueCategory" && value === "unknown" ? undefined : value;
  }
  return result as IntakeSubmissionFields & {intakeVersion:2;issueCategory?:string;sourceServiceId?:string};
}

export function helpContextReadiness(current: ConfirmedHelpContext, contactValue?: string) {
  return intakeReadiness({...helpContextSubmission(current),safeContactValue:contactValue});
}

/** Review is distinct from service or destination-sharing consent. */
export function reviewHelpContext(current: ConfirmedHelpContext, contactValue?: string): ConfirmedHelpContext {
  const context = parseHelpContext(current);
  if (!helpContextReadiness(context,contactValue).ready) throw new Error("Confirm the missing request details before review");
  return {...context,reviewedRevision:context.revision};
}

export function assertHelpContextMatchesSubmission(current: ConfirmedHelpContext, input: IntakeSubmissionFields & {issueCategory?:string;sourceServiceId?:string}) {
  const fields = helpContextSubmission(current, false);
  for (const key of Object.keys(submissionMap) as (keyof typeof submissionMap)[]) {
    const actual = input[key]?.trim() || undefined;
    if (actual !== fields[key]) throw new Error("Request facts changed; review " + key);
  }
}

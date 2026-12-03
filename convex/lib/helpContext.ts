import { v } from "convex/values";

export const helpContextValidator = v.object({
  schemaVersion: v.literal(2),
  revision: v.number(),
  reviewedRevision: v.optional(v.number()),
  facts: v.array(v.object({
    field: v.union(
      v.literal("description"), v.literal("issueCategory"), v.literal("desiredHelp"),
      v.literal("incidentRegion"), v.literal("incidentDistrict"),
      v.literal("searchRegion"), v.literal("searchDistrict"), v.literal("jurisdiction"),
      v.literal("safeContactMethod"), v.literal("preferredLanguage"),
      v.literal("preferredLanguageOther"), v.literal("urgency"), v.literal("selectedServiceId"),
    ),
    value: v.string(),
    origin: v.union(v.literal("user"), v.literal("ai_suggestion"), v.literal("directory_hint"), v.literal("preference")),
    confirmed: v.boolean(),
  })),
});

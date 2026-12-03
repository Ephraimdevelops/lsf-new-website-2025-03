import { v } from "convex/values";
export const routingScopeValidator = v.object({
  jurisdiction: v.union(v.literal("tanzania_mainland"), v.literal("zanzibar"),v.literal("both")),
  areas: v.array(
    v.object({
      region: v.string(),
      districts: v.array(v.string()),
      allDistricts: v.boolean(),
    }),
  ),
  issues: v.array(
    v.union(
      v.literal("employment"),
      v.literal("land"),
      v.literal("family"),
      v.literal("consumer"),
      v.literal("other"),
    ),
  ),
  acceptsUnclassified: v.boolean(),
  languages: v.array(v.union(v.literal("sw"), v.literal("en"))),
});
export const routingAvailabilityValidator = v.union(
  v.literal("accepting"),
  v.literal("limited"),
  v.literal("paused"),
  v.literal("unavailable"),
);

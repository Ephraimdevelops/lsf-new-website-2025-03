// Routing makes no legal diagnosis. These are approved service capabilities,
// not keywords inferred from a biography or an imported directory listing.
export const ROUTING_ISSUES = [
  "employment",
  "land",
  "family",
  "consumer",
  "other",
] as const;
export type RoutingIssue = (typeof ROUTING_ISSUES)[number];
export type RoutingJurisdiction = "tanzania_mainland" | "zanzibar";
export type RoutingScope = {
  jurisdiction: RoutingJurisdiction | "both";
  areas: { region: string; districts: string[]; allDistricts: boolean }[];
  issues: RoutingIssue[];
  acceptsUnclassified: boolean;
  languages: ("sw" | "en")[];
};
export const MAINLAND_REGIONS = [
  "Arusha",
  "Dar es Salaam",
  "Dodoma",
  "Geita",
  "Iringa",
  "Kagera",
  "Katavi",
  "Kigoma",
  "Kilimanjaro",
  "Lindi",
  "Manyara",
  "Mara",
  "Mbeya",
  "Morogoro",
  "Mtwara",
  "Mwanza",
  "Njombe",
  "Pwani",
  "Rukwa",
  "Ruvuma",
  "Shinyanga",
  "Simiyu",
  "Singida",
  "Songwe",
  "Tabora",
  "Tanga",
] as const;
export const ZANZIBAR_REGIONS = [
  "Kaskazini Pemba",
  "Kaskazini Unguja",
  "Kusini Pemba",
  "Kusini Unguja",
  "Mjini Magharibi",
] as const;
export const routingAreaKey = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLowerCase();
export function jurisdictionForRegion(
  region: string,
): RoutingJurisdiction | undefined {
  const key = routingAreaKey(region);
  if (MAINLAND_REGIONS.some((name) => routingAreaKey(name) === key))
    return "tanzania_mainland";
  if (ZANZIBAR_REGIONS.some((name) => routingAreaKey(name) === key))
    return "zanzibar";
  return undefined;
}
export function normaliseRoutingScope(value: RoutingScope): RoutingScope {
  if (
    !["tanzania_mainland", "zanzibar", "both"].includes(value.jurisdiction) ||
    !Array.isArray(value.areas) ||
    !value.areas.length ||
    value.areas.length > 31 ||
    !Array.isArray(value.issues) ||
    value.issues.length > ROUTING_ISSUES.length ||
    value.issues.some((issue) => !ROUTING_ISSUES.includes(issue)) ||
    typeof value.acceptsUnclassified !== "boolean" ||
    (!value.issues.length && !value.acceptsUnclassified) ||
    !Array.isArray(value.languages) ||
    !value.languages.length ||
    value.languages.length > 2 ||
    value.languages.some((language) => !["sw", "en"].includes(language))
  )
    throw new Error(
      "Complete the supported issues, jurisdiction, areas and languages.",
    );
  const regions = new Set<string>();
  const areas = value.areas
    .map((area) => {
      if (
        typeof area.region !== "string" ||
        area.region.length > 100 ||
        !jurisdictionForRegion(area.region) ||
        (value.jurisdiction!=="both"&&jurisdictionForRegion(area.region) !== value.jurisdiction) ||
        typeof area.allDistricts !== "boolean" ||
        !Array.isArray(area.districts) ||
        area.districts.length > 100 ||
        (!area.allDistricts && !area.districts.length) ||
        area.districts.some(
          (d) => typeof d !== "string" || !d.trim() || d.length > 100,
        )
      )
        throw new Error("Confirm each service area and its districts.");
      const region = [...MAINLAND_REGIONS, ...ZANZIBAR_REGIONS].find(
        (name) => routingAreaKey(name) === routingAreaKey(area.region),
      )!;
      if (regions.has(region))
        throw new Error("List a service region only once.");
      regions.add(region);
      return {
        region,
        allDistricts: area.allDistricts,
        districts: area.allDistricts
          ? []
          : [
              ...new Set(
                area.districts.map((d) => d.trim().replace(/\s+/g, " ")),
              ),
            ].sort(),
      };
    })
    .sort((a, b) => a.region.localeCompare(b.region));
  return {
    jurisdiction: value.jurisdiction,
    areas,
    issues: [...new Set(value.issues)].sort(),
    acceptsUnclassified: value.acceptsUnclassified,
    languages: [...new Set(value.languages)].sort(),
  };
}
export type RoutingNeed = {
  region: string;
  district: string;
  issueCategory?: string;
  preferredLanguage?: string;
  urgency?: string;
  jurisdiction?: string;
};
export type RoutingFit = {
  eligible: boolean;
  reasons: string[];
  score: number;
  blockedBy?: "specialist" | "jurisdiction" | "area" | "issue" | "language";
};
export function routingFit(scope: RoutingScope, need: RoutingNeed): RoutingFit {
  const blocked = (
    blockedBy: NonNullable<RoutingFit["blockedBy"]>,
  ): RoutingFit => ({ eligible: false, reasons: [], score: 0, blockedBy });
  if (need.urgency === "immediate_safety" || need.issueCategory === "safety")
    return blocked("specialist");
  const jurisdiction = jurisdictionForRegion(need.region);
  if (
    !jurisdiction ||
    (scope.jurisdiction!=="both"&&jurisdiction !== scope.jurisdiction) ||
    (need.jurisdiction &&
      need.jurisdiction !== "national" &&
      need.jurisdiction !== jurisdiction)
  )
    return blocked("jurisdiction");
  const area = scope.areas.find(
    (a) => routingAreaKey(a.region) === routingAreaKey(need.region),
  );
  if (
    !area ||
    !need.district.trim() ||
    (!area.allDistricts &&
      !area.districts.some(
        (d) => routingAreaKey(d) === routingAreaKey(need.district),
      ))
  )
    return blocked("area");
  const unclassified = !need.issueCategory || need.issueCategory === "unknown";
  if (
    unclassified
      ? !scope.acceptsUnclassified
      : !scope.issues.includes(need.issueCategory as RoutingIssue)
  )
    return blocked("issue");
  const language = need.preferredLanguage;
  if (
    language === "other" ||
    !language ||
    (language === "both"
      ? !scope.languages.length
      : !scope.languages.includes(language as "sw" | "en"))
  )
    return blocked("language");
  return {
    eligible: true,
    score: (area.allDistricts ? 10 : 20) + (unclassified ? 0 : 10),
    reasons: [
      area.allDistricts ? "serves_region" : "serves_district",
      unclassified ? "general_intake" : "handles_issue",
      "supports_language",
    ],
  };
}

// A configured offer window is an operational timeout, not a promise to the user.
export const DEFAULT_ROUTING_OFFER_MS = 48 * 60 * 60 * 1000;
export const MAX_ROUTING_ATTEMPTS = 3;

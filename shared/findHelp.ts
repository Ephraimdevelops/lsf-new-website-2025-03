import { resolveHelpIssue } from "../mobile/src/helpIssues";
export const DIRECTORY_TOPICS = ["employment","land","family","safety","consumer","other"] as const;
export const DIRECTORY_PROVIDER_TYPES = ["all","paralegal","legal_aid_provider","government_office","local_government","police_gender_children_desk","social_welfare","court_or_tribunal","labour_service","land_service","cso","protection_service","mediation","partner_organisation","other"] as const;
export function directoryTopicLabel(value: string, locale: "sw" | "en") {
  const labels: Record<string,[string,string]> = {employment:["Kazi na malipo","Work and pay"],land:["Ardhi na nyumba","Land and housing"],family:["Familia na watoto","Family and children"],safety:["Usalama","Safety"],consumer:["Bidhaa na fedha","Goods and money"],other:["Jambo jingine","Something else"]};
  return labels[value]?.[locale === "sw" ? 0 : 1] ?? value;
}
export function directoryTopic(value: string) { return resolveHelpIssue(value)?.key ?? ""; }
export type DirectoryFilters = {search:string;region:string;district:string;issue:string;providerType?:string;serviceType?:string};
export function directoryRequestParams(filters: Pick<DirectoryFilters,"region"|"district"|"issue">) {
  const params = new URLSearchParams();
  // These remain search hints. The Ask flow must separately confirm incident area.
  if (filters.region.trim()) params.set("region",filters.region.trim());
  if (filters.district.trim()) params.set("district",filters.district.trim());
  if ((DIRECTORY_TOPICS as readonly string[]).includes(filters.issue)) params.set("issue",filters.issue);
  return params;
}
const normalise = (value?: string) => value?.trim().toLocaleLowerCase().replace(/\s+/g," ") ?? "";
export function matchesDirectoryFilters(service: {name:string;organizationName?:string;region:string;district:string;ward?:string;physicalLocation?:string;issueCategories:string[];serviceTypes:string[];servicePointType?:string;serviceCoverageRegions?:string[]},filters:DirectoryFilters) {
  const search=normalise(filters.search), topic=directoryTopic(search), issue=topic || filters.issue;
  return (!search || !!topic || [service.name,service.organizationName,service.region,service.district,service.ward,service.physicalLocation,...service.issueCategories,...service.serviceTypes].some(value=>normalise(value).includes(search)))
    && (!filters.region || [service.region,...(service.serviceCoverageRegions??[])].some(value=>normalise(value).includes(normalise(filters.region))))
    && (!filters.district || normalise(service.district).includes(normalise(filters.district)))
    && (!issue || service.issueCategories.some(value=>normalise(value).includes(normalise(issue))))
    && (!filters.providerType || filters.providerType==="all" || service.servicePointType===filters.providerType)
    && (!filters.serviceType || service.serviceTypes.includes(filters.serviceType));
}

export function directoryIntakeLabel(value: string | undefined, locale: "sw" | "en") {
  const labels: Record<string,[string,string]> = {
    open:["Rekodi: inapokea maulizo","Listed as accepting enquiries"],
    limited:["Rekodi: nafasi chache — wasiliana kwanza","Listed as limited intake — contact first"],
    closed:["Rekodi: haipokei maombi mapya","Listed as not accepting new requests"],
  };
  return labels[value??""]?.[locale==="sw"?0:1] ?? (locale==="sw"?"Wasiliana kuthibitisha kupokea maombi":"Contact to confirm intake");
}

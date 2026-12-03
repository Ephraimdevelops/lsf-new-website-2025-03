type Locale = "sw" | "en";
export function routingSupportOutcome(outcome: string | undefined) {
  return [
    "no_match",
    "human_requested",
    "specialist_support",
    "review_needed",
  ].includes(outcome ?? "");
}
export function providerSharingCopy(
  person: { name: string; organizationName?: string },
  locale: Locale,
) {
  const sw = locale === "sw";
  const before = sw ? "Naruhusu " : "Share my request summary with ";
  const recipient =
    person.name +
    (person.organizationName
      ? (sw ? " wa " : " at ") + person.organizationName
      : "");
  const after = sw
    ? " kuona muhtasari wa ombi langu. Akilikubali, ataona maelezo na faili nilizoweka, pamoja na rekodi zozote za sauti zilizobaki kwenye ombi, na atatumia njia salama niliyochagua. Mtoa huduma mwingine atahitaji ruhusa mpya."
    : ". If they accept, they may read my request details and attached files, including any recordings still in the request, and use my chosen safe contact method. Another provider needs my permission again.";
  return { before, recipient, after, text: before + recipient + after };
}
export function routingReasonCopy(value: string, locale: Locale) {
  const words: Record<string, [string, string]> = {
    serves_district: ["Anahudumia wilaya hii", "Serves this district"],
    serves_region: ["Anahudumia mkoa huu", "Serves this region"],
    handles_issue: [
      "Anashughulikia aina hii ya tatizo",
      "Handles this type of issue",
    ],
    general_intake: [
      "Anaweza kusaidia kufafanua tatizo",
      "Can help assess your issue",
    ],
    supports_language: [
      "Anaweza kutumia lugha uliyochagua",
      "Supports your chosen language",
    ],
  };
  return words[value]?.[locale === "sw" ? 0 : 1] ?? "";
}
export function routingOutcomeCopy(outcome: string, locale: Locale) {
  const sw = locale === "sw",
    t = (a: string, b: string) => (sw ? a : b);
  if (outcome === "offer_pending")
    return {
      title: t("Tunasubiri jibu la msaidizi", "Waiting for the helper"),
      body: t(
        "Fuatilia ombi lako kuona jibu au kuondoa ruhusa ya kushiriki.",
        "Track your existing request to see the response or withdraw sharing permission.",
      ),
    };
  if (outcome === "assistance_active")
    return {
      title: t("Msaidizi amelikubali ombi", "A helper has accepted"),
      body: t(
        "Fungua ombi lako kuendelea na msaada.",
        "Open your request to continue receiving help.",
      ),
    };
  if (outcome === "staff_assistance")
    return {
      title: t("Timu inashughulikia ombi", "Your request is being handled"),
      body: t(
        "Fungua ombi au kesi yako kuona hatua inayofuata.",
        "Open your request or case to see the next step.",
      ),
    };
  if (outcome === "no_match") return {
    title: t("Hakuna msaidizi anayefaa kwa sasa", "No suitable helper is available right now"),
    body: t("Ukikubali na kutuma hapa, ombi lako litaenda kwa timu ya LSF. Utaweza kulifuatilia kwenye programu.", "When you agree and send here, your request goes to the LSF team. You can track it in the app."),
  };
  if (routingSupportOutcome(outcome))
    return {
      title: t("Tafuta njia nyingine ya msaada", "Another way to get help"),
      body: t(
        "Unaweza kutuma ombi hili kwa timu ya LSF kwa msaada. Hakuna msaidizi aliyelikubali bado.",
        "You can send this request to the LSF team for support. No helper has accepted it yet.",
      ),
    };
  return {
    title: t(
      "Ulinganishaji haupatikani kwa sasa",
      "Matching is currently unavailable",
    ),
    body: t(
      "Hifadhi rasimu ujaribu tena, au angalia huduma zilizoorodheshwa.",
      "Save your draft and try again, or browse listed services.",
    ),
  };
}

export function routingContinuityCopy(availability:string|undefined,locale:Locale){
 if(availability!=="unavailable")return null;
 return locale==="sw"
  ? {title:"Chagua msaidizi mwingine",body:"Msaidizi huyu hawezi kupokea au kuendelea na ombi hili kwa sasa. Ondoa ruhusa ya kushiriki ili uchague msaidizi mwingine.",action:"Badili msaidizi"}
  : {title:"Choose another helper",body:"This helper cannot take or continue this request right now. Withdraw sharing permission to choose another helper.",action:"Change helper"};
}
export function providerDeclineCopy(routine:boolean,locale:Locale){
 return routine
  ? locale==="sw"?"Mwombaji anaweza kuchagua msaidizi mwingine. Hakuna mtoa huduma mwingine aliyetumiwa taarifa zake.":"The person can choose another helper. Their details have not been sent to anyone else."
  : locale==="sw"?"Timu ya LSF inaweza kuipangia kesi hii msaidizi mwingine.":"The LSF team can offer this case to another helper.";
}

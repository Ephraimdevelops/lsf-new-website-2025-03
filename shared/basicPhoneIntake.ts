export type PhoneHelpArea = { region: string; district: string };
type Language = "sw" | "en";

const issues = [
  { value: "employment", sw: "Kazi na malipo", en: "Work and pay" },
  { value: "land", sw: "Ardhi na nyumba", en: "Land and housing" },
  { value: "family", sw: "Familia", en: "Family" },
  { value: "consumer", sw: "Bidhaa na madeni", en: "Goods and debts" },
  { value: "safety", sw: "Usalama", en: "Safety" },
  { value: "unknown", sw: "Jingine / sijui", en: "Other / not sure" },
] as const;

export type PhoneHelpNeed = { locale: Language; area: PhoneHelpArea; issue: typeof issues[number]["value"] };
type PhoneHelpMatch = {
  publicContact?: { name: string; phone: string };
  canRequestCallback: boolean;
};

export type BasicPhoneResponse =
  | { kind: "menu"; text: string }
  | { kind: "end"; text: string; callbackIntent?: PhoneHelpNeed };

/** The resolver must draw from eligible providers and current public listings. This menu never submits a request. */
export function basicPhoneIntake(
  path: readonly string[],
  areas: readonly PhoneHelpArea[],
  findMatch: (need: PhoneHelpNeed) => PhoneHelpMatch,
): BasicPhoneResponse {
  if (!path.length) return { kind: "menu", text: "1 Kiswahili\n2 English" };
  const language = path[0] === "1" ? "sw" : path[0] === "2" ? "en" : undefined;
  if (!language) return { kind: "end", text: "Anza tena / Start again." };
  const t = (sw: string, en: string) => language === "sw" ? sw : en;
  const end = (text: string) => ({ kind: "end" as const, text });
  const menu = (text: string) => ({ kind: "menu" as const, text });
  const exit = t("0 Toka", "0 Exit");
  const retry = () => end(t("Chaguo halitambuliki. Anza tena.", "Unknown choice. Start again."));
  const unknown = () => end(t("Hakuna msaidizi aliyethibitishwa hapa kwa sasa.", "We found no verified help for this choice."));
  if (path.slice(1).includes("0")) return end(t("Hakuna ombi lililotumwa.", "No request was sent."));

  if (path.length === 1) return menu([
    t("Unahitaji msaada gani?", "What do you need help with?"),
    ...issues.map((option, index) => `${index + 1} ${option[language]}`),
    exit,
  ].join("\n"));
  const issue = /^[1-6]$/.test(path[1]) ? issues[Number(path[1]) - 1]?.value : undefined;
  if (!issue) return retry();
  if (issue === "safety") return end(t(
    "Tumia njia salama ya kupata msaada wa haraka. Hakuna ombi lililotumwa.",
    "Use a safe way to seek urgent help. No request was sent.",
  ));

  const choices = areas.slice(0, 5);
  if (!choices.length) return unknown();
  if (path.length === 2) return menu([
    t("Unataka msaada katika wilaya gani?", "Which district do you want help in?"),
    ...choices.map((area, index) => `${index + 1} ${area.district}`),
    exit,
  ].join("\n"));
  const area = /^[1-5]$/.test(path[2]) ? choices[Number(path[2]) - 1] : undefined;
  if (!area) return retry();

  const need = { locale: language, area, issue };
  const match = findMatch(need);
  const { publicContact } = match;
  if (!publicContact && !match.canRequestCallback) return unknown();
  if (path.length === 3) return menu([
    t("Msaada katika", "Help in") + " " + area.district,
    publicContact ? t("1 Angalia namba ya huduma", "1 See service number") : "",
    match.canRequestCallback ? t("2 Omba msaidizi akupigie", "2 Ask a helper to call") : "",
    exit,
  ].filter(Boolean).join("\n"));
  if (path[3] === "1" && path.length === 4 && publicContact) return end(`${publicContact.name}\n${publicContact.phone}`);
  if (path[3] !== "2" || !match.canRequestCallback) return retry();
  if (path.length === 4) return menu(t(
    "Ni salama msaidizi kukupigia kwa namba hii?\n1 Ndiyo, omba simu\n0 Hapana, toka",
    "Is it safe for the helper to call this number?\n1 Yes, request a call\n0 No, exit",
  ));
  if (path.length !== 5 || path[4] !== "1") return retry();
  return {
    kind: "end",
    text: t("Umechagua kupigiwa simu.", "You chose to request a callback."),
    callbackIntent: need,
  };
}

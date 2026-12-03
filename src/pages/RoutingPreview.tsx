// Development-only visual rehearsal. Never sends requests or creates providers.
import { useState } from "react";
import Layout from "@/components/layout/Layout";
import ProviderChoice, {
  type HelpProviderCandidate,
} from "@/components/haki-yangu/ProviderChoice";
import ParalegalIllustration from "@/components/paralegal/ParalegalIllustration";
import { Button } from "@/components/ui/button";
import type { Id } from "../../convex/_generated/dataModel";
const candidates: HelpProviderCandidate[] = [0, 1].map((i) => ({
  profileId: `synthetic-profile-${i}` as Id<"provider_routing_profiles">,
  providerId: `synthetic-user-${i}` as Id<"users">,
  scopeVersion: 1,
  organizationId: undefined,
  organizationName: i ? "Taasisi ya mfano — TEST ONLY" : undefined,
  name: i ? "Msaidizi wa jaribio B" : "Msaidizi wa jaribio A",
  role: "paralegal",
  reasons: ["serves_district", "general_intake", "supports_language"],
  score: 20,
  activeLoad: 0,
  reservedLoad: 0,
  remainingCapacity: 2,
  canOffer: true,
  distanceKm: null,
  distanceKind: "area_only",
  meetingServiceId: undefined,
}));
export default function RoutingPreview() {
  const [locale, setLocale] = useState<"sw" | "en">("sw"),
    [selected, setSelected] = useState<HelpProviderCandidate | null>(null),
    [consent, setConsent] = useState(false),
    [stage, setStage] = useState<"choose" | "offered" | "accepted" | "expired">(
      "choose",
    );
  const sw = locale === "sw",
    t = (a: string, b: string) => (sw ? a : b);
  return (
    <Layout hideAssistant>
      <main className="mx-auto max-w-2xl space-y-5 px-4 py-6 sm:py-9">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed bg-white p-3 text-xs">
          <p>Design preview · synthetic providers · nothing is submitted</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setLocale(sw ? "en" : "sw");
              setConsent(false);
            }}
          >
            {sw ? "English" : "Kiswahili"}
          </Button>
        </div>
        <header className="flex items-center gap-4">
          <div className="flex-1">
            <p className="text-sm font-semibold text-primary">
              {t("Hatua ya 3 kati ya 3 · Kagua", "Step 3 of 3 · Review")}
            </p>
            <h1 className="mt-2 text-2xl font-semibold">
              {t("Kagua ombi lako.", "Review your request.")}
            </h1>
          </div>
          <ParalegalIllustration pose="review" size={72} />
        </header>
        <section className="space-y-5 rounded-2xl border border-[#E8E0E4] bg-white p-5 sm:p-6">
          <div>
            <h2 className="text-sm font-semibold text-[#686168]">
              {t("Maelezo yako", "Your situation")}
            </h2>
            <p className="mt-2 text-base leading-7">
              {t(
                "MFANO WA JARIBIO — Nahitaji kusaidiwa kuelewa hatua ya kufuata kuhusu tatizo la ajira.",
                "SYNTHETIC EXAMPLE — I need help understanding the next step for an employment problem.",
              )}
            </p>
            <p className="mt-3 text-sm text-[#686168]">
              Kinondoni, Dar es Salaam ·{" "}
              {t("Ujumbe ndani ya programu", "In-app messages")}
            </p>
          </div>
          {stage === "choose" ? (
            <>
              <ProviderChoice
                locale={locale}
                choices={{ enabled: true, outcome: "matches", candidates }}
                selected={selected}
                onSelect={(v) => {
                  setSelected(v);
                  setConsent(false);
                }}
                consent={consent}
                onConsent={setConsent}
              />
              <Button
                disabled={!selected || !consent}
                onClick={() => setStage("offered")}
              >
                {t("Tuma ombi — onyesho tu", "Send request — preview only")}
              </Button>
            </>
          ) : (
            <div
              role="status"
              className="space-y-3 rounded-xl bg-[#EEF5F3] p-4"
            >
              <h2 className="text-lg font-semibold">
                {stage === "offered"
                  ? t("Tunasubiri msaidizi akubali", "Waiting for acceptance")
                  : stage === "accepted"
                    ? t("Msaidizi amelikubali ombi", "Your helper accepted")
                    : t(
                        "Muda wa kujibu umeisha",
                        "The response window expired",
                      )}
              </h2>
              <p className="text-sm">{selected?.name}</p>
              <p className="text-sm leading-6">
                {stage === "offered"
                  ? t(
                      "Ombi limetumwa, lakini msaada bado haujakubaliwa.",
                      "Your request was offered; assistance has not yet been accepted.",
                    )
                  : stage === "accepted"
                    ? t(
                        "Unaweza kuendelea na mazungumzo na hatua za msaada kwenye kesi yako.",
                        "Continue with messages and assistance in your case.",
                      )
                    : t(
                        "Unaweza kuchagua msaidizi mwingine na kutoa ruhusa mpya.",
                        "You can choose another helper and give fresh sharing permission.",
                      )}
              </p>
              <div className="flex flex-wrap gap-2">
                {stage === "offered" && (
                  <>
                    <Button
                      variant="outline"
                      onClick={() => setStage("accepted")}
                    >
                      Preview acceptance
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => setStage("expired")}
                    >
                      Preview expiry
                    </Button>
                  </>
                )}
                <Button
                  variant="outline"
                  onClick={() => {
                    setStage("choose");
                    setSelected(null);
                    setConsent(false);
                  }}
                >
                  {t("Chagua tena — onyesho", "Choose again — preview")}
                </Button>
              </div>
            </div>
          )}
        </section>
      </main>
    </Layout>
  );
}

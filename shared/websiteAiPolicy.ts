// Approved by the LSF decision owner for controlled development on 2026-11-19.
// Deployment, activation, institutional compliance and production remain separate.
export const WEBSITE_AI_CONSENT = 'haki-website-ai-v2' as const;
export const WEBSITE_AI_RETENTION_MINUTES = 60;
export const WEBSITE_AI_GUEST_LIMIT_MICRO_USD = 1_000_000;
export const WEBSITE_AI_NOTICE = {
  en: "I’m Haki Yangu AI, LSF’s automated assistant. I can help you understand your rights and find support.\n\nAn AI service processes your messages to reply. Avoid unnecessary personal details.\n\nThis temporary chat expires 60 minutes after it starts. You can clear its messages and saved context sooner. Closing the chat does not delete it.\n\nAnswers provide general information. Your chat is not sent to an LSF staff member automatically.",
  sw: 'Mimi ni Haki Yangu AI, msaidizi wa LSF wa kidijitali. Ninaweza kukusaidia kuelewa haki zako na kutafuta msaada.\n\nHuduma ya AI itachakata ujumbe wako ili nikujibu. Epuka taarifa binafsi zisizohitajika.\n\nMazungumzo haya yanaisha dakika 60 baada ya kuanza. Unaweza kufuta ujumbe na kumbukumbu zake mapema zaidi. Kufunga sehemu ya mazungumzo hakuyafuti.\n\nMajibu ni taarifa za jumla. Mazungumzo yako hayatumwi moja kwa moja kwa mhudumu wa LSF.',
};
export const WEBSITE_AI_AGREEMENT = {
  en: 'By choosing “I Agree”, you allow AI processing for this temporary chat. You can choose “Not now” and use Find Help instead.',
  sw: 'Ukichagua “Nakubali”, unaruhusu AI kuchakata ujumbe kwa mazungumzo haya ya muda. Unaweza kuchagua “Sitaki” na kutumia Tafuta Msaada.',
};

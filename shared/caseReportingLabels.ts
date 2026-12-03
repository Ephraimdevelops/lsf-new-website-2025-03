export const reportedGenders = {
  woman: ["Woman or girl", "Mwanamke au msichana"],
  man: ["Man or boy", "Mwanamume au mvulana"],
  another_identity: ["Another identity", "Utambulisho mwingine"],
  prefer_not_to_say: ["Prefer not to say", "Amechagua kutosema"],
} as const;

export const reportedAgeBands = {
  under_18: ["Under 18", "Chini ya miaka 18"],
  "18_24": ["18–24", "18–24"],
  "25_34": ["25–34", "25–34"],
  "35_49": ["35–49", "35–49"],
  "50_64": ["50–64", "50–64"],
  "65_plus": ["65+", "65+"],
  prefer_not_to_say: ["Prefer not to say", "Amechagua kutosema"],
} as const;

export const deliveryMilestones = {
  contact_attempted: ["Contact attempted", "Mawasiliano yamejaribiwa"],
  person_reached: ["Person reached", "Mtu amefikiwa"],
  help_delivered: ["Legal help delivered", "Msaada wa kisheria umetolewa"],
  unreachable: ["Could not reach person", "Hakupatikana"],
} as const;

export type DeliveryMilestone = keyof typeof deliveryMilestones;

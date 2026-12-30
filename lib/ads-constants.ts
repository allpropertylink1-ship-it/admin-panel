export const SPECIAL_AD_CATEGORIES = [
  { value: "NONE", label: "None" },
  { value: "HOUSING", label: "Housing" },
  { value: "EMPLOYMENT", label: "Employment" },
  { value: "CREDIT", label: "Credit" },
  { value: "SOCIAL_ISSUES_ELECTIONS_POLITICS", label: "Social issues / politics" },
] as const

export type SpecialAdCategory = (typeof SPECIAL_AD_CATEGORIES)[number]["value"]

export const DATE_PRESETS = [
  { value: "today", label: "Today" },
  { value: "yesterday", label: "Yesterday" },
  { value: "last_7d", label: "Last 7 days" },
  { value: "last_14d", label: "Last 14 days" },
  { value: "last_30d", label: "Last 30 days" },
  { value: "this_month", label: "This month" },
  { value: "last_month", label: "Last month" },
] as const

export type DatePreset = (typeof DATE_PRESETS)[number]["value"]
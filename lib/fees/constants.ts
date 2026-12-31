export const FEE_FREQUENCIES = [
  "one_time",
  "monthly",
  "quarterly",
  "yearly",
  "per_term",
] as const;

export type FeeFrequency = (typeof FEE_FREQUENCIES)[number];

export const PAYMENT_METHODS = [
  "cash",
  "card",
  "bank_transfer",
  "mobile_wallet",
  "other",
] as const;

export type FeePaymentMethod = (typeof PAYMENT_METHODS)[number];

export const DEFAULT_FEE_CATEGORIES = [
  {
    name: "Admission Fee",
    description: "One-time fee charged when a student is admitted.",
  },
  {
    name: "Monthly Fee",
    description: "Recurring monthly tuition fee for enrolled students.",
  },
  {
    name: "Cultural Fee",
    description: "Fee supporting cultural and extracurricular activities.",
  },
  {
    name: "Other Fee",
    description: "Additional school fees that do not fit the standard categories.",
  },
] as const;

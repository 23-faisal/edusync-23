import { formatAcademicDate } from "@/lib/academic/display";
import type { FeeFrequency } from "@/lib/fees/constants";
import { formatPortalAmount } from "@/lib/portal/display";

export const FEE_FREQUENCY_LABELS: Record<FeeFrequency, string> = {
  one_time: "One-time",
  monthly: "Monthly",
  quarterly: "Quarterly",
  yearly: "Yearly",
  per_term: "Per term",
};

export function formatFeeFrequency(frequency: string): string {
  return (
    FEE_FREQUENCY_LABELS[frequency as FeeFrequency] ??
    frequency.replace(/[_-]/g, " ")
  );
}

export function formatFeeAmount(amount: number): string {
  return formatPortalAmount(amount);
}

export function formatFeeDueDate(value: string | null | undefined): string {
  return formatAcademicDate(value);
}

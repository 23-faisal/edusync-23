import type { FeeTransactionType } from "@/lib/fees/types";
import { formatPortalAmount } from "@/lib/portal/display";

export const PAYMENT_TRANSACTION_TYPE_LABELS: Record<
  FeeTransactionType,
  string
> = {
  payment: "Payment",
  refund: "Refund",
  void: "Void",
};

export function formatPaymentTransactionType(type: string): string {
  return (
    PAYMENT_TRANSACTION_TYPE_LABELS[type as FeeTransactionType] ??
    type.replace(/[_-]/g, " ")
  );
}

export function getPaymentTransactionBadgeVariant(
  type: string,
): "default" | "secondary" | "destructive" | "outline" {
  if (type === "payment") {
    return "default";
  }

  if (type === "refund") {
    return "destructive";
  }

  if (type === "void") {
    return "outline";
  }

  return "secondary";
}

export function formatSignedTransactionAmount(
  amount: number,
  type: string,
): string {
  const prefix = type === "refund" || type === "void" ? "-" : "";

  return `${prefix}${formatPortalAmount(Math.abs(amount))}`;
}

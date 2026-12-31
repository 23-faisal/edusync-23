import "server-only";

import { can, PermissionDeniedError } from "@/lib/auth/permissions";
import type { UserRole } from "@/lib/db/schema/auth";
import {
  requireSchoolActionContext,
  toScopedActor,
  type ScopedActor,
} from "@/lib/schools/context";

export const PAYMENTS_GUEST_READ_ONLY_MESSAGE =
  "Guest preview mode is read-only. Sign in as an Accounts user to record payments, refunds, or voids.";

export const PAYMENTS_READ_ONLY_NOTICE =
  "You have read-only access to the school payment ledger. Only Accounts users (with Super Admin override) can record payments, refunds, and void transactions. Ledger entries cannot be edited or deleted; corrections are recorded as new audited transactions.";

export const PAYMENTS_IMMUTABLE_NOTICE =
  "Payment ledger entries are immutable. Existing transactions cannot be edited or deleted. Record a refund or void to create a new audited reversing transaction.";

export function canViewPayments(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "finance.setup.view");
}

export function canRecordPayments(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "finance.payment.record");
}

export function canRecordRefunds(user: {
  role: UserRole;
  isGuest?: boolean;
}): boolean {
  return can(user, "finance.refund.record");
}

export async function requirePaymentRecorder(): Promise<ScopedActor | null> {
  const context = await requireSchoolActionContext();

  if (context.isGuest) {
    return null;
  }

  if (!can(context.user, "finance.payment.record")) {
    throw new PermissionDeniedError("finance.payment.record");
  }

  return toScopedActor(context);
}

export async function requireRefundRecorder(): Promise<ScopedActor | null> {
  const context = await requireSchoolActionContext();

  if (context.isGuest) {
    return null;
  }

  if (!can(context.user, "finance.refund.record")) {
    throw new PermissionDeniedError("finance.refund.record");
  }

  return toScopedActor(context);
}

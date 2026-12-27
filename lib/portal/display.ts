export const ATTENDANCE_STATUS_LABELS: Record<string, string> = {
  present: "Present",
  absent: "Absent",
  late: "Late",
  excused: "Excused",
};

export function formatAttendanceStatus(status: string): string {
  return ATTENDANCE_STATUS_LABELS[status] ?? status;
}

export function getAttendanceStatusBadgeVariant(
  status: string,
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "present") {
    return "default";
  }

  if (status === "absent") {
    return "destructive";
  }

  if (status === "late") {
    return "outline";
  }

  return "secondary";
}

export const EXAM_RESULT_STATUS_LABELS: Record<string, string> = {
  pass: "Pass",
  fail: "Fail",
  incomplete: "Incomplete",
};

export function formatExamResultStatus(status: string): string {
  return EXAM_RESULT_STATUS_LABELS[status] ?? status;
}

export function getExamResultStatusBadgeVariant(
  status: string,
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "pass") {
    return "default";
  }

  if (status === "fail") {
    return "destructive";
  }

  if (status === "incomplete") {
    return "outline";
  }

  return "secondary";
}

export const FEE_STATUS_LABELS: Record<string, string> = {
  pending: "Pending",
  partial: "Partial",
  paid: "Paid",
  overdue: "Overdue",
  waived: "Waived",
};

export function formatFeeStatus(status: string): string {
  return FEE_STATUS_LABELS[status] ?? status;
}

export function getFeeStatusBadgeVariant(
  status: string,
): "default" | "secondary" | "destructive" | "outline" {
  if (status === "paid") {
    return "default";
  }

  if (status === "partial") {
    return "outline";
  }

  if (status === "overdue") {
    return "destructive";
  }

  return "secondary";
}

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  cash: "Cash",
  card: "Card",
  bank_transfer: "Bank transfer",
  mobile_wallet: "Mobile wallet",
  other: "Other",
};

export function formatPaymentMethod(method: string): string {
  return PAYMENT_METHOD_LABELS[method] ?? method;
}

export function formatPortalAmount(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

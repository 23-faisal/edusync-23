"use client";

import { ListRouteError } from "@/components/shared/ListRouteError";

export default function PaymentsError({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  return (
    <ListRouteError
      error={error}
      unstable_retry={unstable_retry}
      title="Could not load payment ledger"
      description="The school-scoped payment transactions and student fee balances could not be loaded. Please try again."
    />
  );
}

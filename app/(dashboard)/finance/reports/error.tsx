"use client";

import { ListRouteError } from "@/components/shared/ListRouteError";

export default function FinanceReportsError({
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
      title="Could not load finance reports"
      description="The school-scoped collections, outstanding dues, and student statements could not be loaded. Please try again."
    />
  );
}

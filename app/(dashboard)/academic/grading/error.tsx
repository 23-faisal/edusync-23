"use client";

import { ListRouteError } from "@/components/shared/ListRouteError";

export default function GradingScalesError({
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
      title="Could not load grading scales"
      description="The grading configuration could not be loaded. Please try again."
    />
  );
}

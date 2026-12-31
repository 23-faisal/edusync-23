"use client";

import { ListRouteError } from "@/components/shared/ListRouteError";

export default function StudentFeesError({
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
      title="Could not load student fees"
      description="The student fee dues and assignment workspace could not be loaded. Please try again."
    />
  );
}

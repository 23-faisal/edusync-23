"use client";

import { ListRouteError } from "@/components/shared/ListRouteError";

export default function ParentsError({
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
      title="Could not load parents"
      description="The parent records could not be loaded. Please try again."
    />
  );
}

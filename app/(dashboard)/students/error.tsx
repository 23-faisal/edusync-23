"use client";

import { ListRouteError } from "@/components/shared/ListRouteError";

export default function StudentsError({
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
      title="Could not load students"
      description="The student records could not be loaded. Please try again."
    />
  );
}

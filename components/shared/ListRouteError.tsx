"use client";

import { useEffect } from "react";

import { ErrorState } from "@/components/shared/ErrorState";
import { Button } from "@/components/ui/button";

export function ListRouteError({
  error,
  unstable_retry,
  title,
  description,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
  title: string;
  description: string;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="p-4">
      <ErrorState
        title={title}
        description={description}
        action={
          <Button type="button" onClick={() => unstable_retry()}>
            Try again
          </Button>
        }
      />
    </div>
  );
}

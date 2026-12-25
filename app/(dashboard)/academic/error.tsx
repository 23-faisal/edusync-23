"use client";

import { useEffect } from "react";

import { ErrorState } from "@/components/shared/ErrorState";
import { Button } from "@/components/ui/button";

type AcademicErrorProps = {
  error: Error & { digest?: string };
  unstable_retry: () => void;
};

export default function AcademicError({
  error,
  unstable_retry,
}: AcademicErrorProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="p-4">
      <ErrorState
        title="Could not load academic records"
        description="The academic management data could not be loaded. Please try again."
        action={
          <Button type="button" onClick={() => unstable_retry()}>
            Try again
          </Button>
        }
      />
    </div>
  );
}

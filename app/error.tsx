"use client";

import Link from "next/link";
import { useEffect } from "react";

import { ErrorState } from "@/components/shared/ErrorState";
import { Button } from "@/components/ui/button";

type AppErrorProps = {
  error: Error & { digest?: string };
  unstable_retry: () => void;
};

export default function AppError({ error, unstable_retry }: AppErrorProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[60vh] items-center justify-center p-4">
      <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
        <ErrorState
          title="Something went wrong"
          description="An unexpected error occurred while loading this page. You can try again or return to your dashboard."
          className="border-0 bg-transparent py-6"
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button type="button" onClick={() => unstable_retry()}>
                Try again
              </Button>
              <Button asChild variant="outline">
                <Link href="/">Back to dashboard</Link>
              </Button>
            </div>
          }
        />

        {error.digest ? (
          <p className="text-center text-xs text-muted-foreground">
            Reference: {error.digest}
          </p>
        ) : null}
      </div>
    </main>
  );
}

"use client";

import Link from "next/link";
import { useEffect } from "react";

import "./globals.css";
import { ErrorState } from "@/components/shared/ErrorState";
import { Button } from "@/components/ui/button";

type GlobalErrorProps = {
  error: Error & { digest?: string };
  unstable_retry: () => void;
};

export default function GlobalError({
  error,
  unstable_retry,
}: GlobalErrorProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen bg-muted/40 antialiased">
        <main className="flex min-h-screen items-center justify-center p-4">
          <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200">
            <ErrorState
              title="Application error"
              description="A critical error occurred while loading EduSync 23. Please try again or reload the application."
              className="border-0 bg-transparent py-6"
              action={
                <div className="flex flex-wrap justify-center gap-2">
                  <Button type="button" onClick={() => unstable_retry()}>
                    Try again
                  </Button>
                  <Button asChild variant="outline">
                    <Link href="/">Reload app</Link>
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
      </body>
    </html>
  );
}

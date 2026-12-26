import type { Metadata } from "next";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { getDashboardPathForRole } from "@/lib/auth/redirect";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Access denied | EduSync 23",
  description: "You do not have access to this school record.",
};

export default async function AccessDeniedPage() {
  const user = await requireUser();

  return (
    <div className="flex min-h-full items-center justify-center p-4">
      <Card className="max-w-lg bg-white">
        <CardHeader>
          <div className="mb-2 flex size-10 items-center justify-center rounded-full bg-red-50 text-red-600">
            <ShieldAlert className="size-5" aria-hidden="true" />
          </div>
          <CardTitle>Access denied</CardTitle>
          <CardDescription>
            You do not have access to this school or record. Contact your school
            administrator if you believe this is a mistake.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild>
            <Link href={getDashboardPathForRole(user.role)}>
              Back to dashboard
            </Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

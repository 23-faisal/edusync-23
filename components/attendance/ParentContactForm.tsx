"use client";

import { Loader2, PhoneCall, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";

import { FieldError } from "@/components/academic/FormHelpers";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import { CONTROL_CLASS_NAME } from "@/lib/academic/types";
import { ATTENDANCE_PARENT_CONTACT_METHOD_OPTIONS } from "@/lib/attendance/display";
import { PARENT_CONTACT_NOTE_MAX_LENGTH } from "@/lib/attendance/validation";
import { logParentContactAction } from "@/lib/attendance/parent-contact-actions";

export function ParentContactForm({
  studentId,
  alertId,
  parentName,
}: {
  studentId: string;
  alertId?: string;
  parentName?: string | null;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, pending] = useActionState(
    logParentContactAction,
    INITIAL_ACADEMIC_FORM_STATE,
  );

  useEffect(() => {
    if (state.status === "success" && state.message) {
      toast.success(state.message);
      formRef.current?.reset();
      router.refresh();
      return;
    }

    if (state.status === "error" && state.message) {
      toast.error(state.message);
    }
  }, [state, router]);

  return (
    <Card className="bg-white">
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <PhoneCall className="size-4" aria-hidden="true" />
          Log parent contact
        </CardTitle>
        <CardDescription>
          Record a manual call, message, or meeting with{" "}
          {parentName ? parentName : "the linked parent"}. No automated SMS or
          email is sent.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form ref={formRef} action={formAction} className="space-y-4">
          <input type="hidden" name="studentId" value={studentId} />
          {alertId ? (
            <input type="hidden" name="alertId" value={alertId} />
          ) : null}

          {state.status === "error" && state.message ? (
            <p role="alert" className="text-sm text-destructive">
              {state.message}
            </p>
          ) : state.status === "success" && state.message ? (
            <p role="status" className="text-sm text-emerald-700">
              {state.message}
            </p>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="parent-contact-method">Contact method</Label>
            <select
              id="parent-contact-method"
              name="method"
              required
              defaultValue="call"
              disabled={pending}
              className={CONTROL_CLASS_NAME}
              aria-invalid={state.fieldErrors?.method ? true : undefined}
            >
              {ATTENDANCE_PARENT_CONTACT_METHOD_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
            <FieldError message={state.fieldErrors?.method} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="parent-contact-note">Contact note</Label>
            <Textarea
              id="parent-contact-note"
              name="note"
              required
              maxLength={PARENT_CONTACT_NOTE_MAX_LENGTH}
              placeholder="What was discussed, whether the parent answered, and any follow-up needed."
              disabled={pending}
              aria-invalid={state.fieldErrors?.note ? true : undefined}
            />
            <FieldError message={state.fieldErrors?.note} />
          </div>

          <Button type="submit" disabled={pending}>
            {pending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Save aria-hidden="true" />
            )}
            {pending ? "Saving..." : "Log contact attempt"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

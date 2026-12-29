"use client";

import { Loader2, Save } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect } from "react";
import { toast } from "sonner";

import { FieldError } from "@/components/academic/FormHelpers";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { INITIAL_ACADEMIC_FORM_STATE } from "@/lib/academic/action-state";
import { CONTROL_CLASS_NAME } from "@/lib/academic/types";
import {
  ATTENDANCE_STATUS_OPTIONS,
  formatAttendanceStatus,
  getAttendanceStatusBadgeVariant,
} from "@/lib/attendance/display";
import {
  markOwnStaffAttendanceAction,
  markStaffAttendanceAction,
} from "@/lib/attendance/staff-actions";
import type { AttendanceStatusValue } from "@/lib/attendance/validation";

type StaffOption = {
  id: string;
  name: string;
  username: string | null;
  email: string;
  role: string;
};

type TodayAttendance = {
  status: AttendanceStatusValue;
  remarks: string | null;
} | null;

export function StaffSelfAttendanceForm({
  defaultDate,
  todayAttendance,
}: {
  defaultDate: string;
  todayAttendance: TodayAttendance;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    markOwnStaffAttendanceAction,
    INITIAL_ACADEMIC_FORM_STATE,
  );

  useEffect(() => {
    if (state.status === "success" && state.message) {
      toast.success(state.message);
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
        <CardTitle className="text-base">My attendance</CardTitle>
        <CardDescription>
          Mark or check in your own attendance for the active school. Existing
          entries can only be corrected by an administrator.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {todayAttendance ? (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
            <span className="text-muted-foreground">Today:</span>
            <Badge
              variant={getAttendanceStatusBadgeVariant(todayAttendance.status)}
            >
              {formatAttendanceStatus(todayAttendance.status)}
            </Badge>
            {todayAttendance.remarks ? (
              <span className="text-muted-foreground">
                {todayAttendance.remarks}
              </span>
            ) : null}
          </div>
        ) : null}

        <form action={formAction} className="space-y-4">
          {state.status === "error" && state.message ? (
            <p role="alert" className="text-sm text-destructive">
              {state.message}
            </p>
          ) : state.status === "success" && state.message ? (
            <p role="status" className="text-sm text-emerald-700">
              {state.message}
            </p>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="self-staff-attendance-date">Date</Label>
              <Input
                id="self-staff-attendance-date"
                name="date"
                type="date"
                required
                defaultValue={defaultDate}
                disabled={pending}
                aria-invalid={
                  state.fieldErrors?.date ? true : undefined
                }
              />
              <FieldError message={state.fieldErrors?.date} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="self-staff-attendance-status">Status</Label>
              <select
                id="self-staff-attendance-status"
                name="status"
                required
                defaultValue="present"
                disabled={pending}
                className={CONTROL_CLASS_NAME}
                aria-invalid={
                  state.fieldErrors?.status ? true : undefined
                }
              >
                {ATTENDANCE_STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              <FieldError message={state.fieldErrors?.status} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="self-staff-attendance-remarks">
              Remarks (optional)
            </Label>
            <Textarea
              id="self-staff-attendance-remarks"
              name="remarks"
              maxLength={300}
              placeholder="Optional note"
              disabled={pending}
              aria-invalid={
                state.fieldErrors?.remarks ? true : undefined
              }
            />
            <FieldError message={state.fieldErrors?.remarks} />
          </div>

          <Button type="submit" disabled={pending}>
            {pending ? (
              <Loader2 className="animate-spin" aria-hidden="true" />
            ) : (
              <Save aria-hidden="true" />
            )}
            {pending ? "Saving..." : "Save my attendance"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export function StaffAttendanceAdminForm({
  staffOptions,
  defaultDate,
}: {
  staffOptions: StaffOption[];
  defaultDate: string;
}) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState(
    markStaffAttendanceAction,
    INITIAL_ACADEMIC_FORM_STATE,
  );

  useEffect(() => {
    if (state.status === "success" && state.message) {
      toast.success(state.message);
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
        <CardTitle className="text-base">
          Mark or correct staff attendance
        </CardTitle>
        <CardDescription>
          Administrators and super admins can mark attendance on behalf of any
          active staff member or correct a previously recorded entry.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {staffOptions.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            No active staff accounts are available in this school.
          </p>
        ) : (
          <form action={formAction} className="space-y-4">
            {state.status === "error" && state.message ? (
              <p role="alert" className="text-sm text-destructive">
                {state.message}
              </p>
            ) : state.status === "success" && state.message ? (
              <p role="status" className="text-sm text-emerald-700">
                {state.message}
              </p>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="admin-staff-attendance-user">
                  Staff member
                </Label>
                <select
                  id="admin-staff-attendance-user"
                  name="userId"
                  required
                  defaultValue={staffOptions[0]?.id ?? ""}
                  disabled={pending}
                  className={CONTROL_CLASS_NAME}
                  aria-invalid={
                    state.fieldErrors?.userId ? true : undefined
                  }
                >
                  {staffOptions.map((staff) => (
                    <option key={staff.id} value={staff.id}>
                      {staff.name} ({staff.role})
                    </option>
                  ))}
                </select>
                <FieldError message={state.fieldErrors?.userId} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="admin-staff-attendance-date">Date</Label>
                <Input
                  id="admin-staff-attendance-date"
                  name="date"
                  type="date"
                  required
                  defaultValue={defaultDate}
                  disabled={pending}
                  aria-invalid={
                    state.fieldErrors?.date ? true : undefined
                  }
                />
                <FieldError message={state.fieldErrors?.date} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="admin-staff-attendance-status">Status</Label>
                <select
                  id="admin-staff-attendance-status"
                  name="status"
                  required
                  defaultValue="present"
                  disabled={pending}
                  className={CONTROL_CLASS_NAME}
                  aria-invalid={
                    state.fieldErrors?.status ? true : undefined
                  }
                >
                  {ATTENDANCE_STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
                <FieldError message={state.fieldErrors?.status} />
              </div>

              <div className="space-y-2">
                <Label htmlFor="admin-staff-attendance-remarks">
                  Remarks (optional)
                </Label>
                <Input
                  id="admin-staff-attendance-remarks"
                  name="remarks"
                  maxLength={300}
                  placeholder="Optional note"
                  disabled={pending}
                  aria-invalid={
                    state.fieldErrors?.remarks ? true : undefined
                  }
                />
                <FieldError message={state.fieldErrors?.remarks} />
              </div>
            </div>

            <Button type="submit" disabled={pending}>
              {pending ? (
                <Loader2 className="animate-spin" aria-hidden="true" />
              ) : (
                <Save aria-hidden="true" />
              )}
              {pending ? "Saving..." : "Save staff attendance"}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

"use client";

import { Eye, Plus, SquarePen, UserPlus } from "lucide-react";
import Link from "next/link";

import { AcademicFormDialog } from "@/components/academic/AcademicFormDialog";
import { FieldError } from "@/components/academic/FormHelpers";
import {
  DataTable,
  type DataTableColumn,
  type DataTableFilter,
} from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AcademicFormState } from "@/lib/academic/action-state";
import { formatAcademicDate } from "@/lib/academic/display";
import {
  createTeacherAction,
  updateTeacherAction,
} from "@/lib/teachers/actions";
import {
  formatTeacherStatus,
  getTeacherStatusBadgeVariant,
} from "@/lib/teachers/display";
import type { TeacherSubjectSummary } from "@/lib/teachers/queries";

export type TeacherManagerRow = {
  id: string;
  name: string;
  email: string;
  employeeId: string;
  phone: string | null;
  address: string | null;
  qualification: string | null;
  joiningDate: string | null;
  status: string;
  subjects: TeacherSubjectSummary[];
  classAssignmentCount: number;
  subjectAssignmentCount: number;
};

function TeacherFormFields({
  state,
  pending,
  teacher,
}: {
  state: AcademicFormState;
  pending: boolean;
  teacher?: TeacherManagerRow;
}) {
  const isEditing = Boolean(teacher);

  return (
    <>
      {teacher ? <input type="hidden" name="id" value={teacher.id} /> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="teacher-full-name">Full name</Label>
          <Input
            id="teacher-full-name"
            name="fullName"
            defaultValue={teacher?.name ?? ""}
            placeholder="Sara Ahmed"
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.fullName ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.fullName} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="teacher-email">Email</Label>
          <Input
            id="teacher-email"
            name="email"
            type="email"
            defaultValue={teacher?.email ?? ""}
            placeholder="sara@example.com"
            autoComplete="off"
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.email ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.email} />
        </div>
      </div>

      {!isEditing ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="teacher-password">Password</Label>
            <Input
              id="teacher-password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              disabled={pending}
              aria-invalid={state.fieldErrors?.password ? true : undefined}
            />
            <FieldError message={state.fieldErrors?.password} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="teacher-confirm-password">Confirm password</Label>
            <Input
              id="teacher-confirm-password"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              disabled={pending}
              aria-invalid={
                state.fieldErrors?.confirmPassword ? true : undefined
              }
            />
            <FieldError message={state.fieldErrors?.confirmPassword} />
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="teacher-employee-id">
            Employee ID {isEditing ? "" : "(optional)"}
          </Label>
          <Input
            id="teacher-employee-id"
            name="employeeId"
            defaultValue={teacher?.employeeId ?? ""}
            placeholder="Auto-generated if blank"
            required={isEditing}
            disabled={pending}
            aria-invalid={state.fieldErrors?.employeeId ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.employeeId} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="teacher-joining-date">Joining date (optional)</Label>
          <Input
            id="teacher-joining-date"
            name="joiningDate"
            type="date"
            defaultValue={teacher?.joiningDate ?? ""}
            disabled={pending}
            aria-invalid={state.fieldErrors?.joiningDate ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.joiningDate} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="teacher-qualification">
            Qualification (optional)
          </Label>
          <Input
            id="teacher-qualification"
            name="qualification"
            defaultValue={teacher?.qualification ?? ""}
            placeholder="B.Ed., M.Sc."
            disabled={pending}
            aria-invalid={
              state.fieldErrors?.qualification ? true : undefined
            }
          />
          <FieldError message={state.fieldErrors?.qualification} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="teacher-phone">Phone (optional)</Label>
          <Input
            id="teacher-phone"
            name="phone"
            type="tel"
            defaultValue={teacher?.phone ?? ""}
            placeholder="+1 555 0100"
            disabled={pending}
            aria-invalid={state.fieldErrors?.phone ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.phone} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="teacher-address">Address (optional)</Label>
        <Textarea
          id="teacher-address"
          name="address"
          defaultValue={teacher?.address ?? ""}
          placeholder="Street, city, postal code"
          rows={2}
          maxLength={300}
          disabled={pending}
          aria-invalid={state.fieldErrors?.address ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.address} />
      </div>

      <p className="text-xs text-muted-foreground">
        {isEditing
          ? "Employment status is changed from the teacher profile so the change can be confirmed."
          : "Leave the employee ID blank to generate the next available ID for the joining year. Passwords need at least 8 characters with a letter and a number."}
      </p>
    </>
  );
}

export function TeachersManager({
  teachers,
  canManage,
}: {
  teachers: TeacherManagerRow[];
  canManage: boolean;
}) {
  const columns: Array<DataTableColumn<TeacherManagerRow>> = [
    {
      id: "name",
      header: "Teacher",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.name}</p>
          <p className="text-xs text-muted-foreground">{row.email}</p>
        </div>
      ),
      sortValue: (row) => row.name,
    },
    {
      id: "employeeId",
      header: "Employee ID",
      cell: (row) => <Badge variant="outline">{row.employeeId}</Badge>,
      sortValue: (row) => row.employeeId,
    },
    {
      id: "subjects",
      header: "Subjects",
      cell: (row) =>
        row.subjects.length > 0 ? (
          <div className="flex flex-wrap gap-1">
            {row.subjects.slice(0, 2).map((subject) => (
              <Badge key={subject.id} variant="outline">
                {subject.code}
              </Badge>
            ))}
            {row.subjects.length > 2 ? (
              <Badge variant="secondary">+{row.subjects.length - 2}</Badge>
            ) : null}
          </div>
        ) : (
          "—"
        ),
      sortValue: (row) => row.subjects.map((subject) => subject.name).join(", "),
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
    {
      id: "qualification",
      header: "Qualification",
      cell: (row) => row.qualification ?? "—",
      sortValue: (row) => row.qualification ?? "",
      className: "hidden lg:table-cell",
      headerClassName: "hidden lg:table-cell",
    },
    {
      id: "joiningDate",
      header: "Joined",
      cell: (row) => formatAcademicDate(row.joiningDate),
      sortValue: (row) => row.joiningDate ?? "",
      className: "hidden xl:table-cell",
      headerClassName: "hidden xl:table-cell",
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={getTeacherStatusBadgeVariant(row.status)}>
          {formatTeacherStatus(row.status)}
        </Badge>
      ),
      sortValue: (row) => row.status,
    },
    {
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            asChild
            variant="ghost"
            size="icon-sm"
            aria-label={`View ${row.name}`}
          >
            <Link href={`/teachers/${row.id}`}>
              <Eye aria-hidden="true" />
            </Link>
          </Button>

          {canManage ? (
            <AcademicFormDialog
              trigger={
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Edit ${row.name}`}
                >
                  <SquarePen aria-hidden="true" />
                </Button>
              }
              title="Edit teacher"
              description="Update the teacher's employment, qualification, and contact details."
              submitLabel="Save changes"
              action={updateTeacherAction}
            >
              {(state, pending) => (
                <TeacherFormFields
                  state={state}
                  pending={pending}
                  teacher={row}
                />
              )}
            </AcademicFormDialog>
          ) : null}
        </div>
      ),
    },
  ];

  const filters: Array<DataTableFilter<TeacherManagerRow>> = [
    {
      key: "status",
      label: "Status",
      allLabel: "All statuses",
      options: [
        { label: "Active", value: "active" },
        { label: "Inactive", value: "inactive" },
        { label: "On leave", value: "on_leave" },
      ],
      getValue: (row) => row.status,
    },
    {
      key: "classAssignment",
      label: "Class role",
      allLabel: "Any class role",
      options: [
        { label: "Has class assignment", value: "yes" },
        { label: "No class assignment", value: "no" },
      ],
      getValue: (row) => (row.classAssignmentCount > 0 ? "yes" : "no"),
    },
    {
      key: "subjectAssignment",
      label: "Subject role",
      allLabel: "Any subject role",
      options: [
        { label: "Has subject assignment", value: "yes" },
        { label: "No subject assignment", value: "no" },
      ],
      getValue: (row) => (row.subjectAssignmentCount > 0 ? "yes" : "no"),
    },
  ];

  return (
    <DataTable
      caption="Teachers"
      columns={columns}
      data={teachers}
      filters={filters}
      getRowId={(row) => row.id}
      getSearchValue={(row) =>
        [
          row.name,
          row.email,
          row.employeeId,
          row.qualification ?? "",
          row.phone ?? "",
          row.subjects.map((subject) => `${subject.name} ${subject.code}`).join(" "),
          formatTeacherStatus(row.status),
        ].join(" ")
      }
      searchLabel="Search teachers"
      searchPlaceholder="Search names, emails, employee IDs, or subjects..."
      pageSizeOptions={[5, 10, 20]}
      defaultPageSize={5}
      toolbarActions={
        canManage ? (
          <AcademicFormDialog
            trigger={
              <Button type="button" size="sm">
                <Plus aria-hidden="true" />
                Register teacher
              </Button>
            }
            title="Register teacher"
            description="Create a teacher account and record employment and qualification details."
            submitLabel="Register teacher"
            action={createTeacherAction}
          >
            {(state, pending) => (
              <TeacherFormFields state={state} pending={pending} />
            )}
          </AcademicFormDialog>
        ) : null
      }
      emptyState={
        <EmptyState
          icon={<UserPlus aria-hidden="true" />}
          title="No teachers yet"
          description="Register teachers to start building the teacher directory and assigning them to classes and subjects."
        />
      }
    />
  );
}

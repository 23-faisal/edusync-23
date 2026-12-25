"use client";

import { Eye, Plus, SquarePen, UserPlus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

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
  CONTROL_CLASS_NAME,
  type AcademicClassOption,
  type AcademicSectionOption,
} from "@/lib/academic/types";
import {
  createStudentAction,
  updateStudentAction,
} from "@/lib/students/actions";
import {
  formatStudentStatus,
  getStudentStatusBadgeVariant,
} from "@/lib/students/display";

export type StudentManagerRow = {
  id: string;
  name: string;
  email: string;
  admissionNumber: string;
  classId: string | null;
  sectionId: string | null;
  className: string | null;
  sectionName: string | null;
  academicSessionName: string | null;
  admissionDate: string;
  dateOfBirth: string | null;
  phone: string | null;
  address: string | null;
  status: string;
};

function StudentFormFields({
  state,
  pending,
  classes,
  sections,
  student,
}: {
  state: AcademicFormState;
  pending: boolean;
  classes: AcademicClassOption[];
  sections: AcademicSectionOption[];
  student?: StudentManagerRow;
}) {
  const initialClassId = student?.classId ?? classes[0]?.id ?? "";
  const [classId, setClassId] = useState(initialClassId);
  const [sectionId, setSectionId] = useState(
    student?.sectionId ??
      sections.find((section) => section.classId === initialClassId)?.id ??
      "",
  );

  const classSections = sections.filter(
    (section) => section.classId === classId,
  );
  const effectiveSectionId = classSections.some(
    (section) => section.id === sectionId,
  )
    ? sectionId
    : (classSections[0]?.id ?? "");

  const isEditing = Boolean(student);

  return (
    <>
      {student ? <input type="hidden" name="id" value={student.id} /> : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="student-full-name">Full name</Label>
          <Input
            id="student-full-name"
            name="fullName"
            defaultValue={student?.name ?? ""}
            placeholder="Amina Khan"
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.fullName ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.fullName} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="student-email">Email</Label>
          <Input
            id="student-email"
            name="email"
            type="email"
            defaultValue={student?.email ?? ""}
            placeholder="amina@example.com"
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
            <Label htmlFor="student-password">Password</Label>
            <Input
              id="student-password"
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
            <Label htmlFor="student-confirm-password">Confirm password</Label>
            <Input
              id="student-confirm-password"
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
          <Label htmlFor="student-admission-number">
            Admission number {isEditing ? "" : "(optional)"}
          </Label>
          <Input
            id="student-admission-number"
            name="admissionNumber"
            defaultValue={student?.admissionNumber ?? ""}
            placeholder="Auto-generated if blank"
            required={isEditing}
            disabled={pending}
            aria-invalid={
              state.fieldErrors?.admissionNumber ? true : undefined
            }
          />
          <FieldError message={state.fieldErrors?.admissionNumber} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="student-admission-date">Admission date</Label>
          <Input
            id="student-admission-date"
            name="admissionDate"
            type="date"
            defaultValue={student?.admissionDate ?? ""}
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.admissionDate ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.admissionDate} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="student-date-of-birth">Date of birth (optional)</Label>
          <Input
            id="student-date-of-birth"
            name="dateOfBirth"
            type="date"
            defaultValue={student?.dateOfBirth ?? ""}
            disabled={pending}
            aria-invalid={state.fieldErrors?.dateOfBirth ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.dateOfBirth} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="student-phone">Phone (optional)</Label>
          <Input
            id="student-phone"
            name="phone"
            type="tel"
            defaultValue={student?.phone ?? ""}
            placeholder="+1 555 0100"
            disabled={pending}
            aria-invalid={state.fieldErrors?.phone ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.phone} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="student-class">Class</Label>
          <select
            id="student-class"
            name="classId"
            value={classId}
            onChange={(event) => {
              const nextClassId = event.target.value;
              setClassId(nextClassId);
              setSectionId(
                sections.find(
                  (section) => section.classId === nextClassId,
                )?.id ?? "",
              );
            }}
            disabled={pending}
            aria-invalid={state.fieldErrors?.classId ? true : undefined}
            className={CONTROL_CLASS_NAME}
          >
            <option value="">Unassigned</option>
            {classes.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} — {item.academicSessionName}
              </option>
            ))}
          </select>
          <FieldError message={state.fieldErrors?.classId} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="student-section">Section</Label>
          <select
            id="student-section"
            name="sectionId"
            value={effectiveSectionId}
            onChange={(event) => setSectionId(event.target.value)}
            disabled={
              pending || !classId || classSections.length === 0
            }
            aria-invalid={state.fieldErrors?.sectionId ? true : undefined}
            className={CONTROL_CLASS_NAME}
          >
            {!classId ? (
              <option value="">Select a class first</option>
            ) : null}
            {classId && classSections.length === 0 ? (
              <option value="">No sections for this class</option>
            ) : null}
            {classSections.map((section) => (
              <option key={section.id} value={section.id}>
                {section.name}
              </option>
            ))}
          </select>
          <FieldError message={state.fieldErrors?.sectionId} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="student-address">Address (optional)</Label>
        <Textarea
          id="student-address"
          name="address"
          defaultValue={student?.address ?? ""}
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
          ? "Enrollment status is changed from the student profile so the change can be confirmed."
          : "Leave the admission number blank to generate the next available number for the admission year. Passwords need at least 8 characters with a letter and a number."}
      </p>
    </>
  );
}

export function StudentsManager({
  students,
  classes,
  sections,
  canManage,
}: {
  students: StudentManagerRow[];
  classes: AcademicClassOption[];
  sections: AcademicSectionOption[];
  canManage: boolean;
}) {
  const columns: Array<DataTableColumn<StudentManagerRow>> = [
    {
      id: "name",
      header: "Student",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.name}</p>
          <p className="text-xs text-muted-foreground">{row.email}</p>
        </div>
      ),
      sortValue: (row) => row.name,
    },
    {
      id: "admissionNumber",
      header: "Admission no.",
      cell: (row) => <Badge variant="outline">{row.admissionNumber}</Badge>,
      sortValue: (row) => row.admissionNumber,
    },
    {
      id: "class",
      header: "Class",
      cell: (row) => row.className ?? "Unassigned",
      sortValue: (row) => row.className ?? "",
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
    {
      id: "section",
      header: "Section",
      cell: (row) =>
        row.sectionName ? (
          <Badge variant="outline">{row.sectionName}</Badge>
        ) : (
          "—"
        ),
      sortValue: (row) => row.sectionName ?? "",
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
    },
    {
      id: "admissionDate",
      header: "Admitted",
      cell: (row) => formatAcademicDate(row.admissionDate),
      sortValue: (row) => row.admissionDate,
      className: "hidden lg:table-cell",
      headerClassName: "hidden lg:table-cell",
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={getStudentStatusBadgeVariant(row.status)}>
          {formatStudentStatus(row.status)}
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
            <Link href={`/students/${row.id}`}>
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
              title="Edit student"
              description="Update the student's profile, contact details, and class placement."
              submitLabel="Save changes"
              action={updateStudentAction}
            >
              {(state, pending) => (
                <StudentFormFields
                  state={state}
                  pending={pending}
                  classes={classes}
                  sections={sections}
                  student={row}
                />
              )}
            </AcademicFormDialog>
          ) : null}
        </div>
      ),
    },
  ];

  const filters: Array<DataTableFilter<StudentManagerRow>> = [
    {
      key: "status",
      label: "Status",
      allLabel: "All statuses",
      options: [
        { label: "Active", value: "active" },
        { label: "Inactive", value: "inactive" },
        { label: "Graduated", value: "graduated" },
        { label: "Transferred", value: "transferred" },
      ],
      getValue: (row) => row.status,
    },
    {
      key: "class",
      label: "Class",
      allLabel: "All classes",
      options: classes.map((item) => ({
        label: `${item.name} — ${item.academicSessionName}`,
        value: item.id,
      })),
      getValue: (row) => row.classId ?? "",
    },
    {
      key: "section",
      label: "Section",
      allLabel: "All sections",
      options: sections.map((section) => ({
        label: `${section.className} — ${section.name}`,
        value: section.id,
      })),
      getValue: (row) => row.sectionId ?? "",
    },
  ];

  return (
    <DataTable
      caption="Students"
      columns={columns}
      data={students}
      filters={filters}
      getRowId={(row) => row.id}
      getSearchValue={(row) =>
        [
          row.name,
          row.email,
          row.admissionNumber,
          row.className ?? "unassigned",
          row.sectionName ?? "",
          row.academicSessionName ?? "",
          formatStudentStatus(row.status),
        ].join(" ")
      }
      searchLabel="Search students"
      searchPlaceholder="Search names, emails, or admission numbers..."
      pageSizeOptions={[5, 10, 20]}
      defaultPageSize={5}
      toolbarActions={
        canManage ? (
          <AcademicFormDialog
            trigger={
              <Button type="button" size="sm">
                <Plus aria-hidden="true" />
                Register student
              </Button>
            }
            title="Register student"
            description="Create a student account and record admission and class placement details."
            submitLabel="Register student"
            action={createStudentAction}
          >
            {(state, pending) => (
              <StudentFormFields
                state={state}
                pending={pending}
                classes={classes}
                sections={sections}
              />
            )}
          </AcademicFormDialog>
        ) : null
      }
      emptyState={
        <EmptyState
          icon={<UserPlus aria-hidden="true" />}
          title="No students yet"
          description="Register students to start building the student directory and assigning them to classes."
        />
      }
    />
  );
}

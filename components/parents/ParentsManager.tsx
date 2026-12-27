"use client";

import { Link2, UserMinus, UserPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { AcademicFormDialog } from "@/components/academic/AcademicFormDialog";
import { FieldError } from "@/components/academic/FormHelpers";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import {
  DataTable,
  type DataTableColumn,
} from "@/components/shared/DataTable";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AcademicFormState } from "@/lib/academic/action-state";
import { CONTROL_CLASS_NAME } from "@/lib/academic/types";
import {
  createParentAction,
  linkParentStudentAction,
  unlinkParentStudentAction,
} from "@/lib/parents/actions";
import {
  PARENT_RELATIONSHIP_OPTIONS,
  formatParentRelationship,
} from "@/lib/parents/display";

export type ParentManagerRow = {
  id: string;
  userId: string;
  name: string;
  username: string | null;
  email: string;
  userIsActive: boolean;
  phone: string | null;
  occupation: string | null;
  address: string | null;
  children: Array<{
    id: string;
    name: string;
    admissionNumber: string;
    relationship: string;
    isPrimary: boolean;
  }>;
};

export type UnlinkedStudentOptionRow = {
  id: string;
  name: string;
  admissionNumber: string;
  className: string | null;
  sectionName: string | null;
};

function LinkStudentFormFields({
  state,
  pending,
  parents,
  students,
}: {
  state: AcademicFormState;
  pending: boolean;
  parents: ParentManagerRow[];
  students: UnlinkedStudentOptionRow[];
}) {
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="parent-link-parent">Parent</Label>
        <select
          id="parent-link-parent"
          name="parentId"
          required
          disabled={pending}
          aria-invalid={state.fieldErrors?.parentId ? true : undefined}
          className={CONTROL_CLASS_NAME}
          defaultValue=""
        >
          <option value="">Select a parent</option>
          {parents.map((parent) => (
            <option key={parent.id} value={parent.id}>
              {parent.name} ({parent.username ?? parent.email})
            </option>
          ))}
        </select>
        <FieldError message={state.fieldErrors?.parentId} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="parent-link-student">Student</Label>
        <select
          id="parent-link-student"
          name="studentId"
          required
          disabled={pending}
          aria-invalid={state.fieldErrors?.studentId ? true : undefined}
          className={CONTROL_CLASS_NAME}
          defaultValue=""
        >
          <option value="">Select an unlinked student</option>
          {students.map((student) => (
            <option key={student.id} value={student.id}>
              {student.name} · {student.admissionNumber}
              {student.className ? ` · ${student.className}` : ""}
              {student.sectionName ? ` (${student.sectionName})` : ""}
            </option>
          ))}
        </select>
        <FieldError message={state.fieldErrors?.studentId} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="parent-link-relationship">Relationship</Label>
        <select
          id="parent-link-relationship"
          name="relationship"
          required
          disabled={pending}
          aria-invalid={state.fieldErrors?.relationship ? true : undefined}
          className={CONTROL_CLASS_NAME}
          defaultValue="guardian"
        >
          {PARENT_RELATIONSHIP_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <FieldError message={state.fieldErrors?.relationship} />
      </div>

      <div className="flex items-start gap-2 rounded-xl border border-slate-200 p-3">
        <input
          id="parent-link-primary"
          name="isPrimary"
          type="checkbox"
          value="true"
          disabled={pending}
          className="mt-0.5 size-4 rounded border-input"
        />
        <div className="space-y-1">
          <Label htmlFor="parent-link-primary">Primary guardian</Label>
          <p className="text-xs text-muted-foreground">
            Mark this parent as the student&apos;s primary guardian contact.
          </p>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Each student can be linked to exactly one parent or guardian account.
        Existing links must be removed before linking a different parent.
      </p>
    </>
  );
}

function ParentFormFields({
  state,
  pending,
}: {
  state: AcademicFormState;
  pending: boolean;
}) {
  return (
    <>
      <div className="space-y-2">
        <Label htmlFor="parent-full-name">Full name</Label>
        <Input
          id="parent-full-name"
          name="fullName"
          placeholder="Amina Khan"
          required
          disabled={pending}
          aria-invalid={state.fieldErrors?.fullName ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.fullName} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="parent-phone">Phone (optional)</Label>
          <Input
            id="parent-phone"
            name="phone"
            type="tel"
            placeholder="+92 300 1234567"
            disabled={pending}
            aria-invalid={state.fieldErrors?.phone ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.phone} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="parent-occupation">Occupation (optional)</Label>
          <Input
            id="parent-occupation"
            name="occupation"
            placeholder="Engineer"
            disabled={pending}
            aria-invalid={state.fieldErrors?.occupation ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.occupation} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="parent-address">Address (optional)</Label>
        <Textarea
          id="parent-address"
          name="address"
          placeholder="Street, city, postal code"
          rows={2}
          maxLength={300}
          disabled={pending}
          aria-invalid={state.fieldErrors?.address ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.address} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="parent-password">Initial password</Label>
          <Input
            id="parent-password"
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
          <Label htmlFor="parent-confirm-password">Confirm password</Label>
          <Input
            id="parent-confirm-password"
            name="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.confirmPassword ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.confirmPassword} />
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        A school-scoped parent username and email address are generated
        automatically when the profile is created. The initial password is set
        here and can later be changed by an administrator.
      </p>
    </>
  );
}

export function ParentsManager({
  parents,
  unlinkedStudents = [],
  canManage,
}: {
  parents: ParentManagerRow[];
  unlinkedStudents?: UnlinkedStudentOptionRow[];
  canManage: boolean;
}) {
  const router = useRouter();

  async function handleUnlink(parentId: string, studentId: string) {
    const result = await unlinkParentStudentAction(parentId, studentId);

    if (result.status === "error") {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(result.message);
    router.refresh();
  }

  const columns: Array<DataTableColumn<ParentManagerRow>> = [
    {
      id: "name",
      header: "Parent",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.name}</p>
          <p className="text-xs text-muted-foreground">{row.username}</p>
          <p className="text-xs text-muted-foreground">{row.email}</p>
        </div>
      ),
      sortValue: (row) => row.name,
    },
    {
      id: "children",
      header: "Linked students",
      cell: (row) =>
        row.children.length > 0 ? (
          <div className="space-y-2">
            {row.children.map((child) => (
              <div
                key={child.id}
                className="flex items-start justify-between gap-2"
              >
                <div>
                  <p>{child.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {child.admissionNumber} ·{" "}
                    {formatParentRelationship(child.relationship)}
                    {child.isPrimary ? " · Primary" : ""}
                  </p>
                </div>
                {canManage ? (
                  <ConfirmDialog
                    trigger={
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        aria-label={`Unlink ${child.name} from ${row.name}`}
                      >
                        <UserMinus aria-hidden="true" />
                      </Button>
                    }
                    title={`Unlink ${child.name} from ${row.name}?`}
                    description={
                      "This removes the parent-student link. The parent and student accounts remain, and another parent can be linked later."
                    }
                    confirmLabel="Unlink"
                    onConfirm={() => handleUnlink(row.id, child.id)}
                  />
                ) : null}
              </div>
            ))}
          </div>
        ) : (
          <span className="text-muted-foreground">No linked students</span>
        ),
      sortValue: (row) =>
        row.children.map((child) => child.name).join(", "),
    },
    {
      id: "phone",
      header: "Phone",
      cell: (row) => row.phone ?? "—",
      sortValue: (row) => row.phone ?? "",
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
    {
      id: "occupation",
      header: "Occupation",
      cell: (row) => row.occupation ?? "—",
      sortValue: (row) => row.occupation ?? "",
      className: "hidden lg:table-cell",
      headerClassName: "hidden lg:table-cell",
    },
    {
      id: "address",
      header: "Address",
      cell: (row) => row.address ?? "—",
      sortValue: (row) => row.address ?? "",
      className: "hidden xl:table-cell",
      headerClassName: "hidden xl:table-cell",
    },
  ];

  return (
    <DataTable
      caption="Parents"
      columns={columns}
      data={parents}
      getRowId={(row) => row.id}
      getSearchValue={(row) =>
        [
          row.name,
          row.username ?? "",
          row.email,
          row.phone ?? "",
          row.occupation ?? "",
          row.address ?? "",
          ...row.children.flatMap((child) => [
            child.name,
            child.admissionNumber,
          ]),
        ].join(" ")
      }
      searchLabel="Search parents"
      searchPlaceholder="Search names, logins, phone numbers, or linked students..."
      pageSizeOptions={[5, 10, 20]}
      defaultPageSize={5}
      toolbarActions={
        canManage ? (
          <>
            <AcademicFormDialog
              trigger={
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={
                    parents.length === 0 || unlinkedStudents.length === 0
                  }
                  title={
                    parents.length === 0
                      ? "Add a parent before linking a student."
                      : unlinkedStudents.length === 0
                        ? "Every student already has a linked parent or guardian."
                        : undefined
                  }
                >
                  <Link2 aria-hidden="true" />
                  Link student
                </Button>
              }
              title="Link student to parent"
              description="Connect one parent or guardian account to an unlinked student in this school."
              submitLabel="Link student"
              action={linkParentStudentAction}
            >
              {(state, pending) => (
                <LinkStudentFormFields
                  state={state}
                  pending={pending}
                  parents={parents}
                  students={unlinkedStudents}
                />
              )}
            </AcademicFormDialog>
            <AcademicFormDialog
              trigger={
                <Button type="button" size="sm">
                  <UserPlus aria-hidden="true" />
                  Add parent
                </Button>
              }
              title="Add parent"
              description="Create a scoped parent profile, generate its login, and set an initial password."
              submitLabel="Add parent"
              action={createParentAction}
            >
              {(state, pending) => (
                <ParentFormFields state={state} pending={pending} />
              )}
            </AcademicFormDialog>
          </>
        ) : null
      }
      emptyState={
        <EmptyState
          icon={<UserPlus aria-hidden="true" />}
          title="No parents yet"
          description="Add parent profiles to start building this school's parent directory."
        />
      }
    />
  );
}

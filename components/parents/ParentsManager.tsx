"use client";

import { UserPlus } from "lucide-react";

import { AcademicFormDialog } from "@/components/academic/AcademicFormDialog";
import { FieldError } from "@/components/academic/FormHelpers";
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
import { createParentAction } from "@/lib/parents/actions";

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
  canManage,
}: {
  parents: ParentManagerRow[];
  canManage: boolean;
}) {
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
          <div className="space-y-1">
            {row.children.map((child) => (
              <div key={child.id}>
                <p>{child.name}</p>
                <p className="text-xs text-muted-foreground">
                  {child.admissionNumber}
                  {child.isPrimary ? " · Primary" : ""}
                </p>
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

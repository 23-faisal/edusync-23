"use client";

import { Plus, ReceiptText, SquarePen, Trash2, Wallet } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { AcademicFormDialog } from "@/components/academic/AcademicFormDialog";
import { FieldError } from "@/components/academic/FormHelpers";
import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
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
import { CONTROL_CLASS_NAME } from "@/lib/academic/types";
import {
  createFeeCategoryAction,
  createFeeStructureAction,
  deleteFeeCategoryAction,
  deleteFeeStructureAction,
  updateFeeCategoryAction,
  updateFeeStructureAction,
} from "@/lib/fees/actions";
import { FEE_FREQUENCIES } from "@/lib/fees/constants";
import {
  formatFeeAmount,
  formatFeeDueDate,
  formatFeeFrequency,
} from "@/lib/fees/display";
import type {
  FeeCategoryOption,
  FeeCategoryRow,
  FeeClassOption,
  FeeSessionOption,
  FeeStructureRow,
} from "@/lib/fees/types";

function FeeCategoryFields({
  state,
  pending,
  category,
}: {
  state: AcademicFormState;
  pending: boolean;
  category?: FeeCategoryRow;
}) {
  const prefix = category
    ? `fee-category-edit-${category.id}`
    : "fee-category-create";

  return (
    <>
      {category ? <input type="hidden" name="id" value={category.id} /> : null}

      <div className="space-y-2">
        <Label htmlFor={`${prefix}-name`}>Category name</Label>
        <Input
          id={`${prefix}-name`}
          name="name"
          defaultValue={category?.name ?? ""}
          placeholder="Admission Fee"
          required
          disabled={pending}
          aria-invalid={state.fieldErrors?.name ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.name} />
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${prefix}-description`}>Description (optional)</Label>
        <Textarea
          id={`${prefix}-description`}
          name="description"
          defaultValue={category?.description ?? ""}
          placeholder="What this fee category is used for"
          rows={3}
          disabled={pending}
          aria-invalid={state.fieldErrors?.description ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.description} />
      </div>

      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={category?.isActive ?? true}
          disabled={pending}
          className="size-4 rounded border-slate-300 accent-primary"
        />
        Active fee category
      </label>
      <p className="text-xs text-muted-foreground">
        Inactive categories are kept for existing records and can be
        reactivated at any time instead of being deleted.
      </p>
    </>
  );
}

function FeeStructureFields({
  state,
  pending,
  categories,
  sessions,
  classes,
  structure,
}: {
  state: AcademicFormState;
  pending: boolean;
  categories: FeeCategoryOption[];
  sessions: FeeSessionOption[];
  classes: FeeClassOption[];
  structure?: FeeStructureRow;
}) {
  const prefix = structure
    ? `fee-structure-edit-${structure.id}`
    : "fee-structure-create";
  const defaultCategoryId =
    structure?.categoryId ??
    categories.find((category) => category.isActive)?.id ??
    categories[0]?.id ??
    "";
  const defaultSessionId =
    structure?.academicSessionId ??
    sessions.find((session) => session.isActive)?.id ??
    sessions[0]?.id ??
    "";
  const defaultFrequency = structure?.frequency ?? "one_time";

  return (
    <>
      {structure ? (
        <input type="hidden" name="id" value={structure.id} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${prefix}-category`}>Fee category</Label>
          <select
            id={`${prefix}-category`}
            name="categoryId"
            defaultValue={defaultCategoryId}
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.categoryId ? true : undefined}
            className={CONTROL_CLASS_NAME}
          >
            {categories.length === 0 ? (
              <option value="">No fee categories available</option>
            ) : null}
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
                {category.isActive ? "" : " (inactive)"}
              </option>
            ))}
          </select>
          <FieldError message={state.fieldErrors?.categoryId} />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${prefix}-session`}>Academic session</Label>
          <select
            id={`${prefix}-session`}
            name="academicSessionId"
            defaultValue={defaultSessionId}
            required
            disabled={pending}
            aria-invalid={
              state.fieldErrors?.academicSessionId ? true : undefined
            }
            className={CONTROL_CLASS_NAME}
          >
            {sessions.length === 0 ? (
              <option value="">No academic sessions available</option>
            ) : null}
            {sessions.map((session) => (
              <option key={session.id} value={session.id}>
                {session.name}
                {session.isActive ? " (active)" : ""}
              </option>
            ))}
          </select>
          <FieldError message={state.fieldErrors?.academicSessionId} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${prefix}-class`}>Class (optional)</Label>
        <select
          id={`${prefix}-class`}
          name="classId"
          defaultValue={structure?.classId ?? ""}
          disabled={pending}
          aria-invalid={state.fieldErrors?.classId ? true : undefined}
          className={CONTROL_CLASS_NAME}
        >
          <option value="">All classes (school-wide)</option>
          {classes.map((classRow) => (
            <option key={classRow.id} value={classRow.id}>
              {classRow.name} · {classRow.academicSessionName}
            </option>
          ))}
        </select>
        <FieldError message={state.fieldErrors?.classId} />
        <p className="text-xs text-muted-foreground">
          Leave unset to create a school-wide fee structure, or select a class
          from the chosen academic session.
        </p>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${prefix}-name`}>Fee structure name</Label>
        <Input
          id={`${prefix}-name`}
          name="name"
          defaultValue={structure?.name ?? ""}
          placeholder="Grade 1 Monthly Tuition"
          required
          disabled={pending}
          aria-invalid={state.fieldErrors?.name ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.name} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor={`${prefix}-amount`}>Amount</Label>
          <Input
            id={`${prefix}-amount`}
            name="amount"
            type="number"
            min={0}
            step="0.01"
            defaultValue={structure?.amount ?? ""}
            placeholder="1000"
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.amount ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.amount} />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${prefix}-frequency`}>Frequency</Label>
          <select
            id={`${prefix}-frequency`}
            name="frequency"
            defaultValue={defaultFrequency}
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.frequency ? true : undefined}
            className={CONTROL_CLASS_NAME}
          >
            {FEE_FREQUENCIES.map((frequency) => (
              <option key={frequency} value={frequency}>
                {formatFeeFrequency(frequency)}
              </option>
            ))}
          </select>
          <FieldError message={state.fieldErrors?.frequency} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor={`${prefix}-due-date`}>Due date (optional)</Label>
        <Input
          id={`${prefix}-due-date`}
          name="dueDate"
          type="date"
          defaultValue={structure?.dueDate ?? ""}
          disabled={pending}
          aria-invalid={state.fieldErrors?.dueDate ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.dueDate} />
      </div>

      <label className="flex items-center gap-2 text-sm font-medium">
        <input
          type="checkbox"
          name="isActive"
          defaultChecked={structure?.isActive ?? true}
          disabled={pending}
          className="size-4 rounded border-slate-300 accent-primary"
        />
        Active fee structure
      </label>
    </>
  );
}

function uniqueOptions<T extends { value: string; label: string }>(
  options: T[],
): T[] {
  const seen = new Set<string>();
  const result: T[] = [];

  for (const option of options) {
    if (seen.has(option.value)) {
      continue;
    }

    seen.add(option.value);
    result.push(option);
  }

  return result;
}

export function FeeSetupManager({
  categories,
  structures,
  sessions,
  classes,
  canManage,
}: {
  categories: FeeCategoryRow[];
  structures: FeeStructureRow[];
  sessions: FeeSessionOption[];
  classes: FeeClassOption[];
  canManage: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [activeView, setActiveView] = useState<"categories" | "structures">(
    "categories",
  );
  const categoryOptions: FeeCategoryOption[] = categories.map((category) => ({
    id: category.id,
    name: category.name,
    isActive: category.isActive,
  }));
  const canAddStructure = categoryOptions.length > 0 && sessions.length > 0;

  function handleViewChange(view: "categories" | "structures") {
    if (view === activeView) {
      return;
    }

    setActiveView(view);
    router.replace(pathname, { scroll: false });
  }

  async function handleDeleteCategory(id: string) {
    const result = await deleteFeeCategoryAction(id);

    if (result.status === "error") {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(result.message);
    router.refresh();
  }

  async function handleDeleteStructure(id: string) {
    const result = await deleteFeeStructureAction(id);

    if (result.status === "error") {
      toast.error(result.message);
      throw new Error(result.message);
    }

    toast.success(result.message);
    router.refresh();
  }

  const categoryColumns: Array<DataTableColumn<FeeCategoryRow>> = [
    {
      id: "name",
      header: "Fee category",
      cell: (row) => (
        <div>
          <p className="font-medium">{row.name}</p>
          {row.description ? (
            <p className="text-xs text-muted-foreground">{row.description}</p>
          ) : null}
        </div>
      ),
      sortValue: (row) => row.name,
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={row.isActive ? "default" : "secondary"}>
          {row.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
      sortValue: (row) => (row.isActive ? 1 : 0),
    },
    {
      id: "structures",
      header: "Structures",
      cell: (row) => row.structureCount,
      sortValue: (row) => row.structureCount,
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
  ];

  if (canManage) {
    categoryColumns.push({
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1.5">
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
            title="Edit fee category"
            description="Update the fee category name, description, or active status."
            submitLabel="Save changes"
            action={updateFeeCategoryAction}
          >
            {(state, pending) => (
              <FeeCategoryFields
                state={state}
                pending={pending}
                category={row}
              />
            )}
          </AcademicFormDialog>

          <ConfirmDialog
            trigger={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-destructive hover:text-destructive"
                aria-label={`Delete ${row.name}`}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            }
            title={`Delete ${row.name}?`}
            description="Categories used by fee structures cannot be deleted. Deactivate a category instead to keep its history."
            confirmLabel="Delete fee category"
            onConfirm={() => handleDeleteCategory(row.id)}
          />
        </div>
      ),
    });
  }

  const categoryFilters: Array<DataTableFilter<FeeCategoryRow>> = [
    {
      key: "status",
      label: "Status",
      allLabel: "All statuses",
      options: [
        { label: "Active", value: "active" },
        { label: "Inactive", value: "inactive" },
      ],
      getValue: (row) => (row.isActive ? "active" : "inactive"),
    },
  ];

  const structureColumns: Array<DataTableColumn<FeeStructureRow>> = [
    {
      id: "name",
      header: "Fee structure",
      cell: (row) => <span className="font-medium">{row.name}</span>,
      sortValue: (row) => row.name,
    },
    {
      id: "category",
      header: "Category",
      cell: (row) => row.categoryName,
      sortValue: (row) => row.categoryName,
    },
    {
      id: "session",
      header: "Session",
      cell: (row) => row.academicSessionName,
      sortValue: (row) => row.academicSessionName,
      className: "hidden md:table-cell",
      headerClassName: "hidden md:table-cell",
    },
    {
      id: "class",
      header: "Class",
      cell: (row) => row.className ?? "All classes",
      sortValue: (row) => row.className ?? "",
      className: "hidden lg:table-cell",
      headerClassName: "hidden lg:table-cell",
    },
    {
      id: "amount",
      header: "Amount",
      align: "right",
      cell: (row) => (
        <span className="tabular-nums">{formatFeeAmount(row.amount)}</span>
      ),
      sortValue: (row) => row.amount,
    },
    {
      id: "frequency",
      header: "Frequency",
      cell: (row) => formatFeeFrequency(row.frequency),
      sortValue: (row) => formatFeeFrequency(row.frequency),
      className: "hidden sm:table-cell",
      headerClassName: "hidden sm:table-cell",
    },
    {
      id: "dueDate",
      header: "Due date",
      cell: (row) => formatFeeDueDate(row.dueDate),
      sortValue: (row) => row.dueDate ?? "",
      className: "hidden lg:table-cell",
      headerClassName: "hidden lg:table-cell",
    },
    {
      id: "status",
      header: "Status",
      cell: (row) => (
        <Badge variant={row.isActive ? "default" : "secondary"}>
          {row.isActive ? "Active" : "Inactive"}
        </Badge>
      ),
      sortValue: (row) => (row.isActive ? 1 : 0),
    },
  ];

  if (canManage) {
    structureColumns.push({
      id: "actions",
      header: <span className="sr-only">Actions</span>,
      align: "right",
      cell: (row) => (
        <div className="flex items-center justify-end gap-1.5">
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
            title="Edit fee structure"
            description="Update the fee category, session, class, amount, frequency, due date, or active status."
            submitLabel="Save changes"
            action={updateFeeStructureAction}
          >
            {(state, pending) => (
              <FeeStructureFields
                state={state}
                pending={pending}
                categories={categoryOptions}
                sessions={sessions}
                classes={classes}
                structure={row}
              />
            )}
          </AcademicFormDialog>

          <ConfirmDialog
            trigger={
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="text-destructive hover:text-destructive"
                aria-label={`Delete ${row.name}`}
              >
                <Trash2 aria-hidden="true" />
              </Button>
            }
            title={`Delete ${row.name}?`}
            description="Structures with assigned student fees cannot be deleted. Deactivate the structure instead to preserve fee history."
            confirmLabel="Delete fee structure"
            onConfirm={() => handleDeleteStructure(row.id)}
          />
        </div>
      ),
    });
  }

  const structureCategoryOptions = uniqueOptions(
    categories.map((category) => ({
      label: category.name,
      value: category.id,
    })),
  );
  const structureFilters: Array<DataTableFilter<FeeStructureRow>> = [
    {
      key: "category",
      label: "Category",
      allLabel: "All categories",
      options: structureCategoryOptions,
      getValue: (row) => row.categoryId,
    },
    {
      key: "status",
      label: "Status",
      allLabel: "All statuses",
      options: [
        { label: "Active", value: "active" },
        { label: "Inactive", value: "inactive" },
      ],
      getValue: (row) => (row.isActive ? "active" : "inactive"),
    },
  ];

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Fee setup views"
        className="inline-flex rounded-xl border border-slate-200 bg-white p-1"
      >
        <Button
          type="button"
          role="tab"
          aria-selected={activeView === "categories"}
          variant={activeView === "categories" ? "default" : "ghost"}
          size="sm"
          onClick={() => handleViewChange("categories")}
        >
          Fee categories ({categories.length})
        </Button>
        <Button
          type="button"
          role="tab"
          aria-selected={activeView === "structures"}
          variant={activeView === "structures" ? "default" : "ghost"}
          size="sm"
          onClick={() => handleViewChange("structures")}
        >
          Fee structures ({structures.length})
        </Button>
      </div>

      {activeView === "categories" ? (
        <section
          role="tabpanel"
          aria-label="Fee categories"
          className="space-y-3"
        >
          <div>
            <h2 className="text-base font-semibold">Fee categories</h2>
            <p className="text-sm text-muted-foreground">
              Organize school fees into categories such as admission fee,
              monthly fee, cultural fee, and other fee for the active school.
            </p>
          </div>

          <DataTable
            caption="School fee categories"
            columns={categoryColumns}
            data={categories}
            filters={categoryFilters}
            getRowId={(row) => row.id}
            getSearchValue={(row) =>
              [
                row.name,
                row.description ?? "",
                row.isActive ? "active" : "inactive",
              ].join(" ")
            }
            searchLabel="Search fee categories"
            searchPlaceholder="Search fee categories..."
            toolbarActions={
              canManage ? (
                <AcademicFormDialog
                  trigger={
                    <Button type="button" size="sm">
                      <Plus aria-hidden="true" />
                      Add fee category
                    </Button>
                  }
                  title="Add fee category"
                  description="Create a fee category for the active school."
                  submitLabel="Create fee category"
                  action={createFeeCategoryAction}
                >
                  {(state, pending) => (
                    <FeeCategoryFields state={state} pending={pending} />
                  )}
                </AcademicFormDialog>
              ) : null
            }
            emptyState={
              <EmptyState
                icon={<Wallet aria-hidden="true" />}
                title="No fee categories yet"
                description="Create categories such as Admission Fee, Monthly Fee, Cultural Fee, and Other Fee before defining fee structures."
              />
            }
          />
        </section>
      ) : (
        <section
          role="tabpanel"
          aria-label="Fee structures"
          className="space-y-3"
        >
          <div>
            <h2 className="text-base font-semibold">Fee structures</h2>
            <p className="text-sm text-muted-foreground">
              Define fee amounts for an academic session, category, and
              optional class, including frequency and due date.
            </p>
          </div>

          <DataTable
            caption="School fee structures"
            columns={structureColumns}
            data={structures}
            filters={structureFilters}
            getRowId={(row) => row.id}
            getSearchValue={(row) =>
              [
                row.name,
                row.categoryName,
                row.academicSessionName,
                row.className ?? "all classes",
                formatFeeFrequency(row.frequency),
                row.isActive ? "active" : "inactive",
              ].join(" ")
            }
            searchLabel="Search fee structures"
            searchPlaceholder="Search fee structures, categories, or classes..."
            toolbarActions={
              canManage ? (
                <AcademicFormDialog
                  trigger={
                    <Button
                      type="button"
                      size="sm"
                      disabled={!canAddStructure}
                      title={
                        canAddStructure
                          ? undefined
                          : "Create a fee category and academic session first"
                      }
                    >
                      <Plus aria-hidden="true" />
                      Add fee structure
                    </Button>
                  }
                  title="Add fee structure"
                  description="Create a fee structure for the active school."
                  submitLabel="Create fee structure"
                  action={createFeeStructureAction}
                >
                  {(state, pending) => (
                    <FeeStructureFields
                      state={state}
                      pending={pending}
                      categories={categoryOptions}
                      sessions={sessions}
                      classes={classes}
                    />
                  )}
                </AcademicFormDialog>
              ) : null
            }
            emptyState={
              <EmptyState
                icon={<ReceiptText aria-hidden="true" />}
                title="No fee structures yet"
                description="Create a fee category and academic session first, then add fee structures with amounts and frequencies."
              />
            }
          />
        </section>
      )}
    </div>
  );
}

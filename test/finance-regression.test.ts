import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { getTableColumns, getTableName } from "drizzle-orm";
import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import {
  can,
  PERMISSION_DEFINITIONS,
  rolesWithPermission,
} from "@/lib/auth/permissions";
import { USER_ROLES } from "@/lib/auth/roles";
import { feePayments } from "@/lib/db/schema";

const FINANCE_MUTATION_PERMISSIONS = [
  "finance.manage",
  "finance.payment.record",
  "finance.refund.record",
] as const;

const FINANCE_READ_PERMISSIONS = [
  "finance.setup.view",
  "finance.view",
  "finance.receipt.download",
  "finance.reports.view",
  "finance.reports.export",
] as const;

function readProjectFile(relativePath: string): string {
  return readFileSync(resolve(process.cwd(), relativePath), "utf8");
}

function indexColumnNames(
  index: ReturnType<typeof getTableConfig>["indexes"][number],
): Array<string | undefined> {
  return index.config.columns.map((column) =>
    column && "name" in column ? column.name : undefined,
  );
}

describe("finance permission regression", () => {
  it("allows only accounts and super admins to mutate finance records", () => {
    for (const permission of FINANCE_MUTATION_PERMISSIONS) {
      expect(rolesWithPermission(permission), permission).toEqual([
        "accounts",
        "super_admin",
      ]);
      expect(PERMISSION_DEFINITIONS[permission].readOnly, permission).toBe(
        false,
      );

      for (const role of USER_ROLES) {
        expect(can({ role }, permission), `${role}:${permission}`).toBe(
          role === "accounts" || role === "super_admin",
        );
        expect(
          can({ role, isGuest: true }, permission),
          `guest:${role}:${permission}`,
        ).toBe(false);
      }
    }
  });

  it("keeps finance read permissions limited to the expected roles", () => {
    expect(rolesWithPermission("finance.view")).toEqual([
      "super_admin",
      "admin",
      "accounts",
      "student",
      "parent",
    ]);
    expect(rolesWithPermission("finance.setup.view")).toEqual([
      "super_admin",
      "admin",
      "accounts",
    ]);
    expect(rolesWithPermission("finance.receipt.download")).toEqual([
      "super_admin",
      "admin",
      "accounts",
      "student",
      "parent",
    ]);
    expect(rolesWithPermission("finance.reports.view")).toEqual([
      "super_admin",
      "admin",
      "accounts",
    ]);
    expect(rolesWithPermission("finance.reports.export")).toEqual([
      "super_admin",
      "admin",
      "accounts",
    ]);

    for (const permission of FINANCE_READ_PERMISSIONS) {
      expect(PERMISSION_DEFINITIONS[permission].readOnly, permission).toBe(
        true,
      );
      expect(
        can({ role: "admin", isGuest: true }, permission),
        `guest:${permission}`,
      ).toBe(true);
    }
  });
});

describe("immutable payment ledger regression", () => {
  it("keeps fee_payments append-only with no mutable timestamp column", () => {
    const columns = Object.keys(getTableColumns(feePayments));

    expect(getTableName(feePayments)).toBe("fee_payments");
    expect(columns).toEqual(
      expect.arrayContaining([
        "transactionType",
        "relatedPaymentId",
        "receiptSnapshot",
        "receiptNumber",
      ]),
    );
    expect(columns).not.toContain("updatedAt");
    expect(columns).not.toContain("deletedAt");
  });

  it("enforces unique school-scoped receipt numbers and one void per payment", () => {
    const indexes = getTableConfig(feePayments).indexes;
    const receiptIndex = indexes.find(
      (index) => index.config.name === "fee_payments_receipt_number_unique",
    );
    const voidIndex = indexes.find(
      (index) => index.config.name === "fee_payments_single_void_unique",
    );
    const relatedIndex = indexes.find(
      (index) => index.config.name === "fee_payments_related_payment_id_idx",
    );
    const typeIndex = indexes.find(
      (index) => index.config.name === "fee_payments_transaction_type_idx",
    );

    expect(receiptIndex?.config.unique).toBe(true);
    expect(indexColumnNames(receiptIndex!)).toEqual([
      "school_id",
      "receipt_number",
    ]);
    expect(voidIndex?.config.unique).toBe(true);
    expect(indexColumnNames(voidIndex!)).toEqual([
      "school_id",
      "related_payment_id",
    ]);
    expect(relatedIndex).toBeDefined();
    expect(typeIndex).toBeDefined();
  });

  it("ships a migration trigger that blocks UPDATE and DELETE on fee_payments", () => {
    const migration = readProjectFile(
      "drizzle/0016_fee_payments_immutable_ledger.sql",
    );

    expect(migration).toContain(
      'CREATE OR REPLACE FUNCTION "public"."prevent_fee_payments_mutation"()',
    );
    expect(migration).toContain("RAISE EXCEPTION");
    expect(migration).toContain(
      'CREATE TRIGGER "fee_payments_immutable_ledger"',
    );
    expect(migration).toContain("BEFORE UPDATE OR DELETE ON \"fee_payments\"");
    expect(migration).toContain(
      'CREATE UNIQUE INDEX "fee_payments_single_void_unique"',
    );
    expect(migration).toContain(
      'WHERE "fee_payments"."transaction_type" = \'void\'',
    );
    expect(migration).toContain('ALTER TABLE "fee_payments" DROP COLUMN "updated_at"');
    expect(migration).not.toMatch(/UPDATE\s+"fee_payments"/i);
    expect(migration).not.toMatch(/DELETE\s+FROM\s+"fee_payments"/i);
  });

  it("never updates or deletes ledger entries in payment actions", () => {
    const actionsSource = readProjectFile("lib/payments/actions.ts");

    expect(actionsSource).not.toMatch(/\bupdate\s*\(\s*feePayments\b/);
    expect(actionsSource).not.toMatch(/\bdelete\s*\(\s*feePayments\b/);
    expect(actionsSource).toMatch(/\binsert\s*\(\s*feePayments\b/);
  });
});

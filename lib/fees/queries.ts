import "server-only";

import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db";
import {
  academicSessions,
  classes,
  feeCategories,
  feePayments,
  feeStructures,
  invoices,
  sections,
  studentFees,
  students,
  users,
} from "@/lib/db/schema";
import type {
  FeeClassOption,
  FeeSessionOption,
  FeeSetupWorkspace,
  StudentFeeRow,
  StudentFeeStructureOption,
  StudentFeeStudentOption,
  StudentFeeWorkspace,
} from "@/lib/fees/types";
import {
  calculateBalance,
  calculateNetDue,
  getSignedLedgerAmount,
  roundMoney,
} from "@/lib/payments/ledger";

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

function emptyWorkspace(): FeeSetupWorkspace {
  return {
    categories: [],
    structures: [],
    sessions: [],
    classes: [],
  };
}

function emptyStudentFeeWorkspace(): StudentFeeWorkspace {
  return {
    fees: [],
    students: [],
    structures: [],
    sessions: [],
    classes: [],
  };
}

async function getFeeSessionOptions(
  schoolId: string,
): Promise<FeeSessionOption[]> {
  return db
    .select({
      id: academicSessions.id,
      name: academicSessions.name,
      isActive: academicSessions.isActive,
    })
    .from(academicSessions)
    .where(eq(academicSessions.schoolId, schoolId))
    .orderBy(
      desc(academicSessions.isActive),
      desc(academicSessions.startDate),
      asc(academicSessions.name),
    );
}

async function getFeeClassOptions(schoolId: string): Promise<FeeClassOption[]> {
  return db
    .select({
      id: classes.id,
      name: classes.name,
      academicSessionId: classes.academicSessionId,
      academicSessionName: academicSessions.name,
    })
    .from(classes)
    .innerJoin(
      academicSessions,
      and(
        eq(classes.academicSessionId, academicSessions.id),
        eq(academicSessions.schoolId, schoolId),
      ),
    )
    .where(eq(classes.schoolId, schoolId))
    .orderBy(
      desc(academicSessions.isActive),
      asc(academicSessions.name),
      asc(classes.name),
    );
}

export async function getFeeSetupWorkspace(
  schoolId: string,
): Promise<FeeSetupWorkspace> {
  if (!isUuid(schoolId)) {
    return emptyWorkspace();
  }

  const categoryRows = await db
    .select({
      id: feeCategories.id,
      name: feeCategories.name,
      description: feeCategories.description,
      isActive: feeCategories.isActive,
    })
    .from(feeCategories)
    .where(eq(feeCategories.schoolId, schoolId))
    .orderBy(desc(feeCategories.isActive), asc(feeCategories.name));

  const structureRows = await db
    .select({
      id: feeStructures.id,
      categoryId: feeStructures.categoryId,
      categoryName: feeCategories.name,
      academicSessionId: feeStructures.academicSessionId,
      academicSessionName: academicSessions.name,
      classId: feeStructures.classId,
      className: classes.name,
      name: feeStructures.name,
      amount: feeStructures.amount,
      frequency: feeStructures.frequency,
      dueDate: feeStructures.dueDate,
      isActive: feeStructures.isActive,
    })
    .from(feeStructures)
    .innerJoin(
      feeCategories,
      and(
        eq(feeStructures.categoryId, feeCategories.id),
        eq(feeCategories.schoolId, schoolId),
      ),
    )
    .innerJoin(
      academicSessions,
      and(
        eq(feeStructures.academicSessionId, academicSessions.id),
        eq(academicSessions.schoolId, schoolId),
      ),
    )
    .leftJoin(
      classes,
      and(
        eq(feeStructures.classId, classes.id),
        eq(classes.schoolId, schoolId),
      ),
    )
    .where(eq(feeStructures.schoolId, schoolId))
    .orderBy(
      desc(feeStructures.isActive),
      asc(feeCategories.name),
      asc(academicSessions.name),
      asc(feeStructures.name),
    );

  const sessionRows = await getFeeSessionOptions(schoolId);
  const classRows = await getFeeClassOptions(schoolId);

  const structureCounts = new Map<string, number>();

  for (const structure of structureRows) {
    structureCounts.set(
      structure.categoryId,
      (structureCounts.get(structure.categoryId) ?? 0) + 1,
    );
  }

  return {
    categories: categoryRows.map((category) => ({
      ...category,
      structureCount: structureCounts.get(category.id) ?? 0,
    })),
    structures: structureRows,
    sessions: sessionRows,
    classes: classRows,
  };
}

export async function getStudentFeeWorkspace(
  schoolId: string,
): Promise<StudentFeeWorkspace> {
  if (!isUuid(schoolId)) {
    return emptyStudentFeeWorkspace();
  }

  const feeRows = await db
    .select({
      id: studentFees.id,
      studentId: studentFees.studentId,
      studentName: users.name,
      admissionNumber: students.admissionNumber,
      classId: students.classId,
      className: classes.name,
      sectionName: sections.name,
      feeStructureId: studentFees.feeStructureId,
      structureName: feeStructures.name,
      categoryName: feeCategories.name,
      frequency: feeStructures.frequency,
      academicSessionName: academicSessions.name,
      amountDue: studentFees.amountDue,
      discount: studentFees.discount,
      dueDate: studentFees.dueDate,
      status: studentFees.status,
      invoiceNumber: invoices.invoiceNumber,
    })
    .from(studentFees)
    .innerJoin(
      students,
      and(
        eq(studentFees.studentId, students.id),
        eq(students.schoolId, schoolId),
      ),
    )
    .innerJoin(
      users,
      and(eq(students.userId, users.id), eq(users.schoolId, schoolId)),
    )
    .innerJoin(
      feeStructures,
      and(
        eq(studentFees.feeStructureId, feeStructures.id),
        eq(feeStructures.schoolId, schoolId),
      ),
    )
    .innerJoin(
      feeCategories,
      and(
        eq(feeStructures.categoryId, feeCategories.id),
        eq(feeCategories.schoolId, schoolId),
      ),
    )
    .innerJoin(
      academicSessions,
      and(
        eq(feeStructures.academicSessionId, academicSessions.id),
        eq(academicSessions.schoolId, schoolId),
      ),
    )
    .leftJoin(
      classes,
      and(eq(students.classId, classes.id), eq(classes.schoolId, schoolId)),
    )
    .leftJoin(
      sections,
      and(
        eq(students.sectionId, sections.id),
        eq(sections.schoolId, schoolId),
      ),
    )
    .leftJoin(
      invoices,
      and(
        eq(invoices.studentFeeId, studentFees.id),
        eq(invoices.schoolId, schoolId),
      ),
    )
    .where(eq(studentFees.schoolId, schoolId))
    .orderBy(
      asc(studentFees.dueDate),
      asc(users.name),
      asc(feeStructures.name),
    );

  const paymentRows = await db
    .select({
      studentFeeId: feePayments.studentFeeId,
      amount: feePayments.amount,
      transactionType: feePayments.transactionType,
    })
    .from(feePayments)
    .where(eq(feePayments.schoolId, schoolId));

  const studentRows: StudentFeeStudentOption[] = await db
    .select({
      id: students.id,
      name: users.name,
      admissionNumber: students.admissionNumber,
      classId: students.classId,
      className: classes.name,
      sectionName: sections.name,
    })
    .from(students)
    .innerJoin(
      users,
      and(eq(students.userId, users.id), eq(users.schoolId, schoolId)),
    )
    .leftJoin(
      classes,
      and(eq(students.classId, classes.id), eq(classes.schoolId, schoolId)),
    )
    .leftJoin(
      sections,
      and(
        eq(students.sectionId, sections.id),
        eq(sections.schoolId, schoolId),
      ),
    )
    .where(
      and(eq(students.schoolId, schoolId), eq(students.status, "active")),
    )
    .orderBy(asc(users.name));

  const structureRows: StudentFeeStructureOption[] = await db
    .select({
      id: feeStructures.id,
      name: feeStructures.name,
      categoryName: feeCategories.name,
      academicSessionId: feeStructures.academicSessionId,
      academicSessionName: academicSessions.name,
      classId: feeStructures.classId,
      className: classes.name,
      amount: feeStructures.amount,
      frequency: feeStructures.frequency,
      dueDate: feeStructures.dueDate,
    })
    .from(feeStructures)
    .innerJoin(
      feeCategories,
      and(
        eq(feeStructures.categoryId, feeCategories.id),
        eq(feeCategories.schoolId, schoolId),
      ),
    )
    .innerJoin(
      academicSessions,
      and(
        eq(feeStructures.academicSessionId, academicSessions.id),
        eq(academicSessions.schoolId, schoolId),
      ),
    )
    .leftJoin(
      classes,
      and(
        eq(feeStructures.classId, classes.id),
        eq(classes.schoolId, schoolId),
      ),
    )
    .where(
      and(
        eq(feeStructures.schoolId, schoolId),
        eq(feeStructures.isActive, true),
        eq(feeCategories.isActive, true),
      ),
    )
    .orderBy(
      desc(academicSessions.isActive),
      asc(feeCategories.name),
      asc(feeStructures.name),
    );

  const sessionRows = await getFeeSessionOptions(schoolId);
  const classRows = await getFeeClassOptions(schoolId);

  const paidByFee = new Map<string, number>();

  for (const payment of paymentRows) {
    paidByFee.set(
      payment.studentFeeId,
      roundMoney(
        (paidByFee.get(payment.studentFeeId) ?? 0) +
          getSignedLedgerAmount(payment),
      ),
    );
  }

  const fees: StudentFeeRow[] = feeRows.map((fee) => {
    const netDue = calculateNetDue(fee.amountDue, fee.discount);
    const paidAmount = paidByFee.get(fee.id) ?? 0;

    return {
      ...fee,
      netDue,
      paidAmount,
      balance: calculateBalance(netDue, paidAmount),
    };
  });

  return {
    fees,
    students: studentRows,
    structures: structureRows,
    sessions: sessionRows,
    classes: classRows,
  };
}

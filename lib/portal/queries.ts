import "server-only";

import { and, asc, desc, eq, type AnyColumn } from "drizzle-orm";
import { z } from "zod";

import { db } from "@/lib/db";
import {
  academicSessions,
  classes,
  examResults,
  exams,
  examSchedules,
  feeCategories,
  feePayments,
  feeStructures,
  invoices,
  marks,
  parents,
  schools,
  sections,
  studentAttendance,
  studentFees,
  studentParents,
  students,
  subjects,
  users,
  type ParentRelationship,
  type UserRole,
} from "@/lib/db/schema";
import type { FeeReceiptSnapshot } from "@/lib/fees/types";
import { parseFeeReceiptSnapshot } from "@/lib/receipts/snapshot";

export type PortalStudentProfile = {
  id: string;
  userId: string;
  name: string;
  username: string | null;
  email: string;
  admissionNumber: string;
  className: string | null;
  sectionName: string | null;
  academicSessionName: string | null;
  dateOfBirth: string | null;
  admissionDate: string;
  phone: string | null;
  address: string | null;
  status: string;
};

export type PortalAttendanceSummary = {
  total: number;
  present: number;
  absent: number;
  late: number;
  excused: number;
};

export type PortalAttendanceRecord = {
  id: string;
  date: string;
  status: string;
  remarks: string | null;
};

export type PortalPublishedResult = {
  id: string;
  examId: string;
  examName: string;
  examStartDate: string | null;
  examEndDate: string | null;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  grade: string | null;
  gradePoint: number | null;
  status: string;
};

export type PortalPublishedMark = {
  id: string;
  examId: string;
  examName: string;
  subjectName: string;
  subjectCode: string;
  examDate: string;
  maxMarks: number;
  passingMarks: number;
  marksObtained: number;
  isAbsent: boolean;
  remarks: string | null;
};

export type PortalFeeRecord = {
  id: string;
  categoryName: string;
  structureName: string;
  academicSessionName: string;
  amountDue: number;
  discount: number;
  netDue: number;
  paidAmount: number;
  balance: number;
  dueDate: string | null;
  status: string;
};

export type PortalPaymentRecord = {
  id: string;
  receiptNumber: string;
  transactionType: string;
  relatedPaymentId: string | null;
  amount: number;
  method: string;
  paidAt: string;
  reference: string | null;
  notes: string | null;
  studentFeeId: string;
  categoryName: string;
  structureName: string;
};

export type PortalStudentRecord = {
  profile: PortalStudentProfile;
  attendance: {
    records: PortalAttendanceRecord[];
    summary: PortalAttendanceSummary;
  };
  results: PortalPublishedResult[];
  marks: PortalPublishedMark[];
  fees: PortalFeeRecord[];
  payments: PortalPaymentRecord[];
};

export type ParentPortalProfile = {
  id: string;
  userId: string;
  name: string;
  username: string | null;
  email: string;
  userIsActive: boolean;
  phone: string | null;
  occupation: string | null;
  address: string | null;
};

export type ParentLinkedChild = {
  id: string;
  name: string;
  admissionNumber: string;
  status: string;
  relationship: ParentRelationship;
  isPrimary: boolean;
  className: string | null;
  sectionName: string | null;
};

export type ParentLinkedStudent = {
  studentId: string;
  relationship: ParentRelationship;
  isPrimary: boolean;
};

export type PortalReceipt = {
  id: string;
  receiptNumber: string;
  transactionType: string;
  relatedPaymentId: string | null;
  relatedReceiptNumber: string | null;
  amount: number;
  method: string;
  paidAt: string;
  reference: string | null;
  notes: string | null;
  schoolName: string;
  schoolCode: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  className: string | null;
  sectionName: string | null;
  categoryName: string;
  structureName: string;
  academicSessionName: string;
  invoiceNumber: string | null;
  feeAmountDue: number | null;
  feeDiscount: number | null;
  netDue: number | null;
  balanceAfter: number | null;
  feeStatusAfter: string | null;
  invoiceStatusAfter: string | null;
  recordedByName: string | null;
  receiptSnapshot: FeeReceiptSnapshot | null;
};

type PortalReceiptRow = Omit<
  PortalReceipt,
  | "relatedReceiptNumber"
  | "feeAmountDue"
  | "feeDiscount"
  | "netDue"
  | "balanceAfter"
  | "feeStatusAfter"
  | "invoiceStatusAfter"
  | "recordedByName"
  | "receiptSnapshot"
> & {
  studentUserId: string;
  receiptSnapshot: unknown;
};

function isUuid(value: string): boolean {
  return z.uuid().safeParse(value).success;
}

export async function getPortalStudentData(
  schoolId: string,
  studentId: string,
): Promise<PortalStudentRecord | null> {
  if (!isUuid(schoolId) || !isUuid(studentId)) {
    return null;
  }

  const [profile] = await db
    .select({
      id: students.id,
      userId: students.userId,
      name: users.name,
      username: users.username,
      email: users.email,
      admissionNumber: students.admissionNumber,
      className: classes.name,
      sectionName: sections.name,
      academicSessionName: academicSessions.name,
      dateOfBirth: students.dateOfBirth,
      admissionDate: students.admissionDate,
      phone: students.phone,
      address: students.address,
      status: students.status,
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
    .leftJoin(
      academicSessions,
      and(
        eq(classes.academicSessionId, academicSessions.id),
        eq(academicSessions.schoolId, schoolId),
      ),
    )
    .where(and(eq(students.id, studentId), eq(students.schoolId, schoolId)))
    .limit(1);

  if (!profile) {
    return null;
  }

  const [attendanceRows, resultRows, markRows, feeRows, paymentRows] =
    await Promise.all([
      db
        .select({
          id: studentAttendance.id,
          date: studentAttendance.date,
          status: studentAttendance.status,
          remarks: studentAttendance.remarks,
        })
        .from(studentAttendance)
        .where(
          and(
            eq(studentAttendance.schoolId, schoolId),
            eq(studentAttendance.studentId, studentId),
          ),
        )
        .orderBy(desc(studentAttendance.date)),
      db
        .select({
          id: examResults.id,
          examId: exams.id,
          examName: exams.name,
          examStartDate: exams.startDate,
          examEndDate: exams.endDate,
          totalMarks: examResults.totalMarks,
          obtainedMarks: examResults.obtainedMarks,
          percentage: examResults.percentage,
          grade: examResults.grade,
          gradePoint: examResults.gradePoint,
          status: examResults.status,
        })
        .from(examResults)
        .innerJoin(
          exams,
          and(eq(examResults.examId, exams.id), eq(exams.schoolId, schoolId)),
        )
        .where(
          and(
            eq(examResults.schoolId, schoolId),
            eq(examResults.studentId, studentId),
            eq(examResults.publicationStatus, "published"),
          ),
        )
        .orderBy(desc(exams.startDate), asc(exams.name)),
      db
        .select({
          id: marks.id,
          examId: exams.id,
          examName: exams.name,
          subjectName: subjects.name,
          subjectCode: subjects.code,
          examDate: examSchedules.examDate,
          maxMarks: examSchedules.maxMarks,
          passingMarks: examSchedules.passingMarks,
          marksObtained: marks.marksObtained,
          isAbsent: marks.isAbsent,
          remarks: marks.remarks,
        })
        .from(marks)
        .innerJoin(
          examSchedules,
          and(
            eq(marks.examScheduleId, examSchedules.id),
            eq(examSchedules.schoolId, schoolId),
          ),
        )
        .innerJoin(
          exams,
          and(
            eq(examSchedules.examId, exams.id),
            eq(exams.schoolId, schoolId),
          ),
        )
        .innerJoin(
          subjects,
          and(
            eq(examSchedules.subjectId, subjects.id),
            eq(subjects.schoolId, schoolId),
          ),
        )
        .innerJoin(
          examResults,
          and(
            eq(examResults.schoolId, schoolId),
            eq(examResults.studentId, studentId),
            eq(examResults.examId, examSchedules.examId),
            eq(examResults.publicationStatus, "published"),
          ),
        )
        .where(
          and(
            eq(marks.schoolId, schoolId),
            eq(marks.studentId, studentId),
            eq(examResults.publicationStatus, "published"),
          ),
        )
        .orderBy(desc(exams.startDate), asc(subjects.name)),
      db
        .select({
          id: studentFees.id,
          categoryName: feeCategories.name,
          structureName: feeStructures.name,
          academicSessionName: academicSessions.name,
          amountDue: studentFees.amountDue,
          discount: studentFees.discount,
          dueDate: studentFees.dueDate,
          status: studentFees.status,
        })
        .from(studentFees)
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
        .where(
          and(
            eq(studentFees.schoolId, schoolId),
            eq(studentFees.studentId, studentId),
          ),
        )
        .orderBy(asc(studentFees.dueDate), asc(feeCategories.name)),
      db
        .select({
          id: feePayments.id,
          receiptNumber: feePayments.receiptNumber,
          transactionType: feePayments.transactionType,
          relatedPaymentId: feePayments.relatedPaymentId,
          amount: feePayments.amount,
          method: feePayments.method,
          paidAt: feePayments.paidAt,
          reference: feePayments.reference,
          notes: feePayments.notes,
          studentFeeId: feePayments.studentFeeId,
          categoryName: feeCategories.name,
          structureName: feeStructures.name,
        })
        .from(feePayments)
        .innerJoin(
          studentFees,
          and(
            eq(feePayments.studentFeeId, studentFees.id),
            eq(studentFees.schoolId, schoolId),
          ),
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
        .where(
          and(
            eq(feePayments.schoolId, schoolId),
            eq(studentFees.studentId, studentId),
          ),
        )
        .orderBy(desc(feePayments.paidAt)),
    ]);

  const summary: PortalAttendanceSummary = {
    total: attendanceRows.length,
    present: 0,
    absent: 0,
    late: 0,
    excused: 0,
  };

  for (const record of attendanceRows) {
    if (record.status === "present") {
      summary.present += 1;
    } else if (record.status === "absent") {
      summary.absent += 1;
    } else if (record.status === "late") {
      summary.late += 1;
    } else if (record.status === "excused") {
      summary.excused += 1;
    }
  }

  const paidByFee = new Map<string, number>();

  for (const payment of paymentRows) {
    const isReversal =
      payment.transactionType === "refund" ||
      payment.transactionType === "void";
    paidByFee.set(
      payment.studentFeeId,
      (paidByFee.get(payment.studentFeeId) ?? 0) +
        (isReversal ? -payment.amount : payment.amount),
    );
  }

  const fees: PortalFeeRecord[] = feeRows.map((fee) => {
    const netDue = Math.max(0, fee.amountDue - fee.discount);
    const paidAmount = paidByFee.get(fee.id) ?? 0;

    return {
      ...fee,
      netDue,
      paidAmount,
      balance: Math.max(0, netDue - paidAmount),
    };
  });

  return {
    profile,
    attendance: {
      records: attendanceRows,
      summary,
    },
    results: resultRows,
    marks: markRows,
    fees,
    payments: paymentRows.map((payment) => ({
      ...payment,
      transactionType: payment.transactionType ?? "payment",
      relatedPaymentId: payment.relatedPaymentId ?? null,
      paidAt: payment.paidAt.toISOString(),
    })),
  };
}

export async function getParentPortalProfile(
  schoolId: string,
  userId: string,
): Promise<ParentPortalProfile | null> {
  if (!isUuid(schoolId) || !isUuid(userId)) {
    return null;
  }

  const [parent] = await db
    .select({
      id: parents.id,
      userId: parents.userId,
      name: users.name,
      username: users.username,
      email: users.email,
      userIsActive: users.isActive,
      phone: parents.phone,
      occupation: parents.occupation,
      address: parents.address,
    })
    .from(parents)
    .innerJoin(
      users,
      and(eq(parents.userId, users.id), eq(users.schoolId, schoolId)),
    )
    .where(and(eq(parents.schoolId, schoolId), eq(parents.userId, userId)))
    .limit(1);

  return parent ?? null;
}

export async function getLinkedChildrenForParent(
  schoolId: string,
  parentUserId: string,
): Promise<ParentLinkedChild[]> {
  if (!isUuid(schoolId) || !isUuid(parentUserId)) {
    return [];
  }

  return db
    .select({
      id: students.id,
      name: users.name,
      admissionNumber: students.admissionNumber,
      status: students.status,
      relationship: studentParents.relationship,
      isPrimary: studentParents.isPrimary,
      className: classes.name,
      sectionName: sections.name,
    })
    .from(studentParents)
    .innerJoin(
      parents,
      and(
        eq(studentParents.parentId, parents.id),
        eq(parents.schoolId, schoolId),
      ),
    )
    .innerJoin(
      students,
      and(
        eq(studentParents.studentId, students.id),
        eq(students.schoolId, schoolId),
      ),
    )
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
      and(
        eq(studentParents.schoolId, schoolId),
        eq(parents.userId, parentUserId),
      ),
    )
    .orderBy(asc(users.name));
}

export async function getParentLinkedStudent(
  schoolId: string,
  parentUserId: string,
  studentId: string,
): Promise<ParentLinkedStudent | null> {
  if (
    !isUuid(schoolId) ||
    !isUuid(parentUserId) ||
    !isUuid(studentId)
  ) {
    return null;
  }

  const [link] = await db
    .select({
      studentId: studentParents.studentId,
      relationship: studentParents.relationship,
      isPrimary: studentParents.isPrimary,
    })
    .from(studentParents)
    .innerJoin(
      parents,
      and(
        eq(studentParents.parentId, parents.id),
        eq(parents.schoolId, schoolId),
      ),
    )
    .innerJoin(
      students,
      and(
        eq(studentParents.studentId, students.id),
        eq(students.schoolId, schoolId),
      ),
    )
    .where(
      and(
        eq(studentParents.schoolId, schoolId),
        eq(parents.userId, parentUserId),
        eq(studentParents.studentId, studentId),
      ),
    )
    .limit(1);

  return link ?? null;
}

export async function getParentChildPortalData(
  schoolId: string,
  parentUserId: string,
  studentId: string,
): Promise<{
  link: ParentLinkedStudent;
  record: PortalStudentRecord;
} | null> {
  const link = await getParentLinkedStudent(
    schoolId,
    parentUserId,
    studentId,
  );

  if (!link) {
    return null;
  }

  const record = await getPortalStudentData(schoolId, studentId);

  if (!record) {
    return null;
  }

  return { link, record };
}

export async function getStudentPortalData(
  schoolId: string,
  userId: string,
): Promise<PortalStudentRecord | null> {
  if (!isUuid(schoolId) || !isUuid(userId)) {
    return null;
  }

  const [student] = await db
    .select({ id: students.id })
    .from(students)
    .where(and(eq(students.schoolId, schoolId), eq(students.userId, userId)))
    .limit(1);

  if (!student) {
    return null;
  }

  return getPortalStudentData(schoolId, student.id);
}

async function getReceiptRecord(
  schoolId: string | null,
  paymentId: string,
): Promise<PortalReceiptRow | null> {
  const schoolMatch = (column: AnyColumn) =>
    schoolId ? eq(column, schoolId) : eq(column, feePayments.schoolId);

  const [row] = await db
    .select({
      id: feePayments.id,
      receiptNumber: feePayments.receiptNumber,
      receiptSnapshot: feePayments.receiptSnapshot,
      transactionType: feePayments.transactionType,
      relatedPaymentId: feePayments.relatedPaymentId,
      amount: feePayments.amount,
      method: feePayments.method,
      paidAt: feePayments.paidAt,
      reference: feePayments.reference,
      notes: feePayments.notes,
      schoolName: schools.name,
      schoolCode: schools.code,
      studentId: students.id,
      studentUserId: students.userId,
      studentName: users.name,
      admissionNumber: students.admissionNumber,
      className: classes.name,
      sectionName: sections.name,
      categoryName: feeCategories.name,
      structureName: feeStructures.name,
      academicSessionName: academicSessions.name,
      invoiceNumber: invoices.invoiceNumber,
    })
    .from(feePayments)
    .innerJoin(schools, eq(feePayments.schoolId, schools.id))
    .innerJoin(
      studentFees,
      and(
        eq(feePayments.studentFeeId, studentFees.id),
        schoolMatch(studentFees.schoolId),
      ),
    )
    .innerJoin(
      students,
      and(
        eq(studentFees.studentId, students.id),
        schoolMatch(students.schoolId),
      ),
    )
    .innerJoin(
      users,
      and(eq(students.userId, users.id), schoolMatch(users.schoolId)),
    )
    .innerJoin(
      feeStructures,
      and(
        eq(studentFees.feeStructureId, feeStructures.id),
        schoolMatch(feeStructures.schoolId),
      ),
    )
    .innerJoin(
      feeCategories,
      and(
        eq(feeStructures.categoryId, feeCategories.id),
        schoolMatch(feeCategories.schoolId),
      ),
    )
    .innerJoin(
      academicSessions,
      and(
        eq(feeStructures.academicSessionId, academicSessions.id),
        schoolMatch(academicSessions.schoolId),
      ),
    )
    .leftJoin(
      classes,
      and(
        eq(students.classId, classes.id),
        schoolMatch(classes.schoolId),
      ),
    )
    .leftJoin(
      sections,
      and(
        eq(students.sectionId, sections.id),
        schoolMatch(sections.schoolId),
      ),
    )
    .leftJoin(
      invoices,
      and(
        eq(feePayments.invoiceId, invoices.id),
        schoolMatch(invoices.schoolId),
      ),
    )
    .where(
      schoolId
        ? and(
            eq(feePayments.id, paymentId),
            eq(feePayments.schoolId, schoolId),
          )
        : eq(feePayments.id, paymentId),
    )
    .limit(1);

  if (!row) {
    return null;
  }

  return {
    ...row,
    paidAt: row.paidAt.toISOString(),
  };
}

function toPortalReceipt(row: PortalReceiptRow): PortalReceipt {
  const snapshot = parseFeeReceiptSnapshot(row.receiptSnapshot);

  return {
    id: row.id,
    receiptNumber: snapshot ? snapshot.receiptNumber : row.receiptNumber,
    transactionType: snapshot
      ? snapshot.transactionType
      : (row.transactionType ?? "payment"),
    relatedPaymentId: snapshot
      ? snapshot.relatedPaymentId
      : (row.relatedPaymentId ?? null),
    relatedReceiptNumber: snapshot ? snapshot.relatedReceiptNumber : null,
    amount: snapshot ? snapshot.amount : row.amount,
    method: snapshot ? snapshot.method : row.method,
    paidAt: snapshot ? snapshot.paidAt : row.paidAt,
    reference: snapshot ? snapshot.reference : row.reference,
    notes: snapshot ? snapshot.notes : row.notes,
    schoolName: snapshot ? snapshot.schoolName : row.schoolName,
    schoolCode: snapshot ? snapshot.schoolCode : row.schoolCode,
    studentId: row.studentId,
    studentName: snapshot ? snapshot.studentName : row.studentName,
    admissionNumber: snapshot
      ? snapshot.admissionNumber
      : row.admissionNumber,
    className: snapshot ? snapshot.className : row.className,
    sectionName: snapshot ? snapshot.sectionName : row.sectionName,
    categoryName: snapshot ? snapshot.categoryName : row.categoryName,
    structureName: snapshot ? snapshot.structureName : row.structureName,
    academicSessionName: snapshot
      ? snapshot.academicSessionName
      : row.academicSessionName,
    invoiceNumber: snapshot
      ? snapshot.invoiceNumber
      : row.invoiceNumber,
    feeAmountDue: snapshot ? snapshot.feeAmountDue : null,
    feeDiscount: snapshot ? snapshot.feeDiscount : null,
    netDue: snapshot ? snapshot.netDue : null,
    balanceAfter: snapshot ? snapshot.balanceAfter : null,
    feeStatusAfter: snapshot ? snapshot.feeStatusAfter : null,
    invoiceStatusAfter: snapshot ? snapshot.invoiceStatusAfter : null,
    recordedByName: snapshot?.recordedBy?.name ?? null,
    receiptSnapshot: snapshot,
  };
}

export async function getAuthorizedReceipt(
  schoolId: string,
  actor: { id: string; role: UserRole },
  paymentId: string,
): Promise<PortalReceipt | null> {
  if (!isUuid(schoolId) || !isUuid(paymentId)) {
    return null;
  }

  const row = await getReceiptRecord(schoolId, paymentId);

  if (!row) {
    return null;
  }

  if (actor.role === "student") {
    if (row.studentUserId !== actor.id) {
      return null;
    }
  } else if (actor.role === "parent") {
    const link = await getParentLinkedStudent(
      schoolId,
      actor.id,
      row.studentId,
    );

    if (!link) {
      return null;
    }
  } else if (
    actor.role !== "admin" &&
    actor.role !== "accounts" &&
    actor.role !== "super_admin"
  ) {
    return null;
  }

  return toPortalReceipt(row);
}

export async function getAuthorizedReceiptGlobal(
  actor: { id: string; role: UserRole },
  paymentId: string,
): Promise<PortalReceipt | null> {
  if (!isUuid(paymentId) || actor.role !== "super_admin") {
    return null;
  }

  const row = await getReceiptRecord(null, paymentId);

  if (!row) {
    return null;
  }

  return toPortalReceipt(row);
}

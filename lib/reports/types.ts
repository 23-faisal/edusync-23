import type { FeeLedgerRow, StudentFeeRow } from "@/lib/fees/types";

export type FinanceReportFilters = {
  fromDate?: string | null;
  toDate?: string | null;
  studentId?: string | null;
};

export type FinanceReportSummary = {
  totalNetDue: number;
  totalPaid: number;
  totalOutstanding: number;
  totalOverdue: number;
  overdueFeeCount: number;
  periodGrossPayments: number;
  periodReversals: number;
  periodNetCollected: number;
  periodTransactionCount: number;
  collectionRate: number;
};

export type FinanceCollectionCategoryRow = {
  categoryName: string;
  grossPayments: number;
  reversals: number;
  netCollected: number;
  transactionCount: number;
};

export type FinanceCollectionDateRow = {
  date: string;
  grossPayments: number;
  reversals: number;
  netCollected: number;
  transactionCount: number;
};

export type FinanceOutstandingDueRow = {
  studentFeeId: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  className: string | null;
  sectionName: string | null;
  categoryName: string;
  structureName: string;
  academicSessionName: string;
  invoiceNumber: string | null;
  dueDate: string | null;
  netDue: number;
  paidAmount: number;
  balance: number;
  status: string;
  isOverdue: boolean;
};

export type FinanceStudentSummaryRow = {
  studentId: string;
  studentName: string;
  admissionNumber: string;
  className: string | null;
  sectionName: string | null;
  feeCount: number;
  netDue: number;
  paidAmount: number;
  balance: number;
};

export type FinanceStudentStatement = {
  studentId: string;
  studentName: string;
  admissionNumber: string;
  className: string | null;
  sectionName: string | null;
  feeCount: number;
  netDue: number;
  paidAmount: number;
  balance: number;
  fees: StudentFeeRow[];
  transactions: FeeLedgerRow[];
};

export type FinanceReport = {
  fromDate: string | null;
  toDate: string | null;
  selectedStudentId: string | null;
  asOfDate: string;
  summary: FinanceReportSummary;
  collectionsByCategory: FinanceCollectionCategoryRow[];
  collectionsByDate: FinanceCollectionDateRow[];
  outstandingDues: FinanceOutstandingDueRow[];
  studentSummaries: FinanceStudentSummaryRow[];
  statement: FinanceStudentStatement | null;
};

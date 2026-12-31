import type { FeeFrequency } from "@/lib/fees/constants";

export type FeeCategoryRow = {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  structureCount: number;
};

export type FeeCategoryOption = {
  id: string;
  name: string;
  isActive: boolean;
};

export type FeeStructureRow = {
  id: string;
  categoryId: string;
  categoryName: string;
  academicSessionId: string;
  academicSessionName: string;
  classId: string | null;
  className: string | null;
  name: string;
  amount: number;
  frequency: FeeFrequency;
  dueDate: string | null;
  isActive: boolean;
};

export type FeeSessionOption = {
  id: string;
  name: string;
  isActive: boolean;
};

export type FeeClassOption = {
  id: string;
  name: string;
  academicSessionId: string;
  academicSessionName: string;
};

export type FeeSetupWorkspace = {
  categories: FeeCategoryRow[];
  structures: FeeStructureRow[];
  sessions: FeeSessionOption[];
  classes: FeeClassOption[];
};

export type StudentFeeStudentOption = {
  id: string;
  name: string;
  admissionNumber: string;
  classId: string | null;
  className: string | null;
  sectionName: string | null;
};

export type StudentFeeStructureOption = {
  id: string;
  name: string;
  categoryName: string;
  academicSessionId: string;
  academicSessionName: string;
  classId: string | null;
  className: string | null;
  amount: number;
  frequency: FeeFrequency;
  dueDate: string | null;
};

export type StudentFeeRow = {
  id: string;
  studentId: string;
  studentName: string;
  admissionNumber: string;
  classId: string | null;
  className: string | null;
  sectionName: string | null;
  feeStructureId: string;
  structureName: string;
  categoryName: string;
  frequency: FeeFrequency;
  academicSessionName: string;
  amountDue: number;
  discount: number;
  netDue: number;
  paidAmount: number;
  balance: number;
  dueDate: string | null;
  status: string;
  invoiceNumber: string | null;
};

export type StudentFeeWorkspace = {
  fees: StudentFeeRow[];
  students: StudentFeeStudentOption[];
  structures: StudentFeeStructureOption[];
  sessions: FeeSessionOption[];
  classes: FeeClassOption[];
};

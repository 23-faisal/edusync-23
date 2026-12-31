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

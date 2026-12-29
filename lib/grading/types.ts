export type GradingScaleRow = {
  id: string;
  name: string;
  isActive: boolean;
  bandCount: number;
};

export type GradeBandRow = {
  id: string;
  gradingScaleId: string;
  gradingScaleName: string;
  grade: string;
  minPercentage: number;
  maxPercentage: number;
  gradePoint: number | null;
};

export type GradingScaleOption = {
  id: string;
  name: string;
  isActive: boolean;
};

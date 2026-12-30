export type ResultsExamOption = {
  id: string;
  name: string;
  status: string;
  academicSessionName: string;
  startDate: string | null;
  endDate: string | null;
};

export type ResultsSectionOption = {
  id: string;
  classId: string;
  className: string;
  name: string;
};

export type ResultRecord = {
  id: string;
  totalMarks: number;
  obtainedMarks: number;
  percentage: number;
  grade: string | null;
  gradePoint: number | null;
  status: string;
  publicationStatus: string;
  publishedAt: string | null;
  publishedById: string | null;
  updatedAt: string;
};

export type ResultsStudentRow = {
  id: string;
  userId: string;
  name: string;
  admissionNumber: string;
  result: ResultRecord | null;
};

export type ResultScheduleSummary = {
  id: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  examDate: string;
  maxMarks: number;
  passingMarks: number;
};

export type ResultsWorkspaceSelection = {
  examId?: string;
  sectionId?: string;
};

export type ResultsWorkspace = {
  exams: ResultsExamOption[];
  sections: ResultsSectionOption[];
  selectedExam: ResultsExamOption | null;
  selectedSection: ResultsSectionOption | null;
  schedules: ResultScheduleSummary[];
  students: ResultsStudentRow[];
  gradingScaleName: string | null;
  hasUnavailableSelection: boolean;
  canPublishSelected: boolean;
  hasPublishedResults: boolean;
};

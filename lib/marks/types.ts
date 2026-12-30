export type MarksScheduleOption = {
  id: string;
  examId: string;
  examName: string;
  examStatus: string;
  examDate: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  maxMarks: number;
  passingMarks: number;
};

export type MarksSectionOption = {
  id: string;
  classId: string;
  name: string;
  className: string;
};

export type MarksRosterMark = {
  id: string;
  marksObtained: number;
  isAbsent: boolean;
  remarks: string | null;
  enteredById: string | null;
  updatedAt: string;
};

export type MarksRosterStudent = {
  id: string;
  userId: string;
  name: string;
  admissionNumber: string;
  mark: MarksRosterMark | null;
};

export type MarksWorkspaceSelection = {
  scheduleId?: string;
  sectionId?: string;
};

export type MarksWorkspace = {
  schedules: MarksScheduleOption[];
  selectedSchedule: MarksScheduleOption | null;
  sections: MarksSectionOption[];
  selectedSection: MarksSectionOption | null;
  roster: MarksRosterStudent[];
  hasUnavailableSelection: boolean;
  resultsPublished: boolean;
};

export type ExamListRow = {
  id: string;
  academicSessionId: string;
  academicSessionName: string;
  name: string;
  description: string | null;
  startDate: string | null;
  endDate: string | null;
  status: string;
  scheduleCount: number;
};

export type ExamScheduleRow = {
  id: string;
  examId: string;
  examName: string;
  examStatus: string;
  classId: string;
  className: string;
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  examDate: string;
  startTime: string | null;
  durationMinutes: number | null;
  room: string | null;
  maxMarks: number;
  passingMarks: number;
};

export type ExamSessionOption = {
  id: string;
  name: string;
  isActive: boolean;
};

export type ExamClassOption = {
  id: string;
  name: string;
  academicSessionId: string;
  academicSessionName: string;
};

export type ExamSubjectOption = {
  id: string;
  name: string;
  code: string;
};

export type SchoolSwitcherOption = {
  id: string;
  code: string;
  name: string;
};

export type SchoolSwitcherData = {
  schools: SchoolSwitcherOption[];
  activeSchoolId: string | null;
};

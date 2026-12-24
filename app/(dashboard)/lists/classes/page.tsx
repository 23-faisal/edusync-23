import type { Metadata } from "next";

import { ClassesDataTable } from "@/components/shared/ClassesDataTable";
import { PageHeader } from "@/components/shared/PageHeader";
import { classesData } from "@/lib/data";

export const metadata: Metadata = {
  title: "Classes | EduSync 23",
  description: "Browse school classes, grades, capacities, and supervisors.",
};

export default function ClassesListPage() {
  return (
    <div className="space-y-6 p-4">
      <PageHeader
        title="Classes"
        description="Browse classes, grades, capacities, and supervisors."
      />
      <ClassesDataTable classes={classesData} />
    </div>
  );
}

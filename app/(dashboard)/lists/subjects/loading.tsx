import { TableLoadingState } from "@/components/shared/LoadingStates";

export default function SubjectsListLoading() {
  return (
    <div className="p-4">
      <TableLoadingState rows={5} columns={5} />
    </div>
  );
}

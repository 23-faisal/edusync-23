import { TableLoadingState } from "@/components/shared/LoadingStates";

export default function ClassesListLoading() {
  return (
    <div className="p-4">
      <TableLoadingState rows={5} columns={5} />
    </div>
  );
}

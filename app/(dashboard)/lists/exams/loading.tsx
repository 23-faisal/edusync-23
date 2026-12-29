import { TableLoadingState } from "@/components/shared/LoadingStates";

export default function ExamsListLoading() {
  return (
    <div className="p-4">
      <TableLoadingState rows={5} columns={6} />
    </div>
  );
}

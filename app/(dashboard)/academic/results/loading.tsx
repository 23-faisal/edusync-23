import { TableLoadingState } from "@/components/shared/LoadingStates";

export default function ResultsLoading() {
  return (
    <div className="p-4">
      <TableLoadingState rows={6} columns={5} />
    </div>
  );
}

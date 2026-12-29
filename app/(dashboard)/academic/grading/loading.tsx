import { TableLoadingState } from "@/components/shared/LoadingStates";

export default function GradingScalesLoading() {
  return (
    <div className="p-4">
      <TableLoadingState rows={5} columns={4} />
    </div>
  );
}

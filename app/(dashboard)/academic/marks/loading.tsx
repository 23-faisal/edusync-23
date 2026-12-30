import { TableLoadingState } from "@/components/shared/LoadingStates";

export default function MarksLoading() {
  return (
    <div className="p-4">
      <TableLoadingState rows={6} columns={4} />
    </div>
  );
}

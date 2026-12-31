import { PageLoadingState } from "@/components/shared/LoadingStates";

export default function FinanceReportsLoading() {
  return (
    <div className="p-4">
      <PageLoadingState cards={6} />
    </div>
  );
}

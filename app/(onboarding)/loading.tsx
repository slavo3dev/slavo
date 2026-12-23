import { LoadingStatus, Skeleton } from "@/components/ui";

export default function OnboardingLoading() {
  return (
    <div className="space-y-4 py-12">
      <LoadingStatus label="Loading" />
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="h-32 w-full" />
    </div>
  );
}

import { LoadingStatus, Skeleton } from "@/components/ui";

export default function WorkspaceLoading() {
  return (
    <div className="mx-auto max-w-5xl space-y-4 px-6 py-12 lg:px-8">
      <LoadingStatus label="Loading your workspace" />
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-40 w-full" />
    </div>
  );
}

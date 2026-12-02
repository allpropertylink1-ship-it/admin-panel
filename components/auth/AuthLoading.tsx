import { Skeleton } from "@/components/ui/skeleton"
import { AuthShell } from "./AuthShell"

export function AuthLoading() {
  return (
    <AuthShell>
      <Skeleton className="mb-2 h-6 w-40" />
      <Skeleton className="mb-6 h-4 w-56" />
      <div className="space-y-5">
        <div>
          <Skeleton className="mb-1.5 h-4 w-28" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
        <div>
          <Skeleton className="mb-1.5 h-4 w-20" />
          <Skeleton className="h-11 w-full rounded-lg" />
        </div>
        <Skeleton className="h-11 w-full rounded-lg" />
      </div>
    </AuthShell>
  )
}

import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="min-h-[100dvh] bg-[#faf9f6]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-6">
          <div>
            <Skeleton className="mb-1 h-8 w-40" />
            <Skeleton className="h-4 w-48" />
          </div>
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-9 w-24 rounded-lg" />
            ))}
          </div>
          <div className="overflow-x-auto rounded-xl border border-border">
            <div className="w-full text-left text-sm">
              <div className="bg-card text-muted">
                <div className="flex px-4 py-3">
                  {Array.from({ length: 7 }).map((_, i) => (
                    <div key={i} className="w-16">
                      <Skeleton className="h-3" />
                    </div>
                  ))}
                </div>
              </div>
              <div className="divide-y divide-border">
                {Array.from({ length: 6 }).map((_, r) => (
                  <div key={r} className="flex px-4 py-3">
                    {Array.from({ length: 7 }).map((_, c) => (
                      <div key={c} className="px-4 py-3">
                        <Skeleton className={`h-4 ${c === 0 ? "w-4" : c === 1 ? "w-32" : c === 2 ? "w-40" : "w-20"}`} />
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

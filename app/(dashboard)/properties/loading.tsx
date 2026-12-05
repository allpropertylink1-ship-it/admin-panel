import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="min-h-[100dvh] bg-[#faf9f6]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <Skeleton className="mb-1 h-8 w-40" />
              <Skeleton className="h-4 w-32" />
            </div>
            <Skeleton className="h-10 w-28 rounded-xl" />
          </div>
          <div className="rounded-xl border border-border bg-card shadow-sm">
            <div className="flex flex-wrap items-center gap-3 border-b border-border p-4">
              <div className="flex flex-wrap items-center gap-1.5">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Skeleton key={i} className="h-7 w-16 rounded-lg" />
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-7 w-20 rounded-lg" />
                ))}
              </div>
              <div className="ml-auto">
                <Skeleton className="h-10 w-64 rounded-xl" />
              </div>
            </div>
            <div className="overflow-x-auto">
              <div className="w-full">
                <div className="border-b border-border bg-gray-50/80">
                  <div className="flex px-4 py-3.5">
                    {Array.from({ length: 9 }).map((_, i) => (
                      <div key={i} className="w-16">
                        <Skeleton className="h-3" />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="divide-y divide-border">
                  {Array.from({ length: 6 }).map((_, r) => (
                    <div key={r} className="flex px-4 py-3 border-b border-border">
                      <div className="w-10"><Skeleton className="h-4 w-4 rounded" /></div>
                      {Array.from({ length: 8 }).map((_, c) => (
                        <div key={c} className="px-4 py-3">
                          {c === 6 ? (
                            <Skeleton className="mx-auto h-4 w-4 rounded" />
                          ) : c === 7 ? (
                            <Skeleton className="ml-auto h-8 w-24 rounded-lg" />
                          ) : (
                            <Skeleton className="h-4 w-full max-w-[120px] rounded" />
                          )}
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
    </div>
  )
}

import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="min-h-[100dvh] bg-[#faf9f6]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <Skeleton className="mb-1 h-8 w-64" />
              <Skeleton className="h-4 w-40" />
            </div>
            <Skeleton className="h-10 w-28 rounded-xl" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {Array.from({ length: 7 }).map((_, i) => (
              <Skeleton key={i} className="h-7 w-28 rounded-lg" />
            ))}
          </div>
          <div className="rounded-xl border border-border bg-card shadow-sm">
            <div className="flex items-center gap-3 border-b border-border p-4">
              <div className="ml-auto">
                <Skeleton className="h-10 w-64 rounded-xl" />
              </div>
            </div>
            <div className="overflow-x-auto">
              <div className="w-full">
                <div className="border-b border-border bg-gray-50/80">
                  <div className="flex px-4 py-3.5">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div key={i} className="w-16">
                        <Skeleton className="h-3" />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="">
                  {Array.from({ length: 6 }).map((_, r) => (
                    <div key={r} className="flex px-4 py-3 animate-pulse border-b border-border">
                      <div className="w-10"><Skeleton className="h-4 w-4 rounded" /></div>
                      {Array.from({ length: 6 }).map((_, c) => (
                        <div key={c} className="px-4 py-3">
                          <Skeleton className={`h-4 rounded ${c === 0 ? "w-48" : c === 1 ? "w-24" : c === 5 ? "w-20 ml-auto" : "w-20"}`} />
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

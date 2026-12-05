import { Skeleton } from "@/components/ui/skeleton"

export default function Loading() {
  return (
    <div className="min-h-[100dvh] bg-[#faf9f6]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <Skeleton className="mb-1 h-8 w-48" />
              <Skeleton className="h-4 w-48" />
            </div>
          </div>
          <Skeleton className="h-10 w-80 rounded-xl" />
          <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
            <div className="overflow-x-auto">
              <div className="w-full text-sm">
                <div className="border-b border-border bg-gray-50/80">
                  <div className="flex px-4 py-3.5">
                    {Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="w-16">
                        <Skeleton className="h-3" />
                      </div>
                    ))}
                  </div>
                </div>
                <div className="divide-y divide-border">
                  {Array.from({ length: 8 }).map((_, r) => (
                    <div key={r} className="flex px-4 py-4 animate-pulse">
                      {Array.from({ length: 4 }).map((_, j) => (
                        <div key={j} className="px-4 py-4">
                          <Skeleton className={`h-4 rounded ${j === 0 ? "w-32" : j === 1 ? "w-40" : j === 2 ? "w-28" : "w-24"}`} />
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

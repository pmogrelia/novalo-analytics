export default function AppLoading() {
  return (
    <div className="min-h-screen bg-background">
      <div className="px-5 py-6 max-w-lg mx-auto animate-pulse">
        {/* Header skeleton */}
        <div className="mb-8">
          <div className="h-4 w-32 bg-muted rounded" />
          <div className="h-7 w-48 bg-muted rounded mt-2" />
        </div>

        {/* Momentum cards skeleton */}
        <div className="mb-8">
          <div className="h-3 w-20 bg-muted rounded mb-3" />
          <div className="grid grid-cols-3 gap-2.5">
            {[1, 2, 3].map(i => (
              <div key={i} className="rounded-2xl bg-muted h-[68px]" />
            ))}
          </div>
        </div>

        {/* Tasks skeleton */}
        <div className="mb-8">
          <div className="h-3 w-16 bg-muted rounded mb-3" />
          <div className="rounded-2xl bg-muted h-40" />
        </div>

        {/* Insights skeleton */}
        <div>
          <div className="h-3 w-16 bg-muted rounded mb-3" />
          <div className="space-y-2.5">
            {[1, 2, 3].map(i => (
              <div key={i} className="rounded-2xl bg-muted h-24" />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

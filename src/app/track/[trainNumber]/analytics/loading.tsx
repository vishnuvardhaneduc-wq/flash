export default function AnalyticsLoading() {
  return (
    <div className="flex-1 flex flex-col bg-[#fffef0] animate-pulse">
      <div className="h-9 bg-[#004449]/10 border-b border-[#004449]/10" />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
        <div className="h-32 rounded-3xl bg-white border border-[#004449]/10" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-white border border-[#004449]/10" />
          ))}
        </div>
        <div className="h-96 rounded-3xl bg-white border border-[#004449]/10" />
      </div>
    </div>
  )
}

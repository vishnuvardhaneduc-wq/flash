export default function TrainTrackingLoading() {
  return (
    <div className="flex-1 flex flex-col bg-[#fffef0] animate-pulse">
      <div className="h-9 bg-[#004449]/10 border-b border-[#004449]/10" />
      <div className="h-11 bg-[#d7ffc2]/50 border-b border-[#004449]/10" />
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          <div className="w-full h-[460px] sm:h-[540px] lg:h-[620px] rounded-[24px] bg-[#FAF8E8] border border-[#004449]/10" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-24 rounded-[24px] bg-white border border-[#004449]/10" />
            ))}
          </div>
        </div>
        <div className="lg:col-span-4 space-y-4">
          <div className="h-56 rounded-[24px] bg-white border border-[#004449]/10" />
          <div className="h-80 rounded-[24px] bg-white border border-[#004449]/10" />
        </div>
      </div>
    </div>
  )
}

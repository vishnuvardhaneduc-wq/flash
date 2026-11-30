export default function TrackSearchLoading() {
  return (
    <div className="flex-1 flex flex-col bg-[#fffef0] animate-pulse">
      <div className="h-9 bg-[#004449]/10 border-b border-[#004449]/10" />
      <section className="py-12 md:py-20 px-4 sm:px-6 lg:px-8 border-b border-[#004449]/10">
        <div className="max-w-4xl mx-auto text-center space-y-6">
          <div className="h-7 w-64 mx-auto rounded-full bg-[#d7ffc2]/60" />
          <div className="h-12 w-3/4 mx-auto rounded-2xl bg-[#004449]/10" />
          <div className="h-14 max-w-2xl mx-auto rounded-full bg-white border border-[#004449]/10" />
        </div>
      </section>
      <section className="py-10 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto w-full grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-44 rounded-2xl bg-white border border-[#004449]/10 p-6 space-y-4">
            <div className="h-5 w-24 rounded bg-[#004449]/10" />
            <div className="h-6 w-2/3 rounded bg-[#004449]/10" />
            <div className="h-4 w-full rounded bg-[#004449]/5" />
          </div>
        ))}
      </section>
    </div>
  )
}

/** Five-second entry countdown. It is gold and counted in whole seconds, so it does not look like the trade clock. */
export function EntryWindow({ seconds, label }: { seconds: number; label: string }) {
  const left = Math.max(0, Math.min(5, seconds));
  return (
    <div className="border border-[#E7C56A]/50 bg-[#141006] px-4 py-4 text-center shadow-[0_0_28px_rgba(231,197,106,0.14)]">
      <p className="font-sharp text-[13px] leading-snug tracking-[0.04em] text-[#F3D98A]">{label}</p>
      <p className="font-sharp mt-2 text-[3.2rem] leading-none tracking-[0.04em] text-[#FFF6D8]">{left}</p>
      <div className="mx-auto mt-3 flex max-w-[210px] gap-1.5">
        {Array.from({ length: 5 }, (_, index) => (
          <span key={index} className={`h-[4px] flex-1 ${index < left ? 'bg-[#E7C56A]' : 'bg-white/10'}`} />
        ))}
      </div>
    </div>
  );
}

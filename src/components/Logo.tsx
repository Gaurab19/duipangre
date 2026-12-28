export function Logo({ size = 30 }: { size?: number }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden>
        <rect width="32" height="32" rx="9" fill="#f5b83d" />
        <circle cx="9.5" cy="19.5" r="5" fill="none" stroke="#1b1204" strokeWidth="2.2" />
        <circle cx="22.5" cy="19.5" r="5" fill="none" stroke="#1b1204" strokeWidth="2.2" />
        <path d="M9.5 19.5 L14 12 h5 l3.5 7.5" fill="none" stroke="#1b1204" strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round" />
      </svg>
      <span className="text-[15px] font-semibold leading-none tracking-tight">pangre</span>
    </span>
  );
}

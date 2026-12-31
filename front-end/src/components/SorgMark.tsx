export function SorgMark({ size = 24 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2.5" translate="no">
      <svg
        width={size}
        height={size}
        viewBox="0 0 28 28"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect
          x="1"
          y="1"
          width="26"
          height="26"
          rx="6"
          fill="var(--accent-soft)"
          stroke="var(--accent-primary)"
          strokeOpacity="0.55"
        />
        <path
          d="M8.5 19.5L14 8.5L19.5 19.5"
          stroke="var(--accent-primary)"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M11 16H17"
          stroke="var(--text-primary)"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
      <span className="font-serif-editorial text-[21px] font-semibold tracking-[-0.02em] text-[var(--text-primary)]">
        Sorg
      </span>
    </span>
  );
}

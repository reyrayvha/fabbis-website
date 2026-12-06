/** Bola basket gaya komik: oranye, garis arang tebal, kilap putih. Hanya gambar (aria-hidden). */
export function Basketball({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={className}>
      <circle cx="50" cy="50" r="45" fill="#f08a24" stroke="var(--color-arang)" strokeWidth="6" />
      <g fill="none" stroke="var(--color-arang)" strokeWidth="4.5" strokeLinecap="round">
        <path d="M50 5 V95" />
        <path d="M5 50 H95" />
        <path d="M20 18 C36 34 36 66 20 82" />
        <path d="M80 18 C64 34 64 66 80 82" />
      </g>
      <path d="M27 24 C32 18 39 15 45 14" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity="0.85" />
    </svg>
  );
}

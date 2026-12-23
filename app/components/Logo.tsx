import Link from "next/link";

// Two links of a chain: one person lends, one person borrows.
export default function Logo() {
  return (
    <Link href="/" className="flex min-h-11 items-center gap-2 text-2xl font-bold tracking-tight">
      <svg width="38" height="24" viewBox="0 0 38 24" fill="none" aria-hidden="true">
        <path
          d="M14 4H9a8 8 0 0 0 0 16h9a8 8 0 0 0 7-12"
          className="stroke-brand"
          strokeWidth="4"
          strokeLinecap="round"
        />
        <path
          d="M24 20h5a8 8 0 0 0 0-16h-9a8 8 0 0 0-7 12"
          className="stroke-ink"
          strokeWidth="4"
          strokeLinecap="round"
        />
      </svg>
      LendLoop
    </Link>
  );
}
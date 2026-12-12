import Link from "next/link";

export function EchoBrand() {
  return (
    <Link href="/" className="inline-flex items-center gap-3" aria-label="ECHO home">
      <span
        aria-hidden
        className="border-accent/40 grid size-9 place-items-center rounded-full border"
      >
        <span className="bg-accent size-2.5 rounded-full" />
      </span>
      <span className="font-serif text-xl tracking-[0.3em] text-white">ECHO</span>
    </Link>
  );
}

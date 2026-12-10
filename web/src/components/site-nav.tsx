import Link from "next/link";

const items = [
  { label: "Discover", href: "/" },
  { label: "Stories", href: null },
  { label: "Memories", href: "/memories" },
  { label: "Create", href: null },
  { label: "Profile", href: null },
] as const;

/** The header from the design. An item with no page yet shows as disabled. */
export function SiteNav({ current }: { current: string }) {
  return (
    <header className="flex items-center justify-between py-6">
      <Link href="/" className="flex items-center gap-3" aria-label="ECHO home">
        <span
          aria-hidden
          className="border-accent/40 grid size-9 place-items-center rounded-full border"
        >
          <span className="bg-accent size-2.5 rounded-full" />
        </span>
        <span className="font-serif text-xl tracking-[0.3em] text-white">ECHO</span>
      </Link>

      <nav
        aria-label="Main"
        className="border-line bg-surface/60 hidden gap-1 rounded-full border p-1 text-sm sm:flex"
      >
        {items.map((item) => {
          const active = item.label === current;
          const base = "rounded-full px-4 py-1.5 ";
          if (!item.href) {
            return (
              <span
                key={item.label}
                aria-disabled="true"
                title="Coming soon"
                className={base + "cursor-default text-white/30"}
              >
                {item.label}
              </span>
            );
          }
          return (
            <Link
              key={item.label}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={
                base + (active ? "bg-white/10 text-white" : "text-white/65 hover:text-white")
              }
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="w-9" aria-hidden />
    </header>
  );
}

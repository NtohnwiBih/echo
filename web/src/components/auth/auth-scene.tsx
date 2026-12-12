import type { ReactNode } from "react";
import { EchoBrand } from "@/components/echo-brand";

const STEP_NAMES = { 1: "YOUR CONNECTION", 2: "YOUR ALIAS", 3: "YOUR BIRTHDAY" } as const;

/** The three bars and "01 / 03" label from the sign-up design. */
export function StepTrack({ step }: { step: 1 | 2 | 3 }) {
  return (
    <div className="mb-6 flex items-center gap-2">
      {[1, 2, 3].map((n) => (
        <span
          key={n}
          className={"h-0.5 w-7 rounded-full " + (step >= n ? "bg-accent" : "bg-white/15")}
        />
      ))}
      <small className="ml-2 text-[11px] tracking-[0.2em] text-white/50">
        0{step} / 03 · {STEP_NAMES[step]}
      </small>
    </div>
  );
}

export function AuthScene({
  eyebrow,
  title,
  copy,
  caption,
  children,
}: {
  eyebrow: string;
  title: ReactNode;
  copy: string[];
  caption: string;
  children: ReactNode;
}) {
  return (
    <div className="relative min-h-screen overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(70%_60%_at_20%_0%,rgba(72,223,217,0.14),transparent),radial-gradient(60%_50%_at_90%_100%,rgba(72,223,217,0.06),transparent)]"
      />
      <div className="relative mx-auto flex min-h-screen max-w-6xl flex-col px-6">
        <header className="flex items-center justify-between py-6">
          <EchoBrand />
          <span className="flex items-center gap-2 text-[11px] text-white/45">
            <span aria-hidden className="bg-accent size-1.5 rounded-full" />
            Your next chapter awaits
          </span>
        </header>

        <main className="grid flex-1 items-center gap-12 pb-16 md:grid-cols-[minmax(0,1fr)_420px]">
          <section>
            <p className="text-xs tracking-[0.3em] text-white/45 uppercase">{eyebrow}</p>
            <h1 className="mt-5 font-serif text-5xl leading-[1.05] text-white md:text-7xl">
              {title}
            </h1>
            <p className="mt-6 max-w-md text-lg leading-relaxed text-white/65">
              {copy.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
            </p>
            <div className="mt-10 flex items-center gap-3 text-sm text-white/55">
              <span aria-hidden className="bg-accent/60 h-px w-10" />
              {caption}
            </div>
          </section>

          <section className="border-line bg-surface/80 rounded-2xl border p-7 backdrop-blur">
            {children}
          </section>
        </main>

        <footer className="py-6 text-center text-[11px] text-white/40">
          <span
            aria-hidden
            className="bg-accent mr-2 inline-block size-1.5 rounded-full align-middle"
          />
          Stories stay with you. So do the memories.
        </footer>
      </div>
    </div>
  );
}

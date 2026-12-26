"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
import {
  CHAPTERS,
  FADE_OUT,
  LINE_GAP,
  LINE_START,
  PEOPLE,
  isChoice,
  nextStep,
  type Chapter,
} from "@/lib/opening/chapters";

const QUERY = "(prefers-reduced-motion: reduce)";

function subscribe(notify: () => void) {
  const media = window.matchMedia(QUERY);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
}

/** True when the person asked their system for less motion. Server rendering assumes motion is fine. */
function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}

const control =
  "rounded-lg border border-white/25 bg-black/30 px-3 py-1.5 text-sm text-white/80 backdrop-blur transition hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function Opening() {
  const reduced = useReducedMotion();
  const [step, setStep] = useState(0);
  const choice = isChoice(step);
  const chapter: Chapter | undefined = CHAPTERS[step];

  // Advance on a timer. With reduced motion the person presses Continue instead.
  useEffect(() => {
    if (reduced || !chapter) return;
    const timer = window.setTimeout(
      () => setStep((current) => nextStep(current)),
      chapter.seconds * 1000,
    );
    return () => window.clearTimeout(timer);
  }, [reduced, chapter]);

  // Space, Enter and the right arrow go on; Escape skips to the end. A focused button or link keeps its own keys.
  useEffect(() => {
    if (choice) return;
    function onKey(event: KeyboardEvent) {
      if (event.target instanceof Element && event.target.closest("a, button")) return;
      if (event.key === "Escape") {
        setStep(CHAPTERS.length);
      } else if (event.key === " " || event.key === "Enter" || event.key === "ArrowRight") {
        event.preventDefault();
        setStep((current) => nextStep(current));
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [choice]);

  return (
    <main className="bg-ink relative min-h-dvh overflow-hidden text-white" aria-label="The opening">
      {/* The picture: a slow push-in, with rain and fog on top. All of it is decoration. */}
      <div aria-hidden className="absolute inset-0">
        <Image
          src="/images/world-aetheria.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className={"object-cover " + (reduced ? "" : "opening-push")}
        />
        <div className="absolute inset-0 bg-[linear-gradient(to_bottom,rgba(7,11,16,0.6),rgba(7,11,16,0.25)_40%,rgba(7,11,16,0.9))]" />
        {!reduced && (
          <>
            <div className="opening-rain" />
            <div className="opening-fog" />
          </>
        )}
      </div>

      {/* Screen readers get each chapter as text. */}
      <p role="status" className="sr-only">
        {chapter ? chapter.lines.join(" ") : "Choose who to meet first."}
      </p>

      {chapter && (
        <>
          <section key={chapter.id} className="absolute inset-x-0 bottom-[16%] px-6 text-center">
            {chapter.lines.map((line, index) => (
              <p
                key={line}
                className={
                  "font-serif " +
                  (index === 0
                    ? "text-4xl md:text-6xl"
                    : "mt-4 text-xl text-white/75 md:text-2xl") +
                  (reduced ? "" : " opening-line")
                }
                style={
                  {
                    "--in": `${LINE_START + index * LINE_GAP}s`,
                    "--out": `${chapter.seconds - FADE_OUT}s`,
                  } as CSSProperties
                }
              >
                {line}
              </p>
            ))}
          </section>

          <div className="absolute inset-x-0 top-0 flex justify-end p-5">
            <button type="button" className={control} onClick={() => setStep(CHAPTERS.length)}>
              Skip
            </button>
          </div>

          <div className="absolute inset-x-0 bottom-6 flex flex-col items-center gap-3">
            <div aria-hidden className="flex gap-2">
              {CHAPTERS.map((item, index) => (
                <span
                  key={item.id}
                  className={
                    "h-1 w-8 rounded-full " + (index <= step ? "bg-accent" : "bg-white/20")
                  }
                />
              ))}
            </div>
            {reduced ? (
              <button
                type="button"
                className={control}
                onClick={() => setStep((current) => nextStep(current))}
              >
                Continue
              </button>
            ) : (
              <p className="hidden text-xs text-white/40 sm:block">
                Space to continue · Esc to skip
              </p>
            )}
          </div>
        </>
      )}

      {/* The choice. It is always in the page, so the portraits are loaded by the time it appears. */}
      <div
        aria-hidden={!choice}
        className={
          "absolute inset-0 overflow-y-auto transition-opacity duration-700 " +
          (choice ? "opacity-100" : "pointer-events-none invisible opacity-0")
        }
      >
        <div className="mx-auto flex min-h-full max-w-4xl flex-col justify-center px-6 py-16 text-center">
          <p className="text-xs tracking-[0.3em] text-white/55 uppercase">Aetheria</p>
          <h1 className="mt-3 font-serif text-5xl leading-none md:text-6xl">
            Who do you meet first?
          </h1>
          <ul className="mt-10 grid gap-4 sm:grid-cols-3">
            {PEOPLE.map((person) => (
              <li key={person.slug}>
                <Link
                  href={`/stories/${person.slug}`}
                  className="border-line bg-surface/80 hover:border-accent focus-visible:outline-accent block overflow-hidden rounded-2xl border text-left backdrop-blur transition focus-visible:outline-2 focus-visible:outline-offset-2"
                >
                  <Image
                    src={person.image}
                    alt={`Portrait of ${person.name}`}
                    width={384}
                    height={512}
                    loading="eager"
                    className="aspect-[3/4] w-full object-cover"
                  />
                  <span className="block p-4">
                    <span className="block font-serif text-2xl">{person.name}</span>
                    <span className="mt-1 block text-sm text-white/60">{person.line}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/" className="mt-8 inline-block text-white/60 hover:text-white">
            Look around first
          </Link>
        </div>
      </div>
    </main>
  );
}

"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { completeProfileAction } from "@/lib/profile-actions";
import type { ProfileFormState } from "@/lib/profile-types";
import { ALIAS_MAX, MIN_AGE, validateAlias } from "@/lib/profile-rules";
import { StepTrack } from "./auth-scene";

const field =
  "w-full rounded-xl border border-line bg-ink px-4 py-3 text-white outline-none placeholder:text-white/35 focus:border-accent";
const primary =
  "flex w-full items-center justify-center gap-2 rounded-xl border border-accent bg-accent px-4 py-3 font-medium text-accent-ink transition hover:opacity-90 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

function Steps({
  state,
  action,
  pending,
  defaultAlias,
}: {
  state: ProfileFormState;
  action: (formData: FormData) => void;
  pending: boolean;
  defaultAlias: string;
}) {
  const [step, setStep] = useState<2 | 3>(state?.step ?? 2);
  const [alias, setAlias] = useState(state?.alias || defaultAlias);
  const [birthDate, setBirthDate] = useState(state?.birthDate ?? "");
  const [error, setError] = useState<string | null>(state?.error ?? null);

  if (state?.ended) {
    return (
      <div>
        <h2 className="font-serif text-3xl text-white">Not yet.</h2>
        <p className="mt-3 leading-relaxed text-white/65">
          Echo is for adults, {MIN_AGE} and over. We removed the sign-in we just created. If you
          entered the wrong date, you can start again.
        </p>
        <Link href="/sign-up" className="text-accent mt-6 inline-block hover:underline">
          Start again
        </Link>
      </div>
    );
  }

  function next() {
    const problem = validateAlias(alias);
    setError(problem);
    if (!problem) setStep(3);
  }

  return (
    <form action={action} noValidate>
      <StepTrack step={step} />
      {step === 3 && (
        <button
          type="button"
          onClick={() => {
            setStep(2);
            setError(null);
          }}
          className="mb-4 text-sm text-white/55 hover:text-white"
        >
          ← Back
        </button>
      )}
      <h2 className="font-serif text-3xl text-white">
        {step === 2 ? "Who will you become?" : "When did your story begin?"}
      </h2>
      <p className="mt-2 mb-6 text-white/60">
        {step === 2
          ? "Connected. Choose your Echo alias."
          : `Add your date of birth. Echo is for adults, ${MIN_AGE} and over.`}
      </p>

      <div hidden={step !== 2}>
        <label htmlFor="alias" className="mb-1.5 block text-sm text-white/65">
          Choose your alias
        </label>
        <div className="relative">
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-4 grid place-items-center text-white/45"
          >
            @
          </span>
          <input
            id="alias"
            name="alias"
            autoComplete="nickname"
            maxLength={ALIAS_MAX}
            value={alias}
            placeholder="A name for your other life"
            onChange={(event) => {
              setAlias(event.target.value);
              setError(null);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                next();
              }
            }}
            className={field + " pl-9"}
          />
        </div>
        <p className="mt-2 mb-5 text-xs leading-relaxed text-white/45">
          This is how you will be known across worlds. 3 to 20 letters, numbers or underscores.
        </p>
      </div>

      <div hidden={step !== 3}>
        <label htmlFor="birthDate" className="mb-1.5 block text-sm text-white/65">
          Date of birth
        </label>
        <input
          id="birthDate"
          name="birthDate"
          type="date"
          min="1900-01-01"
          autoComplete="bday"
          value={birthDate}
          onChange={(event) => {
            setBirthDate(event.target.value);
            setError(null);
          }}
          className={field + " [color-scheme:dark]"}
        />
        <p className="mt-2 mb-5 text-xs leading-relaxed text-white/45">
          We keep only the year, to remember that you confirmed you are an adult.
        </p>
      </div>

      {error && (
        <p role="alert" className="mb-3 text-sm text-red-300">
          {error}
        </p>
      )}

      {step === 2 ? (
        <button type="button" onClick={next} className={primary}>
          Continue →
        </button>
      ) : (
        <button type="submit" disabled={pending} className={primary}>
          {pending ? "Saving…" : "Enter Echo →"}
        </button>
      )}
    </form>
  );
}

export function OnboardingForm({ defaultAlias }: { defaultAlias: string }) {
  const [state, action, pending] = useActionState<ProfileFormState, FormData>(
    completeProfileAction,
    null,
  );
  // A new key restarts the steps from what the server just said (for example "that alias is taken", back at step 2).
  return (
    <Steps
      key={state?.attempt ?? 0}
      state={state}
      action={action}
      pending={pending}
      defaultAlias={defaultAlias}
    />
  );
}

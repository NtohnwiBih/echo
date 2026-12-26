"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { authClient } from "@/lib/auth-client";

type Provider = "google" | "apple";

/** Which sign-in methods work today. Apple stays off until its paid membership and an HTTPS domain exist. */
const ENABLED: Record<Provider, boolean> = { google: true, apple: false };
const NAMES: Record<Provider, string> = { google: "Google", apple: "Apple" };

function GoogleIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5 fill-current">
      <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 15.25 3.51 7.59 9.05 7.31c1.35.07 2.29.74 3.08.8 1.18-.24 2.31-.93 3.57-.84 1.51.12 2.65.72 3.4 1.8-3.12 1.87-2.38 5.98.48 7.13-.57 1.5-1.31 2.99-2.54 4.09l.01-.01zM12.03 7.25c-.15-2.23 1.66-4.07 3.74-4.25.29 2.58-2.34 4.5-3.74 4.25z" />
    </svg>
  );
}

const ICONS: Record<Provider, () => React.JSX.Element> = { google: GoogleIcon, apple: AppleIcon };

export function ProviderButtons({ prefix, layout }: { prefix: string; layout: "row" | "stack" }) {
  const [busy, setBusy] = useState<Provider | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start(provider: Provider) {
    setError(null);
    setBusy(provider);
    try {
      // On success the browser leaves for the provider, so there is nothing to do afterwards.
      const result = await authClient.signIn.social({
        provider,
        callbackURL: "/welcome", // new and returning people both land here; /welcome sends the finished ones on
        errorCallbackURL: "/sign-in",
      });
      if (result?.error) throw new Error(result.error.message);
    } catch (err) {
      console.error("Sign-in failed:", err);
      setBusy(null);
      setError("We could not start sign-in. Please try again.");
    }
  }

  return (
    <div>
      <div className={layout === "row" ? "grid grid-cols-2 gap-3" : "flex flex-col gap-3"}>
        {(["google", "apple"] as const).map((provider) => {
          const Icon = ICONS[provider];
          const enabled = ENABLED[provider];
          return (
            <button
              key={provider}
              type="button"
              disabled={!enabled || busy !== null}
              onClick={() => start(provider)}
              className="border-line bg-ink hover:border-accent focus-visible:outline-accent flex items-center justify-center gap-3 rounded-xl border px-4 py-3 text-white transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Icon />
              <span>{busy === provider ? "Opening…" : `${prefix} ${NAMES[provider]}`}</span>
              {!enabled && (
                <span className="text-[10px] tracking-wider text-white/45 uppercase">soon</span>
              )}
            </button>
          );
        })}
      </div>
      {error && (
        <p role="alert" className="mt-3 text-sm text-red-300">
          {error}
        </p>
      )}
    </div>
  );
}

/** Shows a message when the provider sent the person back with an error. */
export function OAuthErrorNotice() {
  const params = useSearchParams();
  if (!params.get("error")) return null;
  return (
    <p role="alert" className="mb-4 text-sm text-red-300">
      We could not sign you in. Please try again.
    </p>
  );
}

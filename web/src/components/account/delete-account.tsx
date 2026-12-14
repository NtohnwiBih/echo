"use client";

import { useActionState, useState } from "react";
import { deleteAccountAction } from "@/lib/account/actions";
import type { DeleteState } from "@/lib/account/types";

const button =
  "rounded-lg border border-line px-3 py-2 text-sm text-white/75 transition hover:border-accent hover:text-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function DeleteAccount({ expected }: { expected: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<DeleteState, FormData>(deleteAccountAction, null);

  if (!open) {
    return (
      <button type="button" className={button} onClick={() => setOpen(true)}>
        Delete my account
      </button>
    );
  }

  return (
    <form action={action} className="rounded-xl border border-red-400/40 bg-red-400/5 p-5">
      <p className="mb-4 leading-relaxed text-white/80">
        This removes your sign-in, profile, conversations and memories right now. It cannot be
        undone.
      </p>
      <label htmlFor="confirm" className="mb-1.5 block text-sm text-white/65">
        Type <strong className="text-white">{expected}</strong> to confirm
      </label>
      <input
        id="confirm"
        name="confirm"
        autoComplete="off"
        className="border-line bg-ink mb-3 w-full rounded-lg border px-3 py-2.5 text-white outline-none focus:border-red-300"
      />
      {state?.error && (
        <p role="alert" className="mb-3 text-sm text-red-300">
          {state.error}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg border border-red-400/60 px-3 py-2 text-sm text-red-300 transition hover:bg-red-400/10 disabled:opacity-50"
        >
          {pending ? "Deleting…" : "Delete everything"}
        </button>
        <button type="button" className={button} onClick={() => setOpen(false)} disabled={pending}>
          Keep my account
        </button>
      </div>
    </form>
  );
}

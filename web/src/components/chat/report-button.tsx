"use client";

import { useState, useTransition } from "react";
import { reportMessageAction } from "@/lib/report/actions";
import { NOTE_MAX, REPORT_REASONS, type ReportReason } from "@/lib/report/rules";

const small =
  "rounded-lg border border-line px-3 py-1.5 text-sm text-white/75 transition hover:border-accent hover:text-accent disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export function ReportButton({ messageId }: { messageId: string }) {
  const [mode, setMode] = useState<"closed" | "open" | "sent">("closed");
  const [reason, setReason] = useState<ReportReason | "">("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function send() {
    if (!reason) return;
    startTransition(async () => {
      const result = await reportMessageAction(messageId, reason, note);
      if (result.ok) {
        setMode("sent");
        setError(null);
      } else {
        setError(result.message);
      }
    });
  }

  if (mode === "sent")
    return <p className="text-muted mt-2 text-xs">Thank you. We will look at it.</p>;

  if (mode === "closed") {
    return (
      <button
        type="button"
        onClick={() => setMode("open")}
        aria-expanded={false}
        className="text-muted hover:text-text mt-1 text-xs underline-offset-4 hover:underline"
      >
        Report
      </button>
    );
  }

  return (
    <fieldset className="border-line bg-surface mt-3 max-w-md rounded-xl border p-4 text-sm">
      <legend className="text-muted px-1">Report this reply</legend>
      <div className="space-y-2">
        {REPORT_REASONS.map((item) => (
          <label key={item.id} className="text-text flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name={`reason-${messageId}`}
              checked={reason === item.id}
              onChange={() => setReason(item.id)}
            />
            {item.label}
          </label>
        ))}
      </div>
      <label htmlFor={`note-${messageId}`} className="text-muted mt-3 mb-1 block">
        {reason === "other" ? "Tell us more" : "Anything to add? (optional)"}
      </label>
      <textarea
        id={`note-${messageId}`}
        value={note}
        maxLength={NOTE_MAX}
        rows={2}
        onChange={(event) => setNote(event.target.value)}
        className="border-line bg-ink text-text focus:border-accent w-full resize-y rounded-lg border px-3 py-2 outline-none"
      />
      {error && (
        <p role="alert" className="mt-2 text-red-300">
          {error}
        </p>
      )}
      <div className="mt-3 flex gap-2">
        <button type="button" className={small} onClick={send} disabled={!reason || pending}>
          {pending ? "Sending…" : "Send report"}
        </button>
        <button
          type="button"
          className={small}
          onClick={() => setMode("closed")}
          disabled={pending}
        >
          Cancel
        </button>
      </div>
    </fieldset>
  );
}

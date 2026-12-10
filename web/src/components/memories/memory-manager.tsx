"use client";

import { useState, useTransition } from "react";
import { deleteAllAction, deleteMemoryAction, updateMemoryAction } from "@/lib/memory/action";
import { toSecondPerson } from "@/lib/memory/present";

export type MemoryItem = {
  id: string;
  tier: "core" | "detail";
  content: string; // as stored, in the third person: what the character reads
  display: string; // in the second person, for the player
  sourceText: string;
  added: string;
};
export type MemoryGroupItem = { slug: string; name: string; memories: MemoryItem[] };

const MAX_LENGTH = 200;

// Each class name is written out in full: Tailwind finds classes by reading the source text.
const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const button =
  "rounded-lg border border-line px-3 py-1.5 text-sm text-white/75 transition hover:border-accent hover:text-accent disabled:opacity-50 " +
  focusRing;
const primary =
  "rounded-lg border border-accent bg-accent px-3 py-1.5 text-sm font-medium text-accent-ink transition hover:opacity-90 disabled:opacity-50 " +
  focusRing;
const danger =
  "rounded-lg border border-red-400/60 px-3 py-1.5 text-sm text-red-300 transition hover:bg-red-400/10 disabled:opacity-50 " +
  focusRing;
const row = "flex flex-wrap items-center gap-2";

function TierChip({ tier }: { tier: MemoryItem["tier"] }) {
  const core = tier === "core";
  return (
    <span
      className={
        "rounded-md border px-2 py-0.5 text-[10px] font-medium tracking-[0.18em] uppercase " +
        (core ? "border-accent/30 bg-accent/10 text-accent" : "border-line text-white/50")
      }
    >
      {core ? "Core memory" : "Detail"}
    </span>
  );
}

function MemoryCard({
  item,
  onDeleted,
  onEdited,
}: {
  item: MemoryItem;
  onDeleted: (id: string) => void;
  onEdited: (id: string, content: string) => void;
}) {
  const [mode, setMode] = useState<"view" | "edit" | "confirm">("view");
  const [draft, setDraft] = useState(item.content);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function cancel() {
    setMode("view");
    setDraft(item.content);
    setError(null);
  }

  function save() {
    startTransition(async () => {
      const result = await updateMemoryAction(item.id, draft);
      if (result.ok) {
        onEdited(item.id, result.content ?? draft.trim());
        setMode("view");
        setError(null);
      } else {
        setError(result.message);
      }
    });
  }

  function remove() {
    startTransition(async () => {
      const result = await deleteMemoryAction(item.id);
      if (result.ok) onDeleted(item.id);
      else setError(result.message);
    });
  }

  return (
    <li className="border-line bg-surface/70 rounded-2xl border p-5">
      <div className="mb-3 flex items-center justify-between gap-3">
        <TierChip tier={item.tier} />
        <span className="text-xs text-white/45">{item.added}</span>
      </div>

      {mode === "edit" ? (
        <div>
          <label className="mb-1 block text-sm text-white/55" htmlFor={`edit-${item.id}`}>
            Written the way the character reads it, in the third person
          </label>
          <textarea
            id={`edit-${item.id}`}
            className="border-line bg-ink focus:border-accent mb-2 w-full resize-y rounded-lg border px-3 py-2 text-white outline-none"
            value={draft}
            maxLength={MAX_LENGTH}
            rows={2}
            onChange={(event) => setDraft(event.target.value)}
          />
          <div className={row}>
            <span className="text-sm text-white/50">
              {draft.length}/{MAX_LENGTH}
            </span>
            <button type="button" className={primary} onClick={save} disabled={pending}>
              {pending ? "Saving…" : "Save"}
            </button>
            <button type="button" className={button} onClick={cancel} disabled={pending}>
              Cancel
            </button>
          </div>
        </div>
      ) : (
        <>
          <p className="font-serif text-2xl leading-snug text-white">{item.display}</p>
          <p className="mt-2 mb-4 text-sm text-white/45">{item.sourceText}</p>
          {mode === "confirm" ? (
            <div className={row} role="group" aria-label="Confirm delete">
              <span className="text-sm text-white/80">
                Delete this memory? It will be forgotten for good.
              </span>
              <button type="button" className={danger} onClick={remove} disabled={pending}>
                {pending ? "Deleting…" : "Delete"}
              </button>
              <button
                type="button"
                className={button}
                onClick={() => setMode("view")}
                disabled={pending}
              >
                Keep
              </button>
            </div>
          ) : (
            <div className={row}>
              <button
                type="button"
                className={button}
                aria-label={`Edit memory: ${item.display}`}
                onClick={() => {
                  setDraft(item.content);
                  setMode("edit");
                }}
              >
                Edit
              </button>
              <button
                type="button"
                className={button}
                aria-label={`Delete memory: ${item.display}`}
                onClick={() => setMode("confirm")}
              >
                Delete
              </button>
            </div>
          )}
        </>
      )}
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-300">
          {error}
        </p>
      )}
    </li>
  );
}

function Avatar({ name, active }: { name: string; active: boolean }) {
  return (
    <span
      aria-hidden
      className={
        "bg-ink grid size-10 shrink-0 place-items-center rounded-full border font-serif text-lg " +
        (active ? "border-accent text-accent" : "border-line text-white/70")
      }
    >
      {name.charAt(0)}
    </span>
  );
}

function CharacterPanel({
  group,
  onForgotten,
  onDeleted,
  onEdited,
}: {
  group: MemoryGroupItem;
  onForgotten: (slug: string) => void;
  onDeleted: (slug: string, id: string) => void;
  onEdited: (slug: string, id: string, content: string) => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function forgetAll() {
    startTransition(async () => {
      const result = await deleteAllAction(group.slug);
      if (result.ok) {
        onForgotten(group.slug);
        setConfirming(false);
      } else {
        setError(result.message);
      }
    });
  }

  return (
    <section aria-labelledby={`group-${group.slug}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 id={`group-${group.slug}`} className="font-serif text-3xl text-white">
          {group.name}
        </h2>
        {group.memories.length > 0 &&
          (confirming ? (
            <div className={row} role="group" aria-label={`Confirm forgetting ${group.name}`}>
              <span className="text-sm text-white/80">
                Forget everything {group.name} knows about you?
              </span>
              <button type="button" className={danger} onClick={forgetAll} disabled={pending}>
                {pending ? "Forgetting…" : "Forget all"}
              </button>
              <button
                type="button"
                className={button}
                onClick={() => setConfirming(false)}
                disabled={pending}
              >
                Keep
              </button>
            </div>
          ) : (
            <button type="button" className={button} onClick={() => setConfirming(true)}>
              Forget everything {group.name} knows
            </button>
          ))}
      </div>
      {error && (
        <p role="alert" className="mb-3 text-sm text-red-300">
          {error}
        </p>
      )}
      {group.memories.length === 0 ? (
        <p className="leading-relaxed text-white/60">
          {group.name} has not learned anything about you yet. What you say in a conversation shows
          up here a few minutes after it goes quiet.
        </p>
      ) : (
        <ul className="grid gap-3">
          {group.memories.map((item) => (
            <MemoryCard
              key={item.id}
              item={item}
              onDeleted={(id) => onDeleted(group.slug, id)}
              onEdited={(id, content) => onEdited(group.slug, id, content)}
            />
          ))}
        </ul>
      )}
    </section>
  );
}

export function MemoryManager({ initialGroups }: { initialGroups: MemoryGroupItem[] }) {
  const [groups, setGroups] = useState(initialGroups);
  const [selected, setSelected] = useState(
    initialGroups.find((group) => group.memories.length > 0)?.slug ?? initialGroups[0]?.slug,
  );

  const update = (slug: string, change: (memories: MemoryItem[]) => MemoryItem[]) =>
    setGroups((all) =>
      all.map((group) =>
        group.slug === slug ? { ...group, memories: change(group.memories) } : group,
      ),
    );

  const current = groups.find((group) => group.slug === selected) ?? groups[0];
  if (!current) return null;

  return (
    <div className="grid gap-8 md:grid-cols-[260px_minmax(0,1fr)]">
      <nav
        aria-label="Characters"
        className="flex gap-2 overflow-x-auto md:flex-col md:overflow-visible"
      >
        {groups.map((group) => {
          const active = group.slug === current.slug;
          const count = group.memories.length;
          return (
            <button
              key={group.slug}
              type="button"
              aria-pressed={active}
              onClick={() => setSelected(group.slug)}
              className={
                "flex shrink-0 items-center gap-3 rounded-xl border p-3 text-left transition " +
                (active
                  ? "border-accent/40 bg-surface shadow-[0_0_32px_-12px_var(--color-accent)]"
                  : "hover:border-line hover:bg-surface/50 border-transparent")
              }
            >
              <Avatar name={group.name} active={active} />
              <span>
                <span className="block text-sm text-white">{group.name}</span>
                <span className="block text-xs text-white/45">
                  {count} {count === 1 ? "memory" : "memories"}
                </span>
              </span>
            </button>
          );
        })}
      </nav>

      <CharacterPanel
        key={current.slug}
        group={current}
        onForgotten={(slug) => update(slug, () => [])}
        onDeleted={(slug, id) =>
          update(slug, (memories) => memories.filter((memory) => memory.id !== id))
        }
        onEdited={(slug, id, content) =>
          update(slug, (memories) =>
            memories.map((memory) =>
              memory.id === id
                ? {
                    ...memory,
                    content,
                    display: toSecondPerson(content),
                    sourceText: "Edited by you",
                  }
                : memory,
            ),
          )
        }
      />
    </div>
  );
}

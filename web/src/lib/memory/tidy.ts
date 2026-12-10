import { calibrateImportance, retypeMemory, worthKeeping } from "./importance";
import type { MemoryType } from "./schema";
import { isNearDuplicate } from "./similar";

export type TidyInput = {
  id: string;
  type: string;
  content: string;
  importance: number;
  createdAt: Date;
  edited: boolean;
};

export type TidyPlan = {
  remove: { id: string; content: string; reason: string }[];
  update: { id: string; type: MemoryType; importance: number }[];
};

/**
 * Applies today's rules to memories saved under older ones: removes memories that
 * are now too minor or repeat a better one, and fixes types and importance.
 * Memories the player edited are never changed or removed, and they win against duplicates.
 */
export function planTidy(memories: TidyInput[]): TidyPlan {
  const remove: TidyPlan["remove"] = [];
  const update: TidyPlan["update"] = [];
  const kept = memories.filter((m) => m.edited).map((m) => ({ content: m.content }));

  const candidates = memories
    .filter((m) => !m.edited)
    .map((m) => {
      const type = retypeMemory({ type: m.type as MemoryType, content: m.content });
      return {
        ...m,
        newType: type,
        newImportance: calibrateImportance({ type, content: m.content, importance: m.importance }),
      };
    })
    .sort(
      (a, b) => b.newImportance - a.newImportance || a.createdAt.getTime() - b.createdAt.getTime(),
    );

  for (const m of candidates) {
    if (!worthKeeping(m.newImportance)) {
      remove.push({
        id: m.id,
        content: m.content,
        reason: `too minor now (importance ${m.newImportance})`,
      });
      continue;
    }
    const twin = kept.find((k) => isNearDuplicate(k.content, m.content));
    if (twin) {
      remove.push({ id: m.id, content: m.content, reason: `repeats: ${twin.content}` });
      continue;
    }
    kept.push({ content: m.content });
    if (m.newType !== m.type || m.newImportance !== m.importance) {
      update.push({ id: m.id, type: m.newType, importance: m.newImportance });
    }
  }
  return { remove, update };
}

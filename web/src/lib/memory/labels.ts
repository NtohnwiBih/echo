const LABELS: Record<string, string> = {
  fact: "About you",
  preference: "A preference",
  event: "Something that happened",
  promise: "A promise",
  emotion: "A feeling",
};

/** A friendly name for a memory type, for the memory page. */
export function memoryTypeLabel(type: string): string {
  return LABELS[type] ?? "Something you said";
}

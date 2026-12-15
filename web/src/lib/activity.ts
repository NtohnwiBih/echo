const shared = globalThis as typeof globalThis & { __echoLastChatAt?: number };

/** The chat route calls this on every request, so background work can stay out of the way. */
export function markChatActivity(): void {
  shared.__echoLastChatAt = Date.now();
}

/** Milliseconds since the last chat request, or Infinity if there has been none. */
export function msSinceChat(): number {
  return shared.__echoLastChatAt === undefined
    ? Number.POSITIVE_INFINITY
    : Date.now() - shared.__echoLastChatAt;
}

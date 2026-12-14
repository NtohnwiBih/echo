/** True when the typed words match what the person must type, ignoring spaces and capitals. */
export function matchesConfirmation(typed: string, expected: string): boolean {
  const want = expected.trim().toLowerCase();
  return want !== "" && typed.trim().toLowerCase() === want;
}

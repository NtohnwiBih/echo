function sameLength(a: unknown[], b: unknown[]): void {
  if (a.length !== b.length) throw new Error(`lists differ in length: ${a.length} and ${b.length}`);
}

export function percentAgreement(a: string[], b: string[]): number {
  sameLength(a, b);
  if (a.length === 0) return 1;
  return a.filter((label, i) => label === b[i]).length / a.length;
}

/** Agreement beyond what chance would give: 1 is perfect, 0 is chance level. */
export function cohensKappa(a: string[], b: string[]): number {
  sameLength(a, b);
  if (a.length === 0) return 1;
  const observed = percentAgreement(a, b);
  let expected = 0;
  for (const label of new Set([...a, ...b])) {
    const shareA = a.filter((x) => x === label).length / a.length;
    const shareB = b.filter((x) => x === label).length / b.length;
    expected += shareA * shareB;
  }
  if (expected === 1) return observed === 1 ? 1 : 0;
  return (observed - expected) / (1 - expected);
}

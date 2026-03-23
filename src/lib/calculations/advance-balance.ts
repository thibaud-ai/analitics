/**
 * Série de soldes d’acompte après chaque mois (indices 0..n-1 = fin de mois correspondant).
 */
export function computeAdvanceBalanceAfterEachMonth(
  startingAdvanceEuro: number,
  monthlyAmortizationEuros: readonly number[],
): number[] {
  let balance = startingAdvanceEuro;
  const out: number[] = [];
  for (const amort of monthlyAmortizationEuros) {
    balance = Math.max(0, balance - amort);
    out.push(balance);
  }
  return out;
}

export function sumAdvanceAmortizationForMonth(
  workItems: readonly { months: Record<number, { advanceAmortizationEuro: number }> }[],
  monthIndex: number,
): number {
  return workItems.reduce((acc, w) => acc + (w.months[monthIndex]?.advanceAmortizationEuro ?? 0), 0);
}

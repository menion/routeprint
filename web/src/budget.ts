export const MS_PER_DAY = 24 * 60 * 60 * 1000;

/** How many days of a yearly budget a footprint uses, at least one. */
export function budgetDays(kg: number, yearlyKg: number, year: number): number {
  const daysInYear = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / MS_PER_DAY;
  return Math.max(1, Math.round(kg / yearlyKg * daysInYear));
}

interface BudgetUse {
  /** Which sentence says it best: part of a budget, about all of it, or more than one. */
  id: 'until' | 'wholeBudget' | 'manyBudgets';
  /** How many yearly budgets. */
  times: number;
  days: number;
}

export function budgetUse(kg: number, budget: { value: number; year: number }): BudgetUse {
  const times = kg / budget.value;
  return {
    id: times >= 1.05 ? 'manyBudgets' : times >= 0.995 ? 'wholeBudget' : 'until',
    times,
    days: budgetDays(kg, budget.value, budget.year),
  };
}

/** The date a budget is used up, counted from 1 January: "12 March" in the order of the locale. */
export function budgetDate(days: number, year: number, locale: string): string {
  const format = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', timeZone: 'UTC' });
  return format.format(Date.UTC(year, 0, days));
}

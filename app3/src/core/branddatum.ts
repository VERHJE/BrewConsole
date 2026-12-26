// Herinnering aan een ontbrekende branddatum (review 26 dec 2026, punt 14). Zonder die datum weet de app niet hoe oud de koffie was
// bij een kop. Niet elke zak vermeldt hem: "Staat er niet op" zet de herinnering voor die zak uit, alleen op dit toestel.

export const NO_DATE_KEY = 'brewconsole.zonderbranddatum';

function read(s: Pick<Storage, 'getItem'>): Set<string> {
  try { const v = JSON.parse(s.getItem(NO_DATE_KEY) ?? '[]') as unknown; return new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : []); } catch { return new Set(); }
}

/** Vragen om de branddatum van deze zak? */
export const asksRoastDate = (s: Pick<Storage, 'getItem'>, bean: { readonly id: string; readonly roastDate: string | null }): boolean =>
  bean.roastDate === null && !read(s).has(bean.id);

/** De zak vermeldt geen branddatum: niet meer vragen. */
export function skipRoastDate(s: Pick<Storage, 'getItem' | 'setItem'>, id: string): void {
  try { s.setItem(NO_DATE_KEY, JSON.stringify([...read(s).add(id)])); } catch { /* geen opslag */ }
}

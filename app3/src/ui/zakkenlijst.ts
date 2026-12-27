// De lijst met zakken: sorteren, filteren en zoeken, los van hoe het eruitziet. Gedeeld door het oude scherm Zakken en het nieuwe Koffie.

import { useMemo, useState } from 'preact/hooks';
import { beanRows, stockView, type BeanRow, type StockView } from '../core/beans.ts';
import { localDay } from '../core/datum.ts';
import { readFavs } from '../core/favorieten.ts';
import { cupRows } from '../core/insights.ts';
import {
  DEFAULT_LIST, filterBeans, isDefault, readListPrefs, saveListPrefs, sortBeans, type BeanFacts, type FilterKey, type ListPrefs
} from '../core/zakkenlijst.ts';
import { matches } from '../core/zoeken.ts';
import { useApp, useSnapshot } from './store-context.tsx';

/** Vanaf zoveel zakken is zoeken en sorteren handiger dan kijken. */
export const SEARCH_FROM = 4;

export function useZakkenlijst(startQuery = '') {
  const { state } = useSnapshot();
  const { env } = useApp();
  const [q, setQ] = useState(startQuery);
  const [prefs, setPrefs] = useState<ListPrefs>(() => readListPrefs(localStorage));
  const change = (p: ListPrefs): void => { saveListPrefs(localStorage, p); setPrefs(p); };
  const favs = readFavs(localStorage);
  const today = localDay(env.now());
  const base = beanRows(state);
  const facts = useMemo(() => {
    const m = new Map<string, BeanFacts>(), stock = new Map<string, StockView>();
    for (const r of base) {
      const l = cupRows(state, r.id).map(c => c.liking).filter((x): x is number => typeof x === 'number');
      const sv = stockView(state, r.id);
      stock.set(r.id, sv);
      m.set(r.id, { fav: favs.has(r.id), low: sv.low, avg: l.length ? l.reduce((a, b) => a + b, 0) / l.length : null });
    }
    return { m, stock };
  }, [state, favs.size]);
  const ctx = { facts: facts.m, todayIso: today };
  const filtered = filterBeans(sortBeans(base, prefs.sort, ctx), prefs.filters, ctx);
  const asked = q.trim() !== '';
  const rows: BeanRow[] = asked ? filtered.filter(r => matches([r.name, r.roaster, r.country].filter(Boolean).join(' '), q)) : filtered;
  return {
    base, rows, q, setQ, asked, prefs, change, favs, today, stock: facts.stock,
    /** Er staat iets niet op de lijst, of in een andere volgorde dan gewoon. */
    narrowed: asked || !isDefault(prefs),
    activeCount: prefs.filters.length + (prefs.sort !== 'standaard' ? 1 : 0),
    toggleFilter: (k: FilterKey): void => change({ ...prefs, filters: prefs.filters.includes(k) ? prefs.filters.filter(x => x !== k) : [...prefs.filters, k] }),
    reset: (): void => change(DEFAULT_LIST)
  };
}
export type Zakkenlijst = ReturnType<typeof useZakkenlijst>;

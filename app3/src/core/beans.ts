// Zakken: lijst uit de toestand, en het formulier (plakken/QR → controlekaart → opslaan) als zuivere functies.
// Elk veld houdt zijn herkomst bij; zodra de gebruiker een veld aanpast wordt de bron 'user'.

import {
  bagIndexAt, factsOf, isoDate, scanBeanText, g, normaliseShopUrl, isShopUrl, effectiveEvents,
  type BeanFieldKey, type BeanFields, type BeanProcess, type BeanScan, type BeanUpsertEvent, type EngineState,
  type FieldSource, type ProcessBase, type RoastLevel, type BeanArchiveEvent, type ScanSource, type EngineEvent, type Grams, type IsoDate, type RetractEvent
} from '../../../engine3/src/index.ts';
import { newId, type Env } from './ids.ts';
import { localDay } from './datum.ts';

export const ROAST_LABEL: Readonly<Record<RoastLevel, string>> = {
  light: 'Licht', light_medium: 'Licht-medium', medium: 'Medium', medium_dark: 'Medium-donker', dark: 'Donker'
};
export const PROCESS_LABEL: Readonly<Record<ProcessBase, string>> = {
  washed: 'Gewassen', natural: 'Natuurlijk', honey: 'Honey', wet_hulled: 'Nat gepeld', unknown: 'Onbekend'
};
export const SOURCE_LABEL: Readonly<Record<FieldSource, string>> = {
  user: 'door jou', paste: 'uit geplakte tekst', ocr: 'uit foto', qr: 'uit QR', migrated: 'uit oude app'
};

export interface BeanRow {
  readonly id: string;
  readonly name: string;
  readonly roaster: string | null;
  readonly country: string | null;
  readonly roastLevel: RoastLevel | null;
  readonly roastDate: string | null;
  readonly bagSizeG: number | null;
  readonly cups: number;
  readonly addedAt: number;
}

/**
 * Afgeronde koppen van een zak. De engine telt in `brewIds` ook geplande en nooit afgeronde zetsels mee (die horen bij de zak);
 * voor "N koppen" en "Meest gezet" tellen alleen afgeronde koppen, net als bij de voorraad (audit 15 nov, P3-01).
 */
function completedCups(facts: ReturnType<typeof factsOf>, brewIds: readonly string[]): number {
  return brewIds.filter(id => facts.cups.get(id)?.status === 'complete').length;
}

export function beanRows(state: EngineState, opts: { archived?: boolean } = {}): BeanRow[] {
  const facts = factsOf(state);
  const rows: BeanRow[] = [];
  for (const b of facts.beans.values()) {
    if (b.archived !== (opts.archived ?? false)) continue;
    rows.push({
      id: b.beanId, name: b.fields.name ?? '(zonder naam)', roaster: b.fields.roaster ?? null, country: b.fields.country ?? null,
      roastLevel: b.fields.roastLevel ?? null, roastDate: b.fields.roastDate ?? null, bagSizeG: b.fields.bagSizeG ?? null,
      cups: completedCups(facts, b.brewIds), addedAt: b.firstAt
    });
  }
  return rows.sort((a, b) => b.addedAt - a.addedAt || a.id.localeCompare(b.id));
}

/** Dagen sinds branding, of null. `todayIso` komt van buiten (geen klok in de kern). */
export function daysSinceRoast(roastDate: string | null, todayIso: string): number | null {
  if (!roastDate) return null;
  const d = (Date.parse(todayIso + 'T00:00:00Z') - Date.parse(roastDate + 'T00:00:00Z')) / 86_400_000;
  return Number.isFinite(d) && d >= 0 ? Math.round(d) : null;
}

// ───────────── het formulier ─────────────

export interface BeanForm {
  readonly values: Readonly<Record<FormKey, string>>;
  readonly sources: Readonly<Partial<Record<FormKey, FieldSource>>>;
  /** Wat de herkenning als proces/notities vond, zodat onaangeraakte velden hun detail houden. */
  readonly scanProcess: BeanProcess | null;
  readonly scanNotes: BeanFields['notes'] | null;
  readonly scanned: BeanFields | null;
  readonly warnings: readonly string[];
}

export type FormKey = 'name' | 'roaster' | 'country' | 'region' | 'farm' | 'variety' | 'process' | 'roastLevel' | 'roastDate' | 'bagSizeG' | 'notes' | 'shopUrl';
export const FORM_KEYS: readonly FormKey[] = ['name', 'roaster', 'country', 'region', 'farm', 'variety', 'process', 'roastLevel', 'roastDate', 'bagSizeG', 'notes', 'shopUrl'];
export const FORM_LABEL: Readonly<Record<FormKey, string>> = {
  name: 'Naam', roaster: 'Brander', country: 'Land', region: 'Regio', farm: 'Boerderij', variety: 'Variëteit', process: 'Proces',
  roastLevel: 'Branding', roastDate: 'Brandingsdatum', bagSizeG: 'Zakgrootte (g)', notes: 'Smaaknotities', shopUrl: 'Waar koop je hem (webadres)'
};

const EMPTY: Record<FormKey, string> = { name: '', roaster: '', country: '', region: '', farm: '', variety: '', process: '', roastLevel: '', roastDate: '', bagSizeG: '', notes: '', shopUrl: '' };

export function emptyForm(): BeanForm {
  return { values: { ...EMPTY }, sources: {}, scanProcess: null, scanNotes: null, scanned: null, warnings: [] };
}

function valueOf(fields: Partial<BeanFields>, k: FormKey): string {
  switch (k) {
    case 'process': return fields.process && fields.process.base !== 'unknown' ? fields.process.base : '';
    case 'bagSizeG': return fields.bagSizeG ? String(fields.bagSizeG) : '';
    case 'notes': return fields.notes ? fields.notes.raw.join(', ') : '';
    case 'roastLevel': return fields.roastLevel ?? '';
    default: return (fields[k] as string | null | undefined) ?? '';
  }
}

export function formFromScan(scan: BeanScan): BeanForm {
  const values: Record<FormKey, string> = { ...EMPTY };
  const sources: Partial<Record<FormKey, FieldSource>> = {};
  for (const k of FORM_KEYS) {
    const v = valueOf(scan.fields, k);
    if (v) { values[k] = v; const s = scan.sources[k as BeanFieldKey]; if (s) sources[k] = s; }
  }
  const warnings: string[] = [];
  if (scan.flags.countryFuzzy) warnings.push('Land is op een gelijkenis herkend; controleer het.');
  if (scan.flags.regionFuzzy) warnings.push('Regio is op een gelijkenis herkend; controleer het.');
  if (scan.flags.varietyFuzzy) warnings.push('Variëteit is op een gelijkenis herkend; controleer het.');
  if (scan.flags.ambiguousTerm) warnings.push(`"${scan.flags.ambiguousTerm}" is niet eenduidig; het proces is niet geraden.`);
  if (scan.flags.webshop) warnings.push('Dit lijkt een webshoptekst: bestelopties zoals maten zijn genegeerd.');
  return { values, sources, scanProcess: scan.fields.process ?? null, scanNotes: scan.fields.notes ?? null, scanned: { ...scan.fields } as BeanFields, warnings };
}

export function scanText(env: Env, text: string, source: ScanSource = 'paste'): BeanForm {
  return formFromScan(scanBeanText(text, { source, nowMs: env.now() }));
}

/**
 * Vult alleen de lege velden aan met wat een scan vond; wat er al staat (ook wat je zelf typte) blijft. Voor de QR-code in de
 * zakfoto (review 17 nov 2026, U3: één fotoknop in plaats van "QR-foto kiezen" en "Foto kiezen"). Geeft ook het aantal
 * aangevulde velden terug.
 */
export function fillEmpty(form: BeanForm, scan: BeanForm): { form: BeanForm; filled: number } {
  const values: Record<FormKey, string> = { ...form.values };
  const sources: Partial<Record<FormKey, FieldSource>> = { ...form.sources };
  let filled = 0;
  for (const k of FORM_KEYS) {
    if (values[k].trim() || !scan.values[k]) continue;
    values[k] = scan.values[k];
    const s = scan.sources[k];
    if (s) sources[k] = s; else delete sources[k];
    filled++;
  }
  return {
    filled,
    form: {
      values, sources,
      scanProcess: form.values.process.trim() ? form.scanProcess : scan.scanProcess,
      scanNotes: form.values.notes.trim() ? form.scanNotes : scan.scanNotes,
      scanned: scan.scanned || form.scanned ? ({ ...(scan.scanned ?? {}), ...(form.scanned ?? {}) } as BeanFields) : null,
      warnings: [...form.warnings, ...scan.warnings.filter(w => !form.warnings.includes(w))]
    }
  };
}

/** Past één veld aan; de bron wordt 'user' zodra de waarde afwijkt van wat herkend was. */
export function editForm(form: BeanForm, key: FormKey, value: string): BeanForm {
  const recognised = form.scanned ? valueOf(form.scanned, key) : '';
  const sources = { ...form.sources };
  if (value === '') delete sources[key];
  else if (value !== recognised || !sources[key]) sources[key] = 'user';
  return { ...form, values: { ...form.values, [key]: value }, sources };
}

export interface FormResult { readonly ok: true; readonly fields: Partial<BeanFields>; readonly sources: Partial<Record<BeanFieldKey, FieldSource>> }
export interface FormProblem { readonly ok: false; readonly problems: Readonly<Partial<Record<FormKey, string>>> }

type Parsed<T> = { readonly value: T | null } | { readonly problem: string };

/** Een ingevulde branddatum; leeg is toegestaan (niet elke zak vermeldt hem). */
export function parseRoastDate(v: string, nowMs: number): Parsed<IsoDate> {
  if (!v) return { value: null };
  try {
    const d = isoDate(v);
    return d > localDay(nowMs) ? { problem: 'Deze datum ligt in de toekomst.' } : { value: d };
  } catch { return { problem: 'Gebruik een datum als 2026-11-05.' }; }
}

/** Een ingevulde zakgrootte in gram; leeg is toegestaan. */
export function parseBagSize(v: string): Parsed<Grams> {
  if (!v.trim()) return { value: null };
  const n = Number(v.replace(',', '.'));
  return !Number.isFinite(n) || n < 20 || n > 5000 ? { problem: 'Geef een gewicht tussen 20 en 5000 gram.' } : { value: g(Math.round(n)) };
}

export function validateForm(form: BeanForm, env: Env): FormResult | FormProblem {
  const v = form.values;
  const problems: Partial<Record<FormKey, string>> = {};
  const fields: { -readonly [K in keyof BeanFields]?: BeanFields[K] } = {};
  const sources: Partial<Record<BeanFieldKey, FieldSource>> = {};
  const src = (k: FormKey): FieldSource => form.sources[k] ?? 'user';
  const text = (k: 'name' | 'roaster' | 'country' | 'region' | 'farm' | 'variety'): void => {
    const t = v[k].trim();
    if (t) { fields[k] = t.slice(0, 120); sources[k] = src(k); }
    else if (k !== 'name') { fields[k] = null; sources[k] = 'user'; } // leeg laten wist een eerdere waarde
  };
  if (!v.name.trim()) problems.name = 'Geef de zak een naam.';
  (['name', 'roaster', 'country', 'region', 'farm', 'variety'] as const).forEach(text);

  if (v.process) {
    const base = v.process as ProcessBase;
    const same = form.scanProcess && form.scanProcess.base === base;
    fields.process = same ? form.scanProcess! : { base, fermentation: [], experimental: false, decaf: null, ambiguousTerm: null };
    sources.process = src('process');
  } else { fields.process = { base: 'unknown', fermentation: [], experimental: false, decaf: null, ambiguousTerm: null }; sources.process = 'user'; }
  if (v.roastLevel) { fields.roastLevel = v.roastLevel as RoastLevel; sources.roastLevel = src('roastLevel'); }
  else { fields.roastLevel = null; sources.roastLevel = 'user'; }
  const date = parseRoastDate(v.roastDate, env.now()), size = parseBagSize(v.bagSizeG);
  if ('problem' in date) problems.roastDate = date.problem;
  else { fields.roastDate = date.value; sources.roastDate = date.value ? src('roastDate') : 'user'; }
  if ('problem' in size) problems.bagSizeG = size.problem;
  else { fields.bagSizeG = size.value; sources.bagSizeG = size.value ? src('bagSizeG') : 'user'; }
  if (v.shopUrl.trim()) {
    const u = normaliseShopUrl(v.shopUrl);
    if (!u) problems.shopUrl = 'Geef een webadres, bijvoorbeeld brander.nl/zak.';
    else { fields.shopUrl = u; sources.shopUrl = src('shopUrl'); }
  } else { fields.shopUrl = null; sources.shopUrl = 'user'; }
  if (v.notes.trim()) {
    const unchanged = form.scanNotes && form.scanNotes.raw.join(', ') === v.notes.trim();
    fields.notes = unchanged ? form.scanNotes! : (scanBeanText(`Notes: ${v.notes}`, { source: 'paste', nowMs: env.now() }).fields.notes ?? { raw: [v.notes.trim()], tags: [], unmapped: [v.notes.trim()] });
    sources.notes = src('notes');
  } else { fields.notes = { raw: [], tags: [], unmapped: [] }; sources.notes = 'user'; }
  return Object.keys(problems).length ? { ok: false, problems } : { ok: true, fields, sources };
}

export function beanUpsert(env: Env, beanId: string | null, r: FormResult): BeanUpsertEvent {
  const id = beanId ?? newId(env, 'bean');
  return { id: newId(env, 'ev'), at: env.now() as BeanUpsertEvent['at'], device: env.device, v: 1, kind: 'bean.upsert', data: { beanId: id, fields: r.fields, sources: r.sources, legacy: null } };
}

export function beanArchive(env: Env, beanId: string): BeanArchiveEvent {
  return { id: newId(env, 'ev'), at: env.now() as BeanArchiveEvent['at'], device: env.device, v: 1, kind: 'bean.archive', data: { beanId } };
}

/**
 * Een gearchiveerde zak terugzetten (review 17 nov 2026, W2): trekt elke nog geldige archiveer-gebeurtenis van die zak in
 * (retract). Geen nieuw soort gebeurtenis; een oudere versie van de app begrijpt dit ook.
 */
export function beanRestore(env: Env, events: readonly EngineEvent[], beanId: string): RetractEvent[] {
  return effectiveEvents(events)
    .filter((e): e is BeanArchiveEvent => e.kind === 'bean.archive' && e.data.beanId === beanId)
    .map((e, i) => ({ id: newId(env, 'ev'), at: (env.now() + i) as RetractEvent['at'], device: env.device, v: 1, kind: 'retract', data: { targetId: e.id, reason: 'zak teruggezet' } }));
}

/** Het formulier voor een bestaande zak (bewerken). */
export function formFromBean(state: EngineState, beanId: string): BeanForm | null {
  const b = factsOf(state).beans.get(beanId);
  if (!b) return null;
  const f = formFromScan({ fields: b.fields, sources: b.sources, flags: { countryFuzzy: false, regionFuzzy: false, varietyFuzzy: false, webshop: false, ambiguousTerm: null }, found: undefined as never });
  return { ...f, warnings: [] };
}

// ───────────── detail (redactionele weergave) ─────────────

export interface BeanDetail {
  readonly id: string;
  readonly name: string;
  readonly eyebrow: string;
  readonly roaster: string | null;
  readonly facts: ReadonlyArray<{ label: string; value: string }>;
  readonly tags: readonly string[];
  readonly roastDate: string | null;
  readonly cups: number;
  readonly shopUrl: string | null;
  /** Voor het etiket zonder foto. */
  readonly country: string | null;
  readonly process: string | null;
  readonly roastLevel: RoastLevel | null;
  readonly archived: boolean;
}

/** `archived`: ook een zak die op is (nieuw ontwerp: die blijft te bekijken). */
export function beanDetail(state: EngineState, beanId: string, opts: { archived?: boolean } = {}): BeanDetail | null {
  const all = factsOf(state);
  const b = all.beans.get(beanId);
  if (!b || (b.archived && !opts.archived)) return null;
  const f = b.fields;
  const alt = f.altitude ? (f.altitude.minM === f.altitude.maxM ? `${f.altitude.minM} m` : `${f.altitude.minM}–${f.altitude.maxM} m`) : null;
  const process = f.process && f.process.base !== 'unknown' ? PROCESS_LABEL[f.process.base] : null;
  const pairs: Array<[string, string | null | undefined]> = [
    ['Land', f.country], ['Regio', f.region], ['Boerderij', f.farm], ['Hoogte', alt], ['Variëteit', f.variety], ['Oogst', f.harvestYear ? String(f.harvestYear) : null]
  ];
  const facts: Array<{ label: string; value: string }> = [];
  for (const [label, value] of pairs) if (value) facts.push({ label, value });
  return {
    id: b.beanId, name: f.name ?? '(zonder naam)',
    eyebrow: [process, f.roastLevel ? ROAST_LABEL[f.roastLevel] : null].filter(Boolean).join(' · '),
    roaster: f.roaster ?? null, facts,
    tags: [...new Set([...(f.notes?.tags ?? []), ...(f.notes?.unmapped ?? [])].map(tagLabel))], roastDate: f.roastDate ?? null, cups: completedCups(all, b.brewIds), shopUrl: isShopUrl(f.shopUrl) ? f.shopUrl : null,
    country: f.country ?? null, process, roastLevel: f.roastLevel ?? null, archived: b.archived
  };
}

// ───────────── voorraad en opnieuw kopen ─────────────

export interface StockView {
  /** Geschat aantal gram dat nog in de zak zit (zakgrootte min wat je zette), of null zonder zakgrootte. */
  readonly remainingG: number | null;
  readonly cupsLeft: number | null;
  /** Minder dan twee koppen over: tijd om te bestellen. */
  readonly low: boolean;
}

/** Telt de dosis van alle afgeronde koppen uit de zak die nu open is; een gewone dosis is de laatste kop met deze koffie (of 15 g). */
export function stockView(state: EngineState, beanId: string): StockView {
  const f = factsOf(state);
  const bean = f.beans.get(beanId);
  const size = bean?.fields.bagSizeG ?? null;
  if (!bean || !size) return { remainingG: null, cupsLeft: null, low: false };
  const cups = [...f.cups.values()].filter(c => c.beanId === beanId && c.status === 'complete').sort((a, b) => a.at - b.at);
  const used = cups.filter(c => bagIndexAt(bean, c.at) === bean.bags.length - 1).reduce((a, c) => a + c.doseG, 0);
  const typical = cups.length ? cups[cups.length - 1]!.doseG : 15;
  const remainingG = Math.max(0, Math.round(size - used));
  const cupsLeft = Math.floor(remainingG / typical);
  return { remainingG, cupsLeft, low: cupsLeft < 2 };
}

// ───────────── vaste rij in de zakkenlijst ─────────────

export interface RowLines {
  /** Eerste regel onder de naam: brander en land, of 'Herkomst onbekend'. */
  readonly origin: string;
  /** Tweede regel: branding en leeftijd, bijvoorbeeld 'Licht · 41 d na branding'. */
  readonly roast: string;
  /** Derde regel: voorraad en koppen, bijvoorbeeld '142 g over · 6 koppen'. */
  readonly stock: string;
  /** 'Bijna op' als tekstlabel (niet alleen kleur). */
  readonly low: boolean;
}

/** Elke zak heeft dezelfde drie regels, in dezelfde volgorde; ontbrekende gegevens staan er als 'onbekend' of worden overgeslagen. */
export function rowLines(row: BeanRow, stock: StockView | undefined, today: string): RowLines {
  const age = daysSinceRoast(row.roastDate, today);
  const roast = [row.roastLevel ? ROAST_LABEL[row.roastLevel] : null, age !== null ? `${age} d na branding` : 'Branddatum onbekend'].filter((x): x is string => x !== null);
  const left = [
    stock && stock.remainingG !== null && !stock.low ? `${stock.remainingG} g over` : null,
    row.cups ? `${row.cups} ${row.cups === 1 ? 'kop' : 'koppen'}` : 'Nog niet gezet'
  ].filter((x): x is string => x !== null);
  return { origin: [row.roaster, row.country].filter(Boolean).join(' · ') || 'Herkomst onbekend', roast: roast.join(' · '), stock: left.join(' · '), low: !!stock?.low };
}

/** Eén regel onder een zak op het schap: wat er nog in zit, of zonder zakgrootte hoeveel koppen je ervan zette. */
export function leftLine(stock: StockView | undefined, cups: number): string {
  if (stock && stock.remainingG !== null) return stock.remainingG === 0 ? 'leeg' : stock.low ? `bijna op, ${stock.remainingG} g` : `${stock.remainingG} g over`;
  return cups ? `${cups} ${cups === 1 ? 'kop' : 'koppen'}` : 'nog niet gezet';
}

/** "18 dagen na branding", of null zonder branddatum. */
export const ageText = (days: number | null): string | null => (days === null ? null : days === 0 ? 'vandaag gebrand' : `${days} ${days === 1 ? 'dag' : 'dagen'} na branding`);

/** Weergavenaam van een smaaktag: het wiel heeft groepstags als "Bessen (algemeen)"; op het scherm is "Bessen" genoeg (audit P3-01). */
export const tagLabel = (tag: string): string => tag.replace(/\s*\(algemeen\)\s*$/i, '');

/** De zak in deze lijst met dezelfde naam, los van hoofdletters en spaties (audit P2-06). */
export function sameNameBean<R extends { readonly id: string; readonly name: string }>(rows: readonly R[], name: string, exceptId: string | null): R | null {
  const key = (s: string): string => s.trim().replace(/\s+/g, ' ').toLocaleLowerCase('nl');
  return key(name) === '' ? null : rows.find(r => r.id !== exceptId && key(r.name) === key(name)) ?? null;
}

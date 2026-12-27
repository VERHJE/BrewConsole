import type { JSX } from 'preact';
import type { Recipe } from '../../../../engine3/src/index.ts';
import { clock, nl1, pourLines } from '../../core/brew.ts';
import { finishLines, pourNotes } from '../../core/gieten.ts';
import type { PourRowState } from '../../core/timer.ts';

const STATE_TEXT: Readonly<Record<PourRowState, string>> = { past: 'Klaar: ', now: 'Nu: ', hold: 'Wacht: ', next: 'Straks: ', '': '' };

/** Het hele recept als stappen: vooraf, elke giet met de aanwijzing uit de bron, en wat er na de laatste giet komt. `drained` (logboek): wanneer een giet doorgelopen was. */
export function Stappen({ recipe, prep, finishNote = null, states, drained }: { recipe: Recipe; prep: readonly string[]; finishNote?: string | null; states?: readonly PourRowState[]; drained?: ReadonlyMap<number, number> }): JSX.Element {
  const lines = pourLines(recipe), notes = new Map(pourNotes(recipe).map(n => [n.index, n])), finish = finishLines(recipe);
  return (
    <div class="n-stappen">
      <p class="n-zacht">{nl1(recipe.doseG)} g koffie, {Math.round(recipe.waterG)} g water{recipe.tempC !== null ? `, ${recipe.tempC} °C` : ''}{recipe.grindClick !== null ? `, klik ${recipe.grindClick}` : ''}</p>
      {prep.length > 0 && <><h3>Vooraf</h3><ul class="n-punten">{prep.map(t => <li key={t}>{t}</li>)}</ul></>}
      <h3>Gieten</h3>
      <ol class="n-gieten" aria-label="Gietschema">
        {lines.map((l, i) => {
          const n = notes.get(i), state = states?.[i] ?? '', through = drained?.get(i);
          return (
            <li key={i} class={state || undefined}>
              <span class="n-tijd">{l.at}{l.wait ? '*' : ''}</span>
              <div>
                <p>{state && <span class="sr-only">{STATE_TEXT[state]}</span>}<b>tot {l.to}</b> <span class="n-zacht">{l.add}{l.how ? `, ${l.how}` : ''}</span></p>
                {n?.tip && <p class="n-uitleg">{n.tip}</p>}
                {through !== undefined && <p class="n-uitleg">Doorgelopen op {clock(through)}.</p>}
                {n?.after && <p class="n-uitleg">Daarna: {n.after}</p>}
              </div>
            </li>);
        })}
      </ol>
      {lines.some(l => l.wait) && <p class="n-uitleg">* Begin pas als het bed bijna droog is, ook als dat later is dan de tijd.</p>}
      {finish.length > 0 && <><h3>Na de laatste giet</h3><ul class="n-punten">{finish.map(t => <li key={t}>{t}</li>)}</ul></>}
      {finishNote && <p class="n-uitleg">{finishNote}</p>}
    </div>
  );
}

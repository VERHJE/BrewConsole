import type { ComponentChildren, JSX } from 'preact';

/** Bouwstenen voor de instelschermen (water, timer, back-up en synchroniseren): een vlak met een kop, en een schakelaar. */

export function Panel({ title, sub, children }: { title: string; sub?: string; children: ComponentChildren }): JSX.Element {
  return (
    <section class="panel">
      <div class="phead">
        <h2>{title}</h2>{sub && <p class="meta">{sub}</p>}
      </div>
      {children}
    </section>
  );
}

/** Een aan/uit-regel met een echte checkbox (role=switch), zodat toetsenbord en schermlezer gewoon werken. */
export function Switch({ name, checked, onChange, title, sub }: { name: string; checked: boolean; onChange: (on: boolean) => void; title: string; sub?: string }): JSX.Element {
  return (
    <label class="switchrow">
      <span class="stext"><strong>{title}</strong>{sub && <small>{sub}</small>}</span>
      <input class="switch" type="checkbox" role="switch" name={name} checked={checked} onChange={e => onChange((e.currentTarget as HTMLInputElement).checked)} />
    </label>
  );
}

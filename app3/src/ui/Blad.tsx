import type { ComponentChildren, JSX } from 'preact';
import { useLayoutEffect, useRef } from 'preact/hooks';

/**
 * Een blad dat van onderen inschuift (op de iPad in het midden). Een echte dialog: Escape sluit, de focus blijft binnen en gaat
 * daarna terug naar de knop. Tikken naast het blad sluit ook. Toon het door het te plaatsen, sluit het door het weg te halen.
 */
export function Blad({ title, closeLabel = 'Klaar', onClose, children }: { title: string; closeLabel?: string; onClose: () => void; children: ComponentChildren }): JSX.Element {
  const ref = useRef<HTMLDialogElement>(null);
  const gone = useRef(false);
  useLayoutEffect(() => { // meteen: anders staat er even een dicht blad, en gaat Escape langs het blad heen
    const d = ref.current!;
    gone.current = false;
    if (!d.open) d.showModal();
    // Weggehaald door het scherm zelf: dan is er niets meer te sluiten (en mag dit blad een volgend blad niet dichtdoen).
    return () => { gone.current = true; if (d.open) d.close(); };
  }, []);
  return (
    <dialog ref={ref} class="n-blad" aria-labelledby="blad-h" onClose={() => { if (!gone.current) onClose(); }} onClick={e => { if (e.target === ref.current) ref.current?.close(); }}>
      <div class="n-bladin">
        <div class="n-bladkop"><h2 id="blad-h" class="n-titel">{title}</h2><button class="n-link" type="button" onClick={() => ref.current?.close()}>{closeLabel}</button></div>
        {children}
      </div>
    </dialog>
  );
}

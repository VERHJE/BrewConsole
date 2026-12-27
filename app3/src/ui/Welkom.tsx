import type { JSX } from 'preact';
import { href } from '../core/router.ts';

/** Lijnillustratie: een kop met stoom. */
const CupSteam = (): JSX.Element => (
  <svg viewBox="0 0 120 96" width="120" height="96" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M38 14c-6 8 6 12 0 20M58 8c-6 8 6 12 0 20M78 14c-6 8 6 12 0 20" class="steam" />
    <path d="M24 46h60v18a24 24 0 0 1-24 24h-12a24 24 0 0 1-24-24z" />
    <path d="M84 52h6a10 10 0 0 1 0 20h-8" />
    <path d="M14 92h80" />
  </svg>
);

export function Welkom({ onSkip }: { onSkip: () => void }): JSX.Element {
  return (
    <section class="welkom">
      <div class="welkom-art"><CupSteam /></div>
      <h1>Welkom bij Brew Console</h1>
      <p class="welkom-lead">Je zet koffie stap voor stap, met een timer, en de app leert van wat je proeft.</p>
      <ol class="welkom-steps">
        <li><span class="welkom-n" aria-hidden="true">1</span><div><strong>Voeg een zak toe</strong><span>Plak de tekst van de zak of een webshoppagina, of scan de QR-code.</span></div></li>
        <li><span class="welkom-n" aria-hidden="true">2</span><div><strong>Zet een kop</strong><span>Je krijgt een recept voor jouw zak en een timer die je door het zetsel leidt.</span></div></li>
        <li><span class="welkom-n" aria-hidden="true">3</span><div><strong>Proef en waardeer</strong><span>Daarmee wordt het advies van de volgende kop beter.</span></div></li>
      </ol>
      <p><a class="btn primary" href={href('zakken', 'nieuw')}>Voeg je eerste zak toe</a></p>
      <p><button class="btn" type="button" onClick={onSkip}>Zonder zak beginnen</button></p>
      <div class="welkom-backup">
        <strong>Heb je al een back-up?</strong>
        <p class="meta">Bijvoorbeeld van een ander toestel. Je zakken en koppen komen dan mee.</p>
        <a class="btn" href={href('meer', 'gegevens')}>Back-up inlezen</a>
      </div>
      <p class="meta">Alles blijft op je toestel. Er wordt niets verstuurd tenzij je zelf synchronisatie aanzet.</p>
    </section>
  );
}

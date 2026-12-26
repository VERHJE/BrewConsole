// De kalenderdag op dit toestel. Tot 26 dec 2026 rekende de app dagen in UTC (review 26 dec 2026, punt 11): tussen middernacht en
// één uur ('s zomers twee uur) was het voor de app dan nog gisteren, en stond een zak een dag te jong. Zuiver: de klok komt van buiten.

/** De dag van dit tijdstip in de tijdzone van het toestel, als 'jjjj-mm-dd'. */
export function localDay(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getFullYear()).padStart(4, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

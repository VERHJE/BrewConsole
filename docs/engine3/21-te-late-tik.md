# 21 · Te laat getikt (review 6 dec 2026, stap 3)

Code: `engine3/src/state.ts` (`endTiming`), `engine3/src/grind.ts` (`tailObservationsOf`, `fitGrind`), `engine3/src/data/grinder.ts` (`GRIND_ROBUST`) · app: `app3/src/core/timer.ts`, `app3/src/core/cues.ts`, `app3/src/core/voorspelling.ts`, `app3/src/ui/eindtijd.tsx`, `Timer.tsx`, `Logboek.tsx`, `Proeven.tsx` · tests: `engine3/test/grind.test.ts`, `app3/test/eindtijd.test.ts`, `app3/test/cues.test.ts`, `app3/test/te-laat.ui.test.mjs` · meetopstelling: `engine3/eval/grind-sim.ts` · contract `e3-contract-1.8`

## Waarom

Antwoord van Jelle (6 dec) op de vraag waarom er maar 3 koppen in een week in het logboek stonden:
- Jelle was een paar dagen niet thuis.
- Een aantal keren was het zetten goed, maar was de tik op "klaar" te laat. De timer liep dus veel te lang door.

In de export van 6 dec zag dat er zo uit:
- Een kop die na 4:35 met Stop was afgebroken. De verwachte eindtijd was 3:06–4:12.
- 2 koppen die gestart maar nooit afgerond zijn.

Zulke koppen tellen nergens mee: je kunt ze niet proeven, de molen leert er niet van, en ze tellen niet in een proef om en om.

Een te late tik die wél wordt opgeslagen, trekt de molen scheef. Nagerekend op de eigen koppen (41 waarnemingen; de laatste zak heeft 11 koppen):

| Eén kop te laat getikt | Verwachte doorloop daarna |
|---|---|
| 60 s | van 140 naar 150 s, +7 % (ongeveer 0,65 klik grover) |
| 120 s | +13 % |
| 180 s | +18 % |

Eén klik is ongeveer −11 % doorloop. In de opgeslagen koppen kwam dit nauwelijks voor: één kop eindigde ruim 3 minuten na de verwachting. De grootste schade was dus dat koppen verdwenen.

## Wat er is gebouwd

1. **Een seintje bij de verwachte eindtijd.**
   - Na de laatste giet klinkt een seintje (`check`) als de verwachte eindtijd begint, met de tekst "Verwacht klaar tussen … en …: kijk of het bed droog is".
   - Als die tijd voorbij is, klinkt er nog één, met "Later dan verwacht. Is het bed al droog? Tik dan op “Alles doorgelopen”."
   - Op de iPhone alleen met geluid, want Safari kan niet trillen. Het scherm blijft tijdens het zetten al aan (wake lock).
2. **De vraag na een late tik.**
   - Tik je "Alles doorgelopen" meer dan 15 s na de bovenkant van de verwachte eindtijd (`LATE_TAP_MARGIN_SEC`, gekozen, geen meting), dan vraagt de timer: "Was hij echt pas toen klaar, of tikte je later?"
   - Je kiest "Ja, toen pas klaar", "Eerder, ik tikte te laat" (met een geschatte tijd) of "Weet ik niet".
   - De vraag komt alleen bij een echte band (onder- en bovenkant verschillen) en een getikte eindtijd.
3. **Stop na de laatste giet.**
   - Je kiest tussen "Gelukt, ik tikte te laat", "Echt stoppen (telt niet mee)" en "Verder met de timer".
   - Bij "Gelukt" geef je een geschatte tijd op of kies je "Weet ik niet". De kop wordt dan afgerond en je kunt hem proeven.
   - Vóór de laatste giet blijft Stop zoals het was.
4. **Gestopte koppen in het logboek.**
   - Bovenaan staat "Gestopt, maar misschien wel gezet": koppen van de laatste 14 dagen die met Stop zijn afgebroken nadat ze minstens een minuut liepen.
   - Een gestopte kop heeft een eigen pagina met "Toch afronden en proeven" (met een tijd) of "Tijd weet ik niet, toch proeven".
   - Na Stop wijst de timer ernaar.
5. **De molen minder gevoelig voor een uitschieter.** Zie de meetopstelling hieronder.

**Wat er overal te zien is:**
- Een geschatte eindtijd staat er als "~3:30" en "klaar na (geschat)".
- Een onbekende eindtijd staat er niet.
- In de timer en het logboek staat dan: "Te laat getikt; … De molen leert hier niet van."
- "Klopte de verwachte eindtijd?" (Meer → Molen) telt zulke koppen niet mee.

## Contract `e3-contract-1.8` (alleen uitgebreid)

`brew.timer` kent drie nieuwe soorten tik:

| Tik | Betekenis | `tSec` |
|---|---|---|
| `end_confirmed` | de getikte eindtijd klopt | de getikte tijd |
| `end_estimated` | te laat getikt | de geschatte echte eindtijd; die wordt `endSec` |
| `end_unknown` | te laat getikt, echte eindtijd onbekend | de getikte tijd |

- De laatste van de drie wint. `CupFacts.endTiming` is `'confirmed'`, `'estimated'`, `'unknown'` of `null`.
- Bij geschat of onbekend leert de molen niet van de kop (`tailObservationsOf`).
- "Toch afronden" (`completeLate`) zet sinds deze stap ook `end_estimated`.
- **Waarom een timer-tik en niet `brew.actuals`?**
  - `validateEvent` controleert het soort tik niet, en de app en de engine slaan onbekende soorten over. Oudere versies en de sync-worker laten de tikken dus door.
  - Bij `brew.actuals` wint de laatste in zijn geheel. Een latere aanpassing van "Wat heb je echt gebruikt?" (ook vanaf een ouder toestel) zou de markering dan kunnen wissen.

## Meetopstelling: een uitschieter telt minder zwaar

**Nieuwe werelden in `grind-sim.ts`:**
- 15 % van de koppen te laat getikt, 30–120 s.
- 30 % van de koppen te laat getikt, 30–180 s.

Het model ziet de getikte tijd. "Op tijd" en "dichtbij het doel" gaan over de echte tijd. Hoeveel en hoe laat er getikt wordt, is een aanname, geen meting.

**Weging (`GRIND_ROBUST`):**
- Een kop die meer dan K keer de ruis trager is dan het model verwacht, telt minder zwaar: gewicht K / afwijking (Huber).
- De weging werkt aan één kant, want een te late tik maakt de tijd alleen langer.
- Het model wordt daarna 2 keer opnieuw gepast.

60 herhalingen. In elke cel staat: dichtbij het doel (±20 s van 3:30) / gemiddelde klikstap.

| Wereld | Zonder weging | K 1,5 | **K 2 (gekozen)** | K 2,5 | K 2, twee kanten |
|---|---|---|---|---|---|
| basis | 92,0 / 0,04 | 91,8 / 0,04 | 92,0 / 0,04 | 92,0 / 0,04 | 92,0 / 0,04 |
| zakken verschillen veel | 86,7 / 0,13 | 86,1 / 0,13 | 86,5 / 0,13 | 86,7 / 0,13 | 86,5 / 0,13 |
| veel ruis | 83,2 / 0,07 | 83,1 / 0,07 | 83,3 / 0,07 | 83,4 / 0,07 | 83,3 / 0,07 |
| 15 % te laat getikt | 83,3 / 0,18 | 88,0 / 0,16 | 86,9 / 0,17 | 86,4 / 0,18 | 86,0 / 0,18 |
| 30 % te laat getikt | 66,6 / 0,30 | 82,4 / 0,26 | 79,8 / 0,26 | 77,4 / 0,27 | 75,6 / 0,31 |

- In de andere werelden (trager, sneller, flauw en steil klikeffect, drift) is het verschil overal 0,2 punt of minder.
- "Op tijd" (2:50–4:10) is in alle werelden 97,8 % of hoger, met en zonder weging.

**Waarom K 2?** De voorwaarde was dat de schone werelden niet slechter worden.
- K 2,5 is in geen enkele schone wereld slechter, maar helpt minder bij te late tikken: −0,5 en −2,4 punt ten opzichte van K 2.
- K 2 kost hooguit 0,2 punt, in één schone wereld (zakken verschillen veel). Dat valt binnen de ruis van 60 herhalingen.
- K 1,5 helpt het meest, maar kost in de schone werelden tot 0,6 punt.

**Op de eigen koppen:**
- 1 van de 41 koppen valt boven de grens.
- De voorspelling voor de laatste zak blijft 140 s.
- Een kop die 120 s te laat getikt is, verschuift de voorspelling met +10 % in plaats van +13 %; bij 180 s +10 % in plaats van +18 %.
- Een tik van een minuut te laat vangt de weging niet (+7 %). Daarvoor is de vraag in de timer.

**Poorten in `grind.test.ts`:**
- In de werelden met te late tikken is de weging minstens 2 punten beter dichtbij het doel.
- In de schone werelden verandert er niet meer dan 1 punt.
- De klikstap mag in de werelden met te late tikken tot 0,35 (in de andere werelden blijft de grens 0,15). Het model ziet daar echt tragere koppen, dus de klik beweegt meer.
- Modelversie: `e3-grind-0.2`.

## Hoe meten in de praktijk

Na 2 tot 3 weken een export:
- het aantal gestopte koppen;
- het aantal koppen met een geschatte of onbekende eindtijd;
- hoe vaak de vraag na een late tik kwam;
- het aandeel binnen de verwachting in "Klopte de verwachte eindtijd?".

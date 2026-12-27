# 14 · Techniekkeuze

> **Sinds 27 dec 2026** kiest de app op de V60 uit een lijst per soort koffie, en daarna op je eigen sterren. Een afwijking van Kasuya hoeft dus geen proef meer te winnen. De lijst, de bronnen en de metingen staan in [24-koppeling-boon-en-recept.md](24-koppeling-boon-en-recept.md). Dit document beschrijft de keuze zelf. De versie met alleen proeven staat in de geschiedenis van dit bestand.

Code: `engine3/src/technique.ts` (versie `e3-technique-0.2`) · data: `engine3/src/data/selection-rules.ts` · leren van sterren: `engine3/src/taste-model.ts` · tests: `engine3/test/technique.test.ts` · meetopstelling: `engine3/eval/technique-sim.ts`

`chooseTechnique(feiten, { beanId, method, cupG, technique, feedback })` geeft de techniek die nu gezet wordt, het aandeel van de eerste Kasuya-giet, de reden (`reasons`) en, alleen op de Chemex, hooguit één proefkandidaat. Welke recepten bij een zak passen, geeft `techniqueOrderFor`.

## Volgorde van de keuze

1. Zelf gekozen techniek (`user`).
2. Je laatste beslissende proef met deze zak (`won_trial`).
3. Vergelijkbare zakken: zelfde proces, zelfde brandingklasse (licht, medium, donker) en minstens één gedeelde smaakcategorie. Twee netto gewonnen proeven maken een techniek de standaard (`similar_wins`).
4. **V60:** kop 1 en 2 uit de lijst (`order`), daarna je sterren (`stars`).
5. **Chemex:** het recept van de portie (`rule_direct`), met een proef om en om tegen een ander Chemex-recept na 2 geproefde koppen.

Loopt er een proef om en om met de zak, dan bepaalt die het recept (doc 20).

De eerste giet van Kasuya staat los van de keuze: 0,667 bij natural of honey met fruit, 0,333 bij chocolade en karamel (`KASUYA_SHARE_RULES`), en een gekozen doel gaat daarboven.

## Wat de regels zien

| Regel | Kijkt naar |
|---|---|
| methode, proces, bijzondere bewerking, branding | de boonvelden in het logboek |
| smaakcategorie | de tags van de zaknotities (via het smaakwiel) |
| terugkerend zuur of hol | minstens 2 van de laatste 4 geproefde koppen van de zak met scherpe zuurgraad of een holle afdronk |
| droge afdronk | minstens 2 van de laatste 4 koppen met een droge afdronk |
| ongelijk doorlopen | niet af te leiden uit het logboek; de app geeft het mee als `feedback: ['uneven_drain']` |
| maat van de kop | `cupG` |

## Afspraken

- **Alleen techniek met een bronschema.** Osmotic Flow heeft geen gietschema en wordt nooit gekozen.
- **Alleen wat bij de brewer en de kop past.** Een Chemex-recept komt nooit op de V60. Hoffmann voor één kop kiest de app niet boven 320 g, en een recept met een giet die niet in één keer in de V60 past ook niet.
- **Chemex:** een proef pas na 2 geproefde koppen met het startrecept, nooit twee tegelijk, en niet in de twee koppen na een proef. Elke geprobeerde variant telt, ook bij gelijkspel.
- **Een reden bij elke keuze.** De codes zijn `technique.user_choice`, `won_trial`, `similar_wins`, `no_bag`, `order_first`, `order_next`, `stars_best`, `stars_compare` en `rule_direct`.

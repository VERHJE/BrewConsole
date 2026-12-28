# 13 · Tijd en molen (bouwstap 4)

> **Sinds 6 dec 2026 (contract 1.8, `e3-grind-0.2`):** een kop waarvan je zegt dat je te laat tikte, telt niet mee, en een kop die veel trager is dan het model verwacht, telt minder zwaar. Zie [21-te-late-tik.md](21-te-late-tik.md).

Code: `engine3/src/grind.ts`, `engine3/src/data/grinder.ts` · tests: `engine3/test/grind.test.ts` · meetopstelling: `engine3/eval/grind-sim.ts` (uitvoer `engine3/eval/e3-grind-200.json`)

`grindPlan(feiten, { method, technique, beanId, waterG, lastPourAtSec, targetEnd, currentClick })` voorspelt de doorloop na de laatste giet en het einde (met band), geeft de kans dat het einde in de gewenste band valt en adviseert zo nodig een andere klik (hooguit 4 klikken per keer, binnen het bereik van de molen).

## Model

`ln(doorloop na de laatste giet) = techniek + κ·(klik − 16) + λ·ln(water/300) + zak + ruis`

Een Bayesiaanse lineaire regressie met bekende ruis: geen sampling, geen toeval.

| Term | Prior | Herkomst |
|---|---|---|
| techniek (eigen niveau) | ln 78 s, ±0,25 bij Kasuya, ±0,5 anders | molenmodel uit punt 4 (78 s bij klik 16) |
| κ, klikeffect | −11 % per klik grover (×0,886), ±0,04 | natuurkundige verwachting uit punt 4 |
| λ, hoeveelheid | 0, ±0,5 | geen bron; de bronnen houden voor 15/20/30 g ~3:30 aan |
| zak | 0, ±0,25 | gemeten op Jelles eigen koppen (28 nov 2026): zakken verschillen ongeveer ±23 %; met ±0,12 (de eerdere aanname, vergelijkbaar met Engine 2) viel 66 % binnen de 80 %-band, met ±0,25 77 % |
| ruis per zetsel | 0,167 | molenmodel uit punt 4 |

- Een zetsel van 30 zetsels geleden telt half (zoals bij sterkte).
- Het klikeffect kan niet positief worden: een grovere maling maakt het doorlopen niet trager. Wijst de data die kant op, dan geldt het effect als nul.
- Wat gemeten wordt: de 'erdoor'-tik van de laatste giet, anders 'bed droog', min het geplande moment van de laatste giet. Bij Kasuya wacht die giet soms op het doorlopen; die wachttijd zit dan in de ruis. Afgebroken zetsels, zetsels zonder klik en tijden buiten 5–900 s tellen niet.

## Het verschil met Engine 2

Engine 2 leert het effect van een klik pas na 6 zetsels met minstens twee standen (elk 2×) en past de klik niet zelf aan. Engine 3 begint met de natuurkundige verwachting vanaf de eerste kop en laat de data die bijstellen. Een nieuwe zak leert zijn afwijking binnen een paar koppen. Ook de gelogde 'erdoor'-tikken worden gebruikt zodra ze er zijn.

## Advies

- **Doel:** het midden van de gewenste band (Kasuya: 3:30, band 2:50–4:10 volgens Gota). Sinds 27 dec 2026 schuift dat doel met de hoeveelheid (Hoffmann), met helder en fris en met je sterren (doc 25).
- **Stapgrootte:** 1 klik zolang er voor deze techniek nog geen doorlooptijd is gelogd, daarna 2, 3 en hooguit 4 klikken. De natuurkundige verwachting is een beginpunt, geen bewijs.
- **Laat de klik met rust** zolang de kans op 'in de band' minstens 80 % is én het verwachte einde binnen 20 s van het doel ligt.
- **Anders** de klik (±4) waarvan het verwachte einde het dichtst bij het doel ligt, mits dat het einde minstens 8 s dichter brengt of de kans met minstens 10 punten verhoogt.
- **De melding "Het einde wijkt af van het doel …"** komt alleen als er geen betere klik is én het verwachte einde buiten de band en meer dan 20 s van het doel ligt (sinds 26 dec 2026). Een doel van één tijdstip (Hoffmann, 3:30) heeft geen band. De kans "in de band" is daar altijd 0, en de melding kwam dus ook bij een verwacht einde van precies 3:30.
- **Huidige klik (V60, sinds 26 dec 2026, `e3-grind-0.3`):** de geplande, anders de laatste kop met deze techniek van deze zak, anders de laatste met deze techniek van een andere zak. Wat er door een maalproef bij kwam, gaat er eerst af (doc 20). Zonder gegevens 16.
- **Een techniek zonder eigen koppen** begint op de klik waarbij het model het einde het dichtst bij het doel verwacht, hooguit 2 klikken buiten de klikken waarop al gezet is. Die 2 is een aanname; zonder grens was de uitkomst in de simulatie gelijk.
- **Waarom:** eerst telde de laatste kop van de zak, met welke techniek ook. Na een reeks Hoffmann op klik 8 begon Kasuya op klik 12, terwijl de eigen Kasuya-koppen op 15 tot 17 stonden.
- **Op het scherm:** staat de molen door zo'n wissel anders dan bij de vorige kop, dan is "Zet de molen op klik 15 (vorige kop: 8)" de eerste regel onder "Voor je begint", ook in de timer.

### Gemeten: de klik na een wissel van techniek (26 dec 2026)

`node engine3/eval/switch-sim.ts 60`: 5 zakken × 10 koppen, vijf technieken, 60 herhalingen per wereld. Hoeveel technieken verschillen en hoe vaak er gewisseld wordt, zijn aannames. Sinds de doeltijd van Hoffmann bij de hoeveelheid past (27 dec 2026) is de nieuwe regel in de basiswereld 23 s na een wissel en 17 s over alle koppen; de verhouding tot de oude regel is gelijk gebleven.

| Wereld | Naast het doel na een wissel: was → is | Binnen 20 s na een wissel | Alle koppen |
|---|---|---|---|
| basis | 39 → 24 s | 39 → 60 % | 24 → 19 s |
| technieken lijken op elkaar | 35 → 20 s | 42 → 64 % | 22 → 17 s |
| technieken verschillen veel | 49 → 32 s | 35 → 52 % | 29 → 23 s |
| zelden wisselen | 47 → 28 s | 36 → 57 % | 22 → 18 s |
| flauw klikeffect (−7 %) | 40 → 27 s | 37 → 52 % | 28 → 23 s |
| steil klikeffect (−16 %) | 37 → 25 s | 44 → 60 % | 22 → 18 s |

**Op de eigen koppen is het verschil nog niet te zien.** In het logboek zitten 6 wissels van techniek op de V60. Achteraf berekend met alle koppen ligt de oude regel daar gemiddeld 51 s naast het doel en de nieuwe 50 s. Eén wissel (naar een techniek zonder eigen koppen) wordt slechter: 22 → 64 s. Teruggaan naar een techniek met eigen koppen op een andere klik, waar de regel vooral voor bedoeld is, kwam bijna niet voor.

## De molen (Timemore Chestnut C3S Pro)

Zie `engine3/src/data/grinder.ts`. De bronnen die je noemde en wat ze zeggen:

| Bron | Wat erin staat |
|---|---|
| [BrewTuner](https://brewtuner.io/grinders/timemore-c3s-pro) | V60 18 klikken, bereik 14–22; Chemex 24 (20–28); AeroPress 16 (13–20). 38 mm conisch, S2C 660. Geen micron per klik. De FAQ noemt 11–14 klikken als begin (tegenspraak op dezelfde pagina). |
| [Beean](https://beeancoffee.com/grinder-setting-converter/) | De converter bevat de C3S Pro, maar toont zonder te rekenen geen micron per klik. |
| Andere bronnen | The Basic Barista: V60 11–18 klikken, 83 micron per klik; Slow Pour Supply: 83 micron per klik; Balance Journal: 20 micron per klik. |

De bronnen spreken elkaar tegen over de grootte van een klik (83 tegen 20 micron). Daarom rekent de engine niet met microns. Hij gebruikt de bronnen alleen als richtlijn: het advies blijft binnen klik 8–25 (de V60-bereiken uit beide bronnen, 11–22, met 3 klikken marge; een aanname) en leert het effect van een klik uit jouw zetsels.

## Wat de eigen data nu zegt

Op de back-up (aantallen): 17 zetsels met 'bed droog' en klik. Gemiddelde doorloop na de laatste giet 73 s bij klik 16 (n = 10) en 79 s bij klik 17 (n = 7); de spreiding van ln(doorloop) is 0,23 over 240, 300 en 350 g water. Het klikeffect is daarin nog niet los te zien, omdat er maar twee naburige standen zijn. De proeven uit het meetplan (07) maken dat zichtbaar: 3 klikken verschil, 5 koppen per stand.

## Meetopstelling

Bijgewerkt op 28 nov 2026, na de bredere spreiding tussen zakken (±0,25, zie de tabel met aannames). Acht werelden (200 herhalingen, 8 zakken × 10 koppen, Kasuya: laatste giet op 160 s, band 170–250 s, doel 210 s). Vier strategieën: een vaste klik 16, 'zelf één klik bijsturen' (een klik grover als het te laat is, fijner als het te vroeg is), Engine 3, en een orakel dat de molen kent. De werelden testen ook wat er gebeurt als de aanname fout is: trager of sneller dan gedacht, een flauwer of steiler klikeffect, zakken die veel verschillen, veel ruis en drift.

| Wereld | Strategie | Op tijd | Dichtbij doel (±20 s) | Koppen tot eerste op tijd | Op tijd, 2e helft | Klikstap |
|---|---|---|---|---|---|---|
| basis | vaste klik 16 | 77 % | 29 % | 1.4 | 77 % | 0.00 |
| basis | één klik bijsturen (zelf doen) | 96 % | 75 % | 1.1 | 97 % | 0.04 |
| basis | Engine 3 (tijd en molen) | 99 % | 91 % | 1.0 | 100 % | 0.05 |
| basis | orakel (kent de molen) | 100 % | 98 % | 1.0 | 100 % | 0.00 |
| trager dan gedacht | vaste klik 16 | 15 % | 1 % | 6.4 | 15 % | 0.00 |
| trager dan gedacht | één klik bijsturen (zelf doen) | 93 % | 71 % | 1.3 | 96 % | 0.08 |
| trager dan gedacht | Engine 3 (tijd en molen) | 99 % | 90 % | 1.1 | 100 % | 0.09 |
| trager dan gedacht | orakel (kent de molen) | 100 % | 98 % | 1.0 | 100 % | 0.00 |
| sneller dan gedacht | vaste klik 16 | 99 % | 89 % | 1.0 | 99 % | 0.00 |
| sneller dan gedacht | één klik bijsturen (zelf doen) | 99 % | 91 % | 1.0 | 99 % | 0.01 |
| sneller dan gedacht | Engine 3 (tijd en molen) | 100 % | 96 % | 1.0 | 100 % | 0.01 |
| sneller dan gedacht | orakel (kent de molen) | 100 % | 98 % | 1.0 | 100 % | 0.00 |
| flauw klikeffect (−7 %) | vaste klik 16 | 77 % | 29 % | 1.4 | 77 % | 0.00 |
| flauw klikeffect (−7 %) | één klik bijsturen (zelf doen) | 95 % | 68 % | 1.1 | 96 % | 0.05 |
| flauw klikeffect (−7 %) | Engine 3 (tijd en molen) | 99 % | 89 % | 1.0 | 99 % | 0.07 |
| flauw klikeffect (−7 %) | orakel (kent de molen) | 100 % | 98 % | 1.0 | 100 % | 0.00 |
| steil klikeffect (−16 %) | vaste klik 16 | 77 % | 29 % | 1.4 | 77 % | 0.00 |
| steil klikeffect (−16 %) | één klik bijsturen (zelf doen) | 97 % | 80 % | 1.1 | 98 % | 0.03 |
| steil klikeffect (−16 %) | Engine 3 (tijd en molen) | 99 % | 90 % | 1.0 | 100 % | 0.05 |
| steil klikeffect (−16 %) | orakel (kent de molen) | 100 % | 97 % | 1.0 | 100 % | 0.00 |
| zakken verschillen veel | vaste klik 16 | 68 % | 36 % | 2.3 | 68 % | 0.00 |
| zakken verschillen veel | één klik bijsturen (zelf doen) | 95 % | 73 % | 1.2 | 97 % | 0.06 |
| zakken verschillen veel | Engine 3 (tijd en molen) | 99 % | 86 % | 1.1 | 99 % | 0.13 |
| zakken verschillen veel | orakel (kent de molen) | 100 % | 97 % | 1.0 | 100 % | 0.00 |
| veel ruis | vaste klik 16 | 70 % | 34 % | 1.5 | 70 % | 0.00 |
| veel ruis | één klik bijsturen (zelf doen) | 95 % | 78 % | 1.1 | 96 % | 0.05 |
| veel ruis | Engine 3 (tijd en molen) | 98 % | 83 % | 1.0 | 98 % | 0.08 |
| veel ruis | orakel (kent de molen) | 99 % | 89 % | 1.0 | 99 % | 0.00 |
| drift (−0,4 % per kop) | vaste klik 16 | 92 % | 59 % | 1.1 | 92 % | 0.00 |
| drift (−0,4 % per kop) | één klik bijsturen (zelf doen) | 98 % | 83 % | 1.1 | 98 % | 0.03 |
| drift (−0,4 % per kop) | Engine 3 (tijd en molen) | 100 % | 91 % | 1.0 | 100 % | 0.05 |
| drift (−0,4 % per kop) | orakel (kent de molen) | 100 % | 98 % | 1.0 | 100 % | 0.03 |

## Poort

- **Op tijd:** Engine 3 haalt in alle werelden minstens 97 % (de eis in de test is 95 %) en is nergens slechter dan een vaste klik.
- **Rust:** de klik verandert gemiddeld minder dan 0,15 klik tussen twee koppen van dezelfde zak (de eis in de test). Tot 28 nov was dat overal onder de 0,1; met de bredere spreiding tussen zakken wordt een nieuwe zak sneller bijgesteld, en bij zakken die veel verschillen is het 0,13.
- **Eerlijke kanttekening:** 'dichtbij het doel' ligt bij Engine 3 tussen 83 en 96 %, tegen 98 % voor het orakel. Door de kleine eerste stappen duurt het iets langer voordat een afwijkende molen is bijgesteld.
- **Aandachtspunt:** deze werelden volgen het molenmodel uit punt 4; dat is nog niet met jouw tikken getoetst. De proeven uit het meetplan moeten dat doen.

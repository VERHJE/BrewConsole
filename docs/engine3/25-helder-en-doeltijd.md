# 25 · Helder en fris bij elk recept, en een doeltijd die bij je kop past

27 december 2026. Code: `engine3/src/data/goal.ts` (het doel), `engine3/src/recipe.ts` (`sourceEnd`, `aimEnd`), `engine3/src/taste-time.ts` (leren van sterren), `engine3/src/engine.ts` (samenstellen). Tests: `engine3/test/aim.test.ts`. Meting: `engine3/eval/time-sim.ts`. Contract `e3-contract-1.10`, engine `e3-2026.2`.

## Waarom

- **Het doel helder en fris deed alleen iets bij Kasuya.** Daar maakt het de eerste giet groter. Sinds de app vaker een ander recept kiest (doc 24), had het doel dus meestal geen effect.
- **De molen stuurde bij elke kopmaat naar dezelfde tijd.** Bij Hoffmann Ultimate was dat 3:30, de tijd die hij bij 500 g water noemt. Bij een kop van 320 g (ongeveer 357 g water) moest de molen daarvoor fijner malen. In het logboek van Jelle eindigde dat op klik 8, de fijnste klik die de app adviseert.
- **Het hoort bij elkaar.** Grover malen voor meer fruit heeft geen zin als de molen daarna terugstuurt naar de oude tijd.

## 1. Helder en fris

Geldt voor elk recept op de V60 en de Chemex, behalve Kasuya.

| | Gewoon | Helder en fris |
|---|---|---|
| Extractie waar de app mee rekent | 20 % | 19 % |
| Koffie bij 320 g in de kop (Hoffmann, zonder eigen koppen) | 21,7 g | 22,8 g |
| Maling | klik x | klik x + 1 |
| Doorloop na de laatste giet | — | 11 % korter (wat een klik doet) |
| Sterkte en hoeveelheid in de kop | — | gelijk |

**Bron.** Batali, Ristenpart en Guinard (2020) lieten een getraind panel filterkoffie proeven bij verschillende sterkte en extractie. Zuur, citrus en bessen namen toe bij een lagere extractie, en ook bij een sterkere kop [1]. Daarom blijft de sterkte gelijk en wordt de kop niet slapper gemaakt. Bitter hing in dit onderzoek alleen aantoonbaar van de sterkte af; dat zo'n kop minder bitter wordt, zegt de app dus niet. Sterkte telde zwaarder dan extractie. Het ging om één soort koffie uit een filterapparaat, niet om een V60.

**Aannames.** De richting komt uit het onderzoek, de hoeveelheid niet: 19 % en één klik zijn een voorzichtige keuze. Zonder refractometer is niet te meten of het precies 19 % wordt.

**Kasuya** heeft een eigen knop uit de bron (een grotere eerste giet geeft een frissere kop) en is al grof gemalen. Daar komt dit niet bovenop.

**Rond en vol** en **gebalanceerd** veranderen niet.

### Hoe het klopt blijft

- Een kop krijgt in het logboek `lowerExtraction: true` in het recept. Oudere koppen en gewone recepten hebben het veld niet.
- **Sterkte:** zo'n kop telt met zijn eigen extractie. "Precies goed" verandert de dosis dus niet, ook niet als je daarna weer een gewoon recept zet.
- **Molen:** wissel je van doel, dan gaat de klik er één keer bij of één keer af. Zet je steeds met hetzelfde doel, dan loopt de klik niet door (test met twaalf koppen bij elk V60-recept).
- **Chemex:** daar hangt de klik ook van de dosis af. De extra koffie telt daarvoor niet mee, anders kwamen er twee klikken bij.
- **Past de extra koffie niet in de brewer** (April en Hedrick vanaf 410 g in de kop, Wendelboe vanaf 420 g; gerekend zonder eigen koppen), dan krijg je het gewone recept.
- **Tijdens een proef om en om** blijft alles zoals bij kop 1.

## 2. De doeltijd

### Naar de hoeveelheid: alleen bij Hoffmann

Hoffmann geeft bij Hario USA twee V60-recepten: 3:00 bij 250 g water [2] en 3:30 bij 500 g [3]. De app trekt daar een rechte lijn tussen, voor allebei zijn recepten, en gaat er niet buiten. Bij 357 g is dat 3:13.

Dat de tijd recht doorloopt is een aanname. Een berekening met gelijke maling (water zakt door een bed dat dikker wordt met de dosis) geeft bij 356 g 3:14. De andere recepten schuiven in die berekening bij 356 g hooguit 14 s tegenover de tijd bij hun eigen hoeveelheid, meestal minder dan een klik doet:

| Recept | Bron | Berekend bij 280 g | Berekend bij 356 g |
|---|---|---|---|
| Hoffmann Ultimate | 3:30 bij 500 g | 3:03 | 3:14 |
| Hoffmann (1 kop) | 3:00 bij 250 g | 3:04 | 3:12 |
| Gagné | 2:30–3:30 bij 352 g | 2:49 | 3:00 |
| Wendelboe | 3:00–3:30 bij 500 g | 2:49 | 2:59 |
| April | 3:20–3:30 bij 300 g | 3:23 | 3:30 |
| Hedrick | 2:00–2:30 bij 225 g | 2:21 | 2:29 |
| Rao | 4:00–4:30 bij 330 g | 4:04 | 4:20 |

Voor Wendelboe is het verschil wel groter, maar daar blijft de brontijd staan: zijn gids zegt juist dat je bij een kleinere hoeveelheid fijner maalt. Philocoffea houdt bij Kasuya voor 15, 20 en 30 g ongeveer 3:30 aan.

### Naar je sterren: per recept

Vanaf vijf koppen met sterren en een kloppende eindtijd kijkt de app bij welke doorloop jij een recept lekker vindt.

1. **Begin** tussen de tijd van de maker en je geslaagde koppen (4 sterren of meer) in. Bij acht geslaagde koppen is dat halverwege.
2. **Bijsturen** met de verschillen tussen je koppen: waren de langere ook lekkerder?
3. **Grens:** hooguit 25 % van de doorloop na de laatste giet, ongeveer twee klikken. Minder dan 3 % telt niet. Bij Kasuya blijft de bewaking van 2:50 tot 4:10 staan.

Een te late tik telt niet mee. Heb je met een zak een maalproef gewonnen, dan geldt die voorkeur en schuift de tijd voor die zak niet ook nog eens.

**Gemeten** (300 herhalingen, 60 koppen waarvan 45 % met sterren). Het verlies is wat je gemiddeld per kop aan sterren mist doordat de tijd niet die van jou is.

| Wereld | Tijd van de maker | Tijd uit je sterren |
|---|---|---|
| de maker heeft gelijk | 0,100 | 0,104 |
| de maker heeft gelijk, sterren wisselvallig | 0,100 | 0,108 |
| liever 16 % langer | 0,167 | 0,138 |
| liever 35 % langer | 0,369 | 0,240 |
| liever 26 % korter, tijd telt weinig | 0,123 | 0,105 |
| ieder zijn smaak (±20 %) | 0,228 | 0,169 |
| tijd maakt niets uit | 0,000 | 0,000 |

De winst is het grootst als je smaak ver van de maker ligt. Heeft de maker gelijk, dan kost het minder dan 0,01 ster per kop. Andere varianten (alleen verschillen, alleen geslaagde koppen, een ruimere beginverwachting) waren slechter of kostten meer als de maker gelijk heeft.

## Op de eigen koppen van Jelle

Teruggespeeld op 41 V60-koppen met Kasuya en Hoffmann Ultimate, met doel helder en fris:

- **Hoffmann Ultimate** (17 koppen): gemiddeld klik 11,3 in plaats van 9,3, en 1 g koffie meer. De doeltijd wordt gemiddeld 3:00 in plaats van 3:30.
- **Kasuya** (24 koppen): de tien koppen met 4 sterren of meer eindigden gemiddeld op 4:09. De doeltijd is nu 3:44 in plaats van 3:30. Gemiddeld komt het advies 0,9 klik dichter bij wat Jelle zelf op de molen zette.
- Het advies draaide minder vaak van richting: 2 in plaats van 5 keer.

**Wat dit niet bewijst:** of de koppen lekkerder worden. Dat kan alleen blijken uit nieuwe koppen met sterren. De terugspeling laat alleen zien wat het advies geweest zou zijn.

## In de app

- **Aanpassen, Doel:** onder de keuze staat wat het met dit recept doet.
- **Waarom?:** de doeltijd met de reden (hoeveelheid, doel, sterren), en hoeveel koffie het doel scheelt.
- **Stappen:** noemt de bron een andere tijd dan waar de molen naartoe stuurt, dan staat dat erbij.
- Verwachte tijden staan als minuten en seconden (3:14) in plaats van seconden (194 s).

## Contract `e3-contract-1.10` (alleen uitgebreid)

- `Recipe.lowerExtraction?: true`.
- `Advice.uncertainty.endAim?: { sec, sourceSec, by }`, met `by` uit `size`, `goal` en `stars`. Weggelaten als de molen naar de tijd van de bron stuurt.
- Een toestel met een oudere versie laat het veld in het logboek staan en leest zo'n kop als een gewoon recept.

## Bronnen

1. Batali e.a. 2020, Scientific Reports: https://pmc.ncbi.nlm.nih.gov/articles/PMC7536440/
2. Hario USA, James Hoffmann 1 Cup V60 Technique: https://www.hario-usa.com/blogs/recipes-and-more-from-friends/james-hoffmann-1-cup-v60-technique
3. Hario USA, James Hoffmann Ultimate V60 Technique: https://www.hario-usa.com/blogs/recipes-and-more-from-friends/james-hoffmann-uitimate-v60-technique

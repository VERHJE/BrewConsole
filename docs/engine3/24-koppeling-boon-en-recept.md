# 24 · Welk recept bij welke koffie (V60)

27 december 2026. Code: `engine3/src/data/selection-rules.ts` (de lijst), `engine3/src/taste-model.ts` (leren van sterren), `engine3/src/technique.ts` (de keuze). Tests: `engine3/test/technique.test.ts`. Meting: `engine3/eval/technique-sim.ts`, uitvoer `engine3/eval/e3-technique-200.json`.

## Waarom

De app koos op de V60 altijd Kasuya 4:6. Dat was geen fout maar het ontwerp: elke afwijking moest eerst een proef van vier koppen winnen, en zo'n proef kwam er in de praktijk niet doorheen. Nagerekend gaven alle 2700 combinaties van branding, proces, smaak en kopmaat Kasuya, en bij Jelles eigen V60-koppen 49 van de 49.

## Zo kiest de app nu

1. **Zelf gekozen** gaat altijd voor.
2. **Een gewonnen proef** met deze zak, of minstens twee netto gewonnen proeven bij vergelijkbare zakken. Dit geldt nog voor proeven die er al waren.
3. **Kop 1 en 2 van een koffie** komen uit de lijst hieronder, en zijn twee verschillende recepten.
   - Kop 1: het recept uit de lijst waarvan de app de meeste sterren verwacht. Zonder eigen sterren is dat het eerste.
   - Kop 2: een ander recept uit de lijst, namelijk dat waarvan je bij dit soort koffie de minste koppen proefde.
4. **Vanaf kop 3 beslissen je sterren**, over alle V60-recepten. De lijst telt nog licht mee.
5. **Zonder zak** kiest de app uit de algemene lijst.

Een nieuwe techniekproef op de V60 stelt de app niet meer voor. Een proef die al liep, gaat door tot kop 4. Proeven met water en maling blijven, net als de techniekproef op de Chemex. Een maalproef komt er pas als je het gekozen recept al eens met deze zak zette; anders valt er niets te sturen.

## De lijst

De eerste regel die past geldt. "Hoffmann" is het recept voor één kop tot en met 320 g in de kop, en daarboven de Ultimate. Die grens is een aanname: de bronnen geven 250 g en 500 g water.

| Koffie | Volgorde | Waarom | Sterkte van het bewijs |
|---|---|---|---|
| Donker of medium-donker | Kasuya, Hedrick | Philocoffea geeft voor donkere koffie een eigen, lagere temperatuur (83 °C) | praktijk |
| Anaeroob, co-gefermenteerd, bijzonder bewerkt | Hoffmann 1 kop, Kasuya, Hedrick; boven 320 g Kasuya, Hoffmann Ultimate, Hedrick | kleine, rustige gieten [1] | praktijk |
| Natural of honey, met bloemen | Hoffmann 1 kop, Wendelboe, Kasuya; boven 320 g zoals natural | kleine, rustige gieten [1] | zwak |
| Natural of honey | Kasuya, Hoffmann, Hedrick | drie van de vier wereldkampioenen van 2022 tot en met 2025 goten hun natural in vier of vijf delen [2] | praktijk |
| Washed, licht, met bloemen | Wendelboe, Hoffmann, Gagné | zo zet Wendelboe zijn eigen lichte koffie [3] | zwak |
| Washed, licht | Hoffmann Ultimate, Gagné, Rao | heet water en meer beweging [1][4][5] | praktijk |
| Chocolade, noot, karamel, zoet | Kasuya, Hoffmann Ultimate, April | een kleinere eerste giet maakt Kasuya zoeter [6]. April in deze rij heeft geen bron | zwak |
| Bloemen, verder onbekend | Wendelboe, Hoffmann, Kasuya | als hierboven | zwak |
| Niets bekend | Kasuya, Hoffmann, Hoffmann Ultimate | besluit | — |

**Een klacht gaat voor.** Is de koffie licht gebrand en waren 2 van je laatste 4 koppen zuur of hol, dan staat Gagné vooraan. Bij een droge afdronk of ongelijk doorlopen staat Rao vooraan.

**Grote kop.** Bij Hedrick gaat 60 % van het water er in één keer in. Vanaf ongeveer 355 g in de kop is dat meer dan 240 g, en dan waarschuwt de app dat het tot de rand kan komen. De app kiest hem daar daarom niet zelf. Blijft er dan maar één recept over (donker), dan vult de algemene lijst aan.

### Wat de bronnen niet zeggen

- **Geen enkele maker zegt zelf** voor welk proces zijn recept bedoeld is. De koppeling komt van derden en uit wedstrijden.
- **Geen gecontroleerd onderzoek** vergelijkt deze recepten per soort koffie. Daarom is de lijst een volgorde om te proberen, en geen oordeel.
- **Temperatuur per proces zit er bewust niet in.** Bij gelijke sterkte en extractie maakte de temperatuur in een proefpanel nauwelijks uit [7].

## Leren van je sterren

Elke V60-kop met sterren telt, ook als je het recept zelf koos of als hij bij een proef hoorde. Het model splitst je sterren in vier stukken:

- hoe lekker deze zak is, los van het recept;
- hoe goed een recept bij jou in het algemeen is;
- hoe goed het bij dit soort koffie is (proces en branding);
- hoe goed het bij precies deze zak is.

De rest is ruis. Zo telt vijf sterren voor een zak die altijd lekker is niet als een voordeel voor het recept waarmee je hem toevallig zette.

De app kiest niet alleen het recept met de hoogste verwachting. Een recept waar hij weinig van weet krijgt een kans als het weinig scheelt en er nog genoeg koppen in de zak zitten om er iets aan te hebben ("om te vergelijken"). Aan het eind van een zak gebeurt dat niet meer.

De getallen (`STAR_MODEL`, `ORDER_BONUS`) zijn **aannames**, geen metingen: ruis 0,35 ster per kop, verschil tussen recepten 0,15, en voor de lijst 0,08, 0,05 en 0,03 ster voorsprong. In de meetopstelling bleef de winst staan bij ruis van 0,2 tot 0,5.

## Meting

12 zakken van 10 koppen, 200 herhalingen per wereld, 8 recepten. "Gemist" is hoeveel kwaliteit een kop gemiddeld tekortkomt tegenover het beste recept voor die zak; 1 punt is een halve ster. Daarachter het deel van de koppen met het beste recept.

| Wereld | Altijd Kasuya | Altijd het eerste van de lijst | **Nu** | **Nu, 45 % geproefd** | Proef om en om tegen Kasuya | Idem, 55 % geproefd |
|---|---|---|---|---|---|---|
| lijst klopt in 50 % | 0,71 / 29 % | 0,64 / 35 % | 0,50 / 44 % | 0,61 / 36 % | 0,62 / 35 % | 0,66 / 33 % |
| lijst klopt in 80 % | 0,61 / 38 % | 0,50 / 48 % | 0,37 / 56 % | 0,48 / 48 % | 0,51 / 47 % | 0,56 / 42 % |
| lijst klopt nooit | 0,89 / 13 % | 0,89 / 13 % | 0,68 / 26 % | 0,78 / 20 % | 0,82 / 17 % | 0,85 / 15 % |
| klein verschil tussen recepten | 0,35 / 29 % | 0,32 / 35 % | 0,30 / 36 % | 0,33 / 31 % | 0,33 / 33 % | 0,34 / 31 % |
| veel ruis | 0,71 / 29 % | 0,64 / 35 % | 0,58 / 37 % | 0,66 / 31 % | 0,64 / 33 % | 0,68 / 31 % |
| groot verschil tussen recepten | 1,42 / 29 % | 1,29 / 35 % | 0,89 / 48 % | 1,12 / 39 % | 1,19 / 38 % | 1,28 / 34 % |

- **Met sterren bij elke kop** wint de nieuwe keuze in elke wereld van alle andere manieren.
- **Met 45 % geproefd** wint hij in elke wereld van altijd Kasuya. De winst is dan kleiner, en bij kleine verschillen of veel ruis is "altijd het eerste van de lijst" net zo goed of iets beter (0,32 tegen 0,33 en 0,64 tegen 0,66).
- **Hoeveel het bij jou scheelt weet niemand vooraf.** De werelden zijn simulaties, en hoe goed de lijst bij jouw smaak past blijkt pas uit je eigen sterren.

**Poort** (`technique.test.ts`): in alle zes de werelden mist de nieuwe keuze minder dan altijd Kasuya en minder dan de oude aanpak met proeven.

### Teruggespeeld op Jelles eigen koppen

49 V60-koppen, telkens met alleen wat er vóór die kop bekend was: 21 keer Kasuya, 16 keer Hoffmann 1 kop, 12 keer Hoffmann Ultimate. Tot nu toe was dat 49 keer Kasuya. De eigen sterren laten nog geen duidelijk verschil zien: Kasuya gemiddeld 3,85 (13 koppen), Hoffmann 3,91 (8 koppen).

## Op het scherm

- **Vandaag:** onder het recept staat in een paar woorden waarom: "past bij deze koffie", "om te vergelijken", "gekozen op je sterren", "zelf gekozen", "won je proef" of "won bij vergelijkbare koffie". Op heel smalle of lage schermen (tot 340 breed of 600 hoog) staat die regel alleen onder "Waarom?".
- **Waarom?:** een eigen kop "Waarom Hoffmann (1 kop)?" met de hele uitleg en je gemiddelde sterren.
- **Aanpassen:** bij "Laat Brew Console kiezen" staat hoe de keuze werkt.
- **Meldingen:** Wendelboe giet zelf 1,85 × de dosis als eerste giet. De app meldt een kleine eerste giet nu pas als die ruim onder de eigen bron komt (10 %, aanname). Dat de temperatuur van Wendelboe een aanname is, staat bij "Goed om te weten".

## Bronnen

1. The Coffee Chronicler, Hario V60 Recipe Guide: https://coffeechronicler.com/hario-v60-recipe-guide/ (naturals en anaeroob: kleine, rustige gieten; heel licht en washed: heter en meer beweging)
2. World Brewers Cup, winnaars en recepten: https://en.wikipedia.org/wiki/World_Brewers_Cup
3. Tim Wendelboe: https://timwendelboe.no/pages/how-to-brew-pourover-and-filter-coffee
4. James Hoffmann bij Hario USA: https://www.hario-usa.com/blogs/recipes-and-more-from-friends/james-hoffmann-uitimate-v60-technique (hoe heter hoe beter, vooral bij lichte branding) en https://www.hario-usa.com/blogs/recipes-and-more-from-friends/james-hoffmann-1-cup-v60-technique
5. Coffee ad Astra (Gagné): https://coffeeadastra.com/2018/11/30/brewing-better-coffee/ ; Scott Rao bij Hario UK: https://www.hario.co.uk/blogs/hario-ambassadors/hario-v60-recipe-interview-with-hario-ambassador-scott-rao
6. Philocoffea (Kasuya): https://en.philocoffea.com/blogs/blog/coffee-brewing-method (93, 88 en 83 °C per branding; kleinere eerste giet is zoeter)
7. Batali e.a. 2020, Scientific Reports: https://pmc.ncbi.nlm.nih.gov/articles/PMC7536440/

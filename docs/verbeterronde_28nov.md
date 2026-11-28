# Brew Console · verbeterronde 28 november 2026

Vraag van Jelle (28 nov): kunnen de recepten of de molen beter werken, zijn er visuele punten om uit te werken, en valt er in de UI of UX nog iets te halen?

**Stand 28 nov:** R8, R10, R11, U8, D3, D4, D5, D6 en U7 zijn uitgevoerd (zie `bouwbesluiten_v4.md`, "Verbeterronde 28 nov: uitvoering"). U8 ging op aanwijzing van Jelle van H naar M: niet-geproefde koppen zijn meestal vergeten of door afleiding niet gezet zoals bedoeld. R11 bleek een fout: "Zet gewoon dit recept" startte toch de voorgestelde proef.

Op de branch na R7 (`2e40831`). Bij het schrijven van dit rapport was er niets aan de app veranderd. Elke bevinding heeft bewijs: een meting, een bestand of een schermafbeelding (telefoon 390 × 844 en breed scherm 1280 × 860, met het voorbeeldlogboek van 8 koppen). De nummers gaan verder waar de review van 28 november ophield. Prioriteit: **H** = nu doen, **M** = volgende ronde, **L** = onderhoud.

## 0. Op Jelles eigen koppen

Jelle stuurde een back-up (28 nov). Die is alleen in de werkmap van de sessie gebruikt en staat niet in de repository; hieronder staan alleen totalen.

- **De set:**
  - 42 koppen van 5 zakken, gezet tussen september en november. De zakken hebben 1, 7, 9, 12 en 13 koppen; de meetopstelling rekent met 10 per zak.
  - Engine 3 plande 18 koppen, de oude app (Engine 2) de rest.
  - 38 koppen hebben een eindtijd (een tik op "doorgelopen" of "bed droog").
  - 23 koppen zijn geproefd.
- **Advies gevolgd:** bij alle 18 koppen van Engine 3 waren de klik en de dosis precies wat de app voorstelde. De kwaliteit van de voorspelling telt dus echt.

| Meting | Uitkomst | Wat het betekent |
|---|---|---|
| Eindtijd binnen de band, zoals de app het toen voorspelde (Engine 3) | 7 van 16 (44 %), gemiddeld 43 s ernaast; de band is meestal 60 s breed | Een 80 %-band hoort ongeveer 80 % te raken. De engine was te zeker |
| Hetzelfde met het huidige model, kop voor kop nagerekend met alleen de koppen ervóór | 23 van 35 (66 %) | Beter dan toen, nog steeds te zeker |
| Idem, met een bredere spreiding tussen zakken (`beanSd` 0,25 in plaats van 0,12) | 27 van 35 (77 %); alle drie de eerste koppen van een nieuwe zak binnen de band (was 1 van 3) | Dicht bij de 80 % waar het hoort; de gemiddelde fout blijft 33 s |
| Hoeveel scheelt één klik? | −10,4 % doorlooptijd per klik grover (±2,6 %), geleerd uit jouw koppen | De engine ging uit van −11 %: de natuurkundige aanname klopt |
| Hoe verschillend zijn jouw zakken? | Ongeveer ±23 % in doorlooptijd (4 zakken met 3 of meer koppen) | De engine ging uit van ±12 %. Dat verklaart de te smalle band |
| Hoeveel koppen worden geproefd? | 23 van 42 (55 %); bij Engine 3 9 van 18 | Een kop zonder proefoordeel leert de dosis niets |
| Sterkte "precies goed" | Engine 3: 7 van 9 geproefde koppen; oude app: 6 van 13 | Gaat de goede kant op, maar te weinig koppen om iets hard te zeggen |
| Techniekproeven | 1 begonnen, 0 afgerond | Zie R11 |

Kleine aantallen: bij 16 of 35 koppen kan een percentage makkelijk 10 tot 15 punten verschuiven. De richting is wel in de simulatie en in je eigen koppen dezelfde.

## 1. Recepten en molen

De meetopstelling (`npm run e3:eval`, 60 herhalingen per wereld):

| Onderdeel | Engine 3 | Orakel (kent het antwoord) | Grootste gat |
|---|---|---|---|
| Sterkte: kop "precies goed" | 32–49 % | 35–52 % | 9 punten (zakken verschillen veel: 43 tegen 52 %) |
| Molen: einde binnen ±20 s van het doel | 83–96 % | 90–98 % | 14 punten (zakken verschillen veel: 83 tegen 97 %) |
| Techniek: kop op de beste techniek | 18–60 % | 100 % | groot, zie R9 |

| # | Prio | Bevinding | Bewijs | Voorstel |
|---|---|---|---|---|
| R8 | H | De molen verwacht te weinig verschil tussen zakken, en is daardoor te zeker | **Jouw koppen:** de zakken verschillen ongeveer ±23 %, de engine gaat uit van ±12 % (`GRIND_PRIORS.beanSd` 0,12 in `engine3/src/data/grinder.ts`). Met 0,25 valt 77 % binnen de band in plaats van 66 % (0,2: 74 %; 0,3: 77 %). **Simulatie:** "zakken verschillen veel" van 83 naar 87 % dicht bij het doel, "flauw klikeffect" van 87 naar 90 %, "basis" van 91 naar 92 %; nergens slechter | `beanSd` naar 0,25, met de meting op jouw koppen erbij in de bouwbesluiten, en een test |
| R10 | M | De app laat niet zien of zijn voorspellingen kloppen | Gemeten met jouw export: toen 44 %, het huidige model 66 %, met R8 77 % (zie 0). Dat kon alleen omdat je de export stuurde. Elke kop bewaart de verwachte band en de echte eindtijd al | Op Meer → Molen: "Hoe vaak klopte de voorspelling" over de laatste 20 koppen, met de gemiddelde afwijking. Zo blijft het zichtbaar, zonder export |
| R11 | M | Een techniekproef die niet wordt afgerond, blokkeert voorgoed nieuwe proeven voor die zak | **Jouw koppen:** één proef begon bij kop 11 van een zak, met de Kasuya-kop van het paar; de tweede kop van het paar is nooit gezet. Sindsdien zegt de engine voor die zak "Er loopt al een proef met deze zak; rond die eerst af" (`technique.trial_pending` in `technique.ts`). In de app is er geen manier om zo'n proef te laten vallen | Een open proef vervalt zodra je een gewone kop van dezelfde zak zet. Of: op Zetten een melding "Proef staat open: afronden of laten vallen". Het eerste is eenvoudiger en vraagt niets van je |
| R9 | — | Gemeten, niet doen: een extra techniekproef na een verloren proef | Kladkopie: na een verloren proef (of zonder voorstel uit de regels) nog één proef met een techniek die nog niet geprobeerd is. Op de beste techniek ging het in 5 van de 6 werelden omlaag (bijvoorbeeld 47 naar 43 % en 60 naar 57 %). Alleen in "regels kloppen niet" ging het omhoog, van 18 naar 20 %. Overbodige proeven stegen van 9 naar 23 % | Niets veranderen. Wat de techniekkeuze begrenst, is het aantal koppen per zak (10 in de meting, bij jou 1 tot 13): elke proef kost een kop die niet op de beste techniek staat |
| R3 | L | (van 17 nov) Het effect van het filterpapier wordt nog niet gebruikt | Bij jou is van 2 van de 42 koppen het filter bijgehouden | Pas als er een paar koppen per filter zijn |

## 2. Visueel

| # | Prio | Bevinding | Bewijs | Voorstel |
|---|---|---|---|---|
| D4 | M | Het molenscherm toont alleen twee getallen ("−11 % doorlooptijd per klik", "8 bruikbare metingen") | Meer → Molen, telefoon: onder de uitleg over het nulpunt is het scherm leeg | Een grafiek: klik tegen doorlooptijd, met elke kop als punt, de geleerde lijn met de band eromheen en je huidige klik gemarkeerd. Daaronder het raakpercentage van R10. Zo zie je waarom de app een klik voorstelt |
| D5 | M | Na het zetten zie je niet hoe de kop zich verhield tot de verwachting | Timer klaar: alleen "4:10 totaal". Kopdetail: "klaar na 3:18" zonder de verwachting erbij. Tijdens het zetten staat "±3:28" achter "totaal"; dat is het midden van de verwachte band (`Timer.tsx:122`), maar het "±" zegt dat niet | Op het eindscherm en bij de kop: "verwacht 3:18–3:41 · 29 s later". Binnen de band in de groene kleur van "Klaar", erbuiten neutraal. Tijdens het zetten "verwacht 3:28" in plaats van "±3:28" |
| D3 | L | Bij de zwevende knop piept tekst erboven en eronder uit | Zetten, telefoon: rond "Start zetsel" staan losse stukjes van "Na de laatste giet". Zakdetail: rond "Zet deze zak" staan stukjes tekst van de kaarten | Een strook achter de knop die naar de achtergrond vervaagt, zodat de tekst er netjes onder verdwijnt |
| D6 | L | Proeven, sterkte: vijf knoppen naast elkaar, de tekst breekt af ("Veel te / slap"), en de rest van het scherm is leeg | Telefoon 390 px: knoppen van ongeveer 66 px breed op twee regels; onder de vraag is het scherm leeg tot de knop Volgende | De vijf keuzes onder elkaar, over de hele breedte: groter om te tikken en elke tekst op één regel |

## 3. UI en UX

| # | Prio | Bevinding | Bewijs | Voorstel |
|---|---|---|---|---|
| U8 | M (was H) | Proeven opslaan kan pas op de laatste stap, en bijna de helft van de koppen wordt niet geproefd | **Jouw koppen:** 23 van 42 geproefd (55 %), bij Engine 3 9 van 18. `Proeven.tsx`: "Opslaan" staat alleen bij de laatste stap. Met smaaknotities op de zak en een vorige kop zijn het 7 stappen (`stepsFor` in `core/tasting.ts`). Elke stap is al optioneel ("Volgende" werkt altijd), maar opslaan kost minstens 6× Volgende en 1× Opslaan | Vanaf de tweede stap een knop "Opslaan": wat je overslaat blijft leeg, net als nu met Volgende. De sterkte (stap 1) is wat de dosis bijstuurt. Wie weinig tijd heeft, is dan in twee tikken klaar |
| U7 | L | De zakdetailtegel zegt "branding onbekend" vlak onder "Licht" | De zak heeft branding licht, maar geen branddatum. De tegel bedoelt de datum (`Zakken.tsx:149`); de lijst zegt al "Branddatum onbekend" (`beans.ts:310`) | De tegel wordt "branddatum onbekend" |

## Wat goed is

- **Het klikeffect:** de engine leert uit jouw koppen −10,4 % per klik; de natuurkundige aanname van −11 % klopte.
- **Het advies wordt gevolgd:** klik en dosis bij alle 18 koppen van Engine 3 zoals voorgesteld.
- **Breed scherm:** formulier links, recept rechts, alles in één beeld.
- **Telefoon:** voor een terugkerende gebruiker staat het formulier dicht en staan dosis, water, temperatuur en klik meteen in beeld.
- **De timer** is rustig en duidelijk ("Wacht op doorlopen", de volgende giet en de tijd); geen JavaScript-fouten op alle 19 doorgelopen schermen.

## Voorgestelde volgorde

1. **R8:** het grootste effect voor het minste werk; jouw koppen en de simulatie wijzen dezelfde kant op.
2. **U8 en R11:** sneller proeven, en een vergeten proef blokkeert niets meer.
3. **R10 met D4 en D5:** laten zien of de voorspelling klopt, op het molenscherm en na elke kop.
4. **D3, D6 en U7:** kleine visuele punten.

Niet doen: R9 (gemeten, maakt het slechter).

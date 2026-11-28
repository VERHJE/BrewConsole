# Brew Console · verbeterronde 28 november 2026

Vraag van Jelle (28 nov): kunnen de recepten of de molen beter werken, zijn er visuele punten om uit te werken, en valt er in de UI of UX nog iets te halen?

Op de branch na R7 (`2e40831`). Er is niets aan de app veranderd. Elke bevinding heeft bewijs: een meting, een bestand of een schermafbeelding (telefoon 390 × 844 en breed scherm 1280 × 860, met het voorbeeldlogboek van 8 koppen). De nummers gaan verder waar de review van 28 november ophield. Prioriteit: **H** = nu doen, **M** = volgende ronde, **L** = onderhoud.

## 1. Recepten en molen

De meetopstelling (`npm run e3:eval`, 60 herhalingen per wereld):

| Onderdeel | Engine 3 | Orakel (kent het antwoord) | Grootste gat |
|---|---|---|---|
| Sterkte: kop "precies goed" | 32–49 % | 35–52 % | 9 punten (zakken verschillen veel: 43 tegen 52 %) |
| Molen: einde binnen ±20 s van het doel | 83–96 % | 90–98 % | 14 punten (zakken verschillen veel: 83 tegen 97 %) |
| Techniek: kop op de beste techniek | 18–60 % | 100 % | groot, zie R9 |

| # | Prio | Bevinding | Bewijs | Voorstel |
|---|---|---|---|---|
| R10 | H | Alle cijfers over de kwaliteit van de engine komen uit simulaties. Of de voorspellingen op jouw echte koppen kloppen, wordt nergens gemeten | In het project staan alleen verzonnen gegevens (`engine3/test/fixtures.ts`: "geen echte gegevens van Jelle"). Elke kop bewaart al de verwachte eindband (`planned.expectedEndSec`) en de echte eindtijd, maar niets vergelijkt die twee | Op Meer → Molen: "Hoe vaak klopte de voorspelling": het aandeel van de laatste 20 koppen dat binnen de verwachte band eindigde, en de gemiddelde afwijking. De band is een 80 %-band, dus ongeveer 80 % hoort erin te vallen. Veel minder betekent dat de engine te zeker is; veel meer dat hij te voorzichtig is. Pas daarna kan een volgende verbetering op echte koppen getoetst worden |
| R8 | M | De molen verwacht te weinig verschil tussen zakken | `GRIND_PRIORS.beanSd` is 0,12 (`engine3/src/data/grinder.ts`). In een kladkopie op 0,25 gezet en gemeten: "zakken verschillen veel" van 83 naar 87 % dicht bij het doel, "flauw klikeffect" van 87 naar 90 %, "basis" van 91 naar 92 %. Nergens slechter. De molen schuift iets vaker (0,09 naar 0,13 klik per kop in de lastigste wereld) | `beanSd` naar 0,25, met de meting erbij in de bouwbesluiten. Het blijft een aanname over hoe verschillend jouw zakken zijn; R10 laat zien of het klopt |
| R9 | — | Gemeten, niet doen: een extra techniekproef na een verloren proef | Kladkopie: na een verloren proef (of zonder voorstel uit de regels) nog één proef met een techniek die nog niet geprobeerd is. Op de beste techniek ging het in 5 van de 6 werelden omlaag (bijvoorbeeld 47 naar 43 % en 60 naar 57 %). Alleen in "regels kloppen niet" ging het omhoog, van 18 naar 20 %. Overbodige proeven stegen van 9 naar 23 % | Niets veranderen. Wat de techniekkeuze begrenst, is het aantal koppen per zak (10 in de meting): elke proef kost een kop die niet op de beste techniek staat. De huidige regels (Kasuya als controle, één proef tegelijk) zijn in deze meting de beste afweging |
| R3 | L | (van 17 nov) Het effect van het filterpapier wordt nog niet gebruikt | Er zijn nog te weinig koppen per filter | Na een paar koppen per filter |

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
| U8 | M | Proeven opslaan kan pas op de laatste stap | `Proeven.tsx`: "Opslaan" staat alleen bij de laatste stap. Met smaaknotities op de zak en een vorige kop zijn het 7 stappen (`stepsFor` in `core/tasting.ts`). Elke stap is al optioneel ("Volgende" werkt altijd), maar opslaan kost minstens 6× Volgende en 1× Opslaan | Vanaf de tweede stap een knop "Opslaan": wat je overslaat blijft leeg, net als nu met Volgende. De sterkte (stap 1) is wat de dosis bijstuurt. Wie weinig tijd heeft, is dan in twee tikken klaar |
| U7 | L | De zakdetailtegel zegt "branding onbekend" vlak onder "Licht" | De zak heeft branding licht, maar geen branddatum. De tegel bedoelt de datum (`Zakken.tsx:149`); de lijst zegt al "Branddatum onbekend" (`beans.ts:310`) | De tegel wordt "branddatum onbekend" |

## Wat goed is

- **Breed scherm:** formulier links, recept rechts, alles in één beeld.
- **Telefoon:** voor een terugkerende gebruiker staat het formulier dicht en staan dosis, water, temperatuur en klik meteen in beeld.
- **De timer** is rustig en duidelijk ("Wacht op doorlopen", de volgende giet en de tijd); geen JavaScript-fouten op alle 19 doorgelopen schermen.

## Voorgestelde volgorde

1. **R10 met D4:** eerst meten of de voorspellingen op echte koppen kloppen, met de grafiek erbij. Dat is de basis voor elke volgende verbetering aan de engine.
2. **R8:** één getal en een test.
3. **D5 en U8:** verwachting tegen werkelijkheid laten zien, en sneller proeven.
4. **D3, D6 en U7:** kleine visuele punten.

Niet doen: R9 (gemeten, maakt het slechter).

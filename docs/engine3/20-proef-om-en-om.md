# 20 · Proef om en om en de smaaklus (review 6 dec 2026, stap 1 en 2)

Code: `engine3/src/series.ts`, `engine3/src/data/water.ts`, `engine3/src/engine.ts` (stap 5 en 6 van `plan`) · app: `app3/src/core/brew.ts`, `app3/src/core/trials.ts`, `Zetten.tsx`, `Timer.tsx`, `Proeven.tsx`, `Instellingen.tsx` (Water) · tests: `engine3/test/series.test.ts`, `app3/test/proef-om-en-om.ui.test.mjs` · meetopstelling: `engine3/eval/technique-sim.ts` · contract `e3-contract-1.7`

## Waarom

- Een blind paar (twee koppen vlak na elkaar) zet Jelle zelden. In de praktijk zet Jelle twee dagen na elkaar, of twee keer op een dag, niet tegelijk (antwoord 6 dec).
- De engine deed niets met "vlak", "fruit gemist" en "doel geraakt", terwijl dat precies is wat Jelle zoekt: het doel is helder en fris, met meer fruit (R12 in `docs/review_6dec.md`).

## De proef

Een proef is een reeks van 4 koppen van dezelfde zak, om en om: kop 1 en 3 de controle (A), kop 2 en 4 de variant (B). Er is steeds één hefboom die verschilt:

| Hefboom | Id | Controle | Variant |
|---|---|---|---|
| techniek (sinds 27 dec 2026 alleen nog nieuw op de Chemex) | `tech:<zak>:<techniek>:<n>` | de techniek van nu | de kandidaat uit de regels |
| water | `water:<zak>:<kraan>-<demi>:<n>` | het water van nu | een mengsel met demiwater |
| maling | `grind:<zak>:<+1\|-1>:<n>` | de klik van nu | één klik grover of fijner |

- **Wat gelijk blijft:** dosis, water door het bed, maling en techniek komen van kop 1. Alleen de hefboom verschilt. Ook de sterkte schuift tijdens de proef niet.
- **Bij een techniekproef krijgt elke techniek zijn eigen klik** (sinds 26 dec 2026). A blijft op de klik van kop 1. B begint op de klik die bij die techniek hoort (doc 13) en mag na zijn eerste kop bijstellen. Eerst kreeg B de klik van A: Wendelboe giet voor het laatst op 1:00 en Kasuya op 2:40, dus op dezelfde klik loopt een van de twee ver naast zijn eigen doel en proef je dat mee. De proef vergelijkt nu dus twee technieken zoals je ze echt zou zetten, niet alleen het gietschema.
- **Welke kop het is:** elke geplande kop krijgt `trialId` en `trialArm` (controle of variant) in `brew.plan`. De engine leest de lopende proef uit het logboek (`activeSeries`): de laatst gezette kop van de zak hoort bij een proef zonder uitslag.
- **Starten:** het voorstel staat in Zetten direct onder het recept (U10), met de knop "Begin de proef: kop 1, …". "Start zetsel" blijft een gewone kop.
- **Een andere maat of een ander doel tijdens de proef** (sinds 26 dec 2026): het recept van kop 1 blijft staan, en het advies zegt dat, met de weg eruit ("Deze keer zonder proef"). Vanaf 15 g verschil in de kop. Het doel deed bij Kasuya eerst wel iets: het veranderde de eerste giet (van 76 naar 38 g bij "Rond en vol"), zodat er meer verschilde dan de hefboom. Nu geldt het doel van kop 1.
- **Tijdens de proef:** Zetten toont "Proef om en om · kop N van 4" en "Deze kop: …". De timer toont "Proef N van 4 · …". Bij een waterproef staat het water ook bij "Voor je begint".
- **Stoppen:** "Deze keer zonder proef" geeft het gewone recept. Een gewone kop van dezelfde zak laat de proef vervallen (zoals R11 van 28 nov).
- **Na een proef** komt eerst één gewone kop, voordat er een nieuw voorstel komt.
- Een nieuwe proef krijgt het eerste nummer `n` dat nog niet gebruikt is. Zo worden koppen van een vervallen proef niet meegeteld.

## Zelfgekozen techniek (26 dec 2026)

Tot 26 dec 2026 gaf de engine geen proeven als de techniek zelf gekozen was. Wie altijd zelf kiest, kreeg dus nooit een voorstel. Nu:
- water en maling worden ook dan voorgesteld, met de gekozen techniek vast; een techniekproef nooit;
- een lopende proef gaat door als de gekozen techniek die van kop 1 is. Kies je een andere, dan zegt het advies dat de proef stopt;
- een gewonnen klik geldt alleen voor de techniek waarmee de proef gedaan is.

## De uitslag

De uitslag komt uit wat je bij het proeven toch al invult (`seriesVerdict`):

1. **Stemmen, per kant gemiddeld** (sinds 26 dec 2026). "Vergeleken met de vorige kop" telt als een stem, als de vorige geproefde kop van de zak bij dezelfde proef hoort en de andere kant was. Beter is +1, slechter −1 en gelijk 0. De score is het gemiddelde van de variantkoppen min het gemiddelde van de controlekoppen (−2 tot 2).
   - Reden: in A, B, A, B wordt B twee keer met de kop ervoor vergeleken en A één keer. Wie een nieuwe kop vaker "beter" dan "slechter" noemt, gaf B bij het gewoon optellen een voorsprong zonder dat er een verschil was.
   - Is er maar van één kant een vergelijking, dan is die neiging niet weg te strepen en telt hij voor de helft (`ONE_SIDED`).
2. **Sterren.** Het gemiddelde verschil in sterren tussen variant en controle. Een halve ster telt als `LIKING_PER_VOTE` = 1 stem.
3. **Beslissing.** De variant wint vanaf een score van +1 (`DECIDE`) en de controle vanaf −1. Daartussen is er geen duidelijk verschil. Zonder stemmen en zonder sterren aan beide kanten: "te weinig geproefd".
4. **Zekerheid** (sinds 26 dec 2026, `strength`). Vanaf een score van 3 (`CLEAR`), met een vergelijking van beide kanten, is de uitslag duidelijk. Bijvoorbeeld: alle vergelijkingen wijzen dezelfde kant op en er is een halve ster verschil. Daaronder heet een winnaar een lichte aanwijzing, en de app zegt erbij dat het ook toeval kan zijn. De app gebruikt de winnaar in beide gevallen voor deze zak: het blijft de beste schatting.

Waarom de grens op 3 ligt (simulatie, 40.000 proeven per rij; de ruis per kop is een aanname, want die is niet gemeten):

| Hoe koppen van elkaar verschillen | Geen echt verschil: toch een winnaar (score 1) | Geen echt verschil: toch "duidelijk" (score 3) | Verschil van een hele ster: "duidelijk" | Verschil van een halve ster: "duidelijk" |
|---|---|---|---|---|
| Jelles eigen antwoorden, willekeurig getrokken (21 vergelijkingen, 27 waarderingen) | 46 % | 2 % | – | – |
| ruis 0,2 ster per kop | 61 % | 2 % | 99 % | 57 % |
| ruis 0,3 ster per kop | 70 % | 11 % | 93 % | 49 % |
| ruis 0,43 ster per kop (alle spreiding in Jelles sterren is toeval) | 75 % | 19 % | 81 % | 43 % |

Een proef om en om vindt dus vooral grote verschillen. Een verschil van een halve ster heet ongeveer de helft van de keren een lichte aanwijzing of geen verschil.

In de app:
- Na het proeven van kop 4 komt het scherm "Uitslag van de proef", bijvoorbeeld: "1 deel kraan, 1 deel demiwater wint duidelijk. Kop 2 en 4 (…) waren allebei beter dan de kop ervoor; kop 3 (puur kraanwater) was slechter. Kop 2 en 4 kregen gemiddeld 0,5 ster meer."
- De berekende keuze staat al aan, maar je kunt een andere kiezen. Die keuze wordt een `pair.trial` met `kind` gelijk aan de hefboom. Kies je zelf een andere winnaar, dan telt je oordeel als duidelijk.
- **Een proefkop begint met de twee vragen waar de uitslag uit komt** (sinds 26 dec 2026): de sterren en "vergeleken met de vorige kop", samen op de eerste pagina. Opslaan kan vanaf de tweede pagina; eerst viel dat vóór deze vragen. Sla je ze toch over, dan zegt het scherm "Opgeslagen" wat er mist, met de knop "Nu invullen".
- **Vier koppen gezet, maar te weinig ingevuld:** de proef is dan klaar, niet lopend (`undecidedSeries`). Bij de volgende kop zegt Zetten dat je de sterren in het Logboek alsnog kunt invullen; daarna komt de uitslag uit de koppen.
- Is kop 4 niet geproefd, dan telt de uitslag uit de koppen toch (`seriesOutcomes`, `recorded: false`). Vergeten te proeven kwam vaak voor (28 nov).

**Afwijking van het plan:** het plan noemde ook "doel geraakt" en gemist fruit voor de uitslag. Die sturen nu de smaaklus, maar niet de uitslag. De meetopstelling kan alleen de regel met stemmen en sterren toetsen, en die is gemeten. Doel en fruit tellen pas mee in de uitslag als een export laat zien dat ze binnen een proef iets anders zeggen dan de sterren.

## Wat een gewonnen proef doet

| Hefboom | Wint de variant | Wint de controle of gelijk |
|---|---|---|
| techniek | de techniek wordt de standaard voor deze zak en telt mee voor vergelijkbare zakken (`technique.ts`, zoals een gewonnen paar) | blijft de techniek van nu; deze variant komt bij deze zak niet terug |
| water | Proeven biedt "Zet {mengsel} vast" aan; dat zet Meer → Water | water van nu; zie hieronder wanneer er nog een waterproef komt |
| maling | de molen adviseert voor deze zak voortaan die klik ernaast (`grind_time.trial_won`, hooguit ±2) | de gewone klik blijft; geen maalproef meer voor deze zak |

**Wanneer water klaar is** (`waterOutcome`, sinds 26 dec 2026). Een duidelijke uitslag geldt voor alle koffie, want het water is voor elke zak hetzelfde. Geen verschil of een lichte aanwijzing geldt alleen voor de zak van die proef; eerst sloot elke uitslag het water voorgoed af. Op een volgende zak mag de waterproef dan terugkomen, maar pas na techniek en maling. Zet je het mengsel vast, dan is de alkaliniteit laag genoeg en komt er geen voorstel meer.

Een lichte aanwijzing over techniek telt bij vergelijkbare zakken even zwaar als een duidelijke uitslag. In de meetopstelling (60 runs, zes werelden) maakte gewicht 1, 0,5 of 0 hooguit 0,7 procentpunt verschil in hoe vaak de beste techniek gezet wordt.

**De klik na een maalproef** (`grindPreferenceFor`, sinds 26 dec 2026). De molen gaat uit van de klik van de laatste kop. Zit daar iets van een proef in (kop 2 en 4, of een latere kop die de voorkeur al had), dan gaat dat er eerst af. Een gewonnen voorkeur komt er daarna één keer bij. Nagespeeld met Kasuya en een gewone klik van 17:

| Uitslag | Klik van de vijf koppen erna, eerst | Nu |
|---|---|---|
| grover wint | 19, 20, 21, 22, 19 | 18, 18, 18, 18, 18 |
| gewone klik wint, geen verschil of niet geproefd | 18, 18, 18, 18, 18 | 17, 17, 17, 17, 17 |

Een maalproef gaat niet buiten het bereik waarin de molen adviseert (V60 klik 8 tot 25), en de voorkeur ook niet.

## De smaaklus

De smaaklus begint als aan alle drie de voorwaarden is voldaan:
- het doel van deze kop is "Helder en fris";
- er zijn minstens 2 van de laatste 4 koppen van de zak geproefd;
- in minstens 2 daarvan was de zuurgraad vlak, kwam het fruit niet door, of werd het doel niet of bijna geraakt (`TASTE_LOOP`).

Dan stelt de engine de volgende hefboom voor, één tegelijk, op volgorde van bewijs en moeite:

1. **Water.** Alleen als aan drie voorwaarden is voldaan:
   - in minstens 2 van de laatste 4 geproefde koppen was de zuurgraad vlak of kwam het fruit niet door, en was hij niet scherp (sinds 26 dec 2026). Alkaliniteit buffert zuur; miste je body of zoet, dan is minder alkaliniteit geen antwoord;
   - de alkaliniteit van het water is bekend en ligt boven 70 mg/L (als CaCO3);
   - water is voor deze zak nog niet klaar (zie boven).

   Het mengsel komt van `waterTrialMix`: van de mengsels met meer demiwater en binnen de richtwaarden kiest die het mengsel dat het dichtst bij 40 komt.
2. **Techniek.** De kandidaat uit de regels (doc 14). Sinds 27 dec 2026 alleen op de Chemex: op de V60 wisselt de app zelf van recept en leert van je sterren (doc 24). Een techniekproef op de V60 die al liep, gaat door.
3. **Maling, één klik.** Alleen als de eigen afdronk een richting geeft, en er voor deze zak nog geen maalproef beslist is.
   - Bitter of droog, en niet zuur of hol: grover.
   - Zuur of hol, en niet bitter of droog: fijner.
   - Dit is de gangbare vuistregel. Het is een vraag die de proef beantwoordt, geen regel die het recept verandert.
   - Sinds 27 dec 2026 alleen als het gekozen recept al eens met deze zak gezet is.

Zonder smaaklus blijft er alleen het voorstel uit de techniekregels, nu ook als proef om en om. De engine verandert water en maling nooit op smaak zonder proef.

## Water

| Richtwaarde | Waarde | Bron |
|---|---|---|
| Alkaliniteit (als CaCO3) | 40–70 mg/L, doel ongeveer 40 | SCA(A) water standards: <https://cdn.shopify.com/s/files/1/0561/9102/5336/files/water-standards.pdf> |
| Hardheid (als CaCO3) | 50–175 mg/L | idem (stond al in de app) |
| Waterstofcarbonaat → CaCO3 | × 0,82 | stoichiometrisch |
| Waarom alkaliniteit telt | buffert de zuren: hoe hoger, hoe minder zuur de kop | BWT, Café Europa winter 2016: <https://www.bwt.com/en/-/media/bwt/global-data/documents/literatur-pou-ps/reprint_cafe-eu_winter_2016_22-26.pdf> |
| Wat een panel ervan proefde | waterstofcarbonaat maakte de koffie minder zuur en fruitig en bitterder; hardheid alleen deed bijna niets. Tegenover water zonder mineralen: 60 mg/L geen aantoonbaar verschil (p = 0,82), 120 mg/L net wel (p = 0,049), 240 mg/L duidelijk (p < 0,001). Eén koffie, French press; met calcium erbij was er in deze proef geen aantoonbaar verschil | Rune e.a. (2026), Journal of Food Science 91(9), e71434: <https://doi.org/10.1111/1750-3841.71434> |

Rekenvoorbeeld met de waarden die Jelle opgaf (waterstofcarbonaat 123 mg/L, hardheid 129 mg/L). Alleen de mengsels die de app aanbiedt:

| Kraan : demi | Alkaliniteit | Hardheid | Binnen beide richtwaarden |
|---|---|---|---|
| 1 : 0 | 101 | 129 | nee (alkaliniteit te hoog) |
| 2 : 1 | 67 | 86 | ja |
| 1 : 1 | 50 | 65 | ja, dichtst bij 40: de proef |
| 1 : 2 | 34 | 43 | nee (te zacht) |

- Water verandert geen receptgetal. Er is geen gevalideerde omrekening naar temperatuur of maling. Het water is wel een proef om en om waard, en die beslist.
- Elke kop legt het gebruikte mengsel vast (`brew.plan.water`), ook een gewone kop. Zo kan een latere export laten zien wat het water deed.
- Op Meer → Water staat een tabel "Met demiwater" met deze getallen, zodra hardheid en alkaliniteit allebei bekend zijn. De keuze 1 : 2 is erbij gekomen.

## Contract `e3-contract-1.7` (alleen uitgebreid)

- `brew.plan`: `trialArm` (controle, variant of null) en `water` (`{ tapParts, demiParts }` of null).
- `pair.trial.kind`: ook `'water'`.
- `TrialProposal.kind`: ook `'water'`, plus `series` (`TrialSeries`: hefboom, voorstel of lopend, kop N van 4, kant, de namen van de kanten, water, waarom).
- `PlanRequest`: `water` (`WaterInfo`: alkaliniteit, hardheid, mengsel van nu) en `noTrial`.
- Oude koppen blijven geldig. `validateEvent` controleert bij `brew.plan` de nieuwe velden niet en bij `pair.trial` alleen de id en de keuze. Oudere app-versies en de sync-worker laten de velden dus door.
- `trialProposalFor` (een blind paar) is op 7 dec 2026 weggehaald, samen met de app-code voor het oude paar (`trialPlanEvent`, `pendingTrialFor`, `pairTrialEvent`) en de schakelaar "Helderder vragen". Oude paar-proeven, hun uitslagen en de oude instelling in het logboek blijven geldig en tellen mee.

## Meetopstelling

`technique-sim.ts`, 60 herhalingen per wereld, 12 zakken × 10 koppen. Twee nieuwe strategieën: "om en om" (elke kop geproefd) en "om en om, 55 % geproefd" (het aandeel geproefde koppen op 28 nov).

**Aannames, geen metingen** (`ALTERNATE` in `technique-sim.ts`):
- Een oordeel over "de vorige kop" uit het geheugen is 1,4 keer zo ruizig als twee koppen blind naast elkaar.
- De sterren volgen de ervaren kwaliteit: 0,5 ster per eenheid effect, rond 3,75.

Op de beste techniek, in procenten van de koppen (opnieuw gemeten op 26 dec 2026, met de stemmen per kant):

| Wereld | Altijd Kasuya | Blind paar (regels + proeven) | Om en om | Om en om, 55 % geproefd | Proef elke techniek |
|---|---|---|---|---|---|
| regels kloppen deels (50 %) | 23 | 47 | 43 | 39 | 26 |
| regels kloppen vaak (80 %) | 28 | 60 | 55 | 51 | 27 |
| regels kloppen niet (0 %) | 13 | 18 | 16 | 15 | 25 |
| klein verschil tussen technieken | 23 | 42 | 40 | 38 | 22 |
| veel ruis in de proef | 23 | 44 | 40 | 38 | 22 |
| groot verschil tussen technieken | 23 | 50 | 45 | 41 | 28 |

- **Om en om** kost tegen een blind paar 2 tot 5 punten. Tegen geen proef wint het 3 tot 27 punten.
- **Gevoeligheid:** met het geheugen 2 keer zo ruizig (in plaats van 1,4) is het 41 % in de 50 %-wereld (38 % bij 55 % geproefd).
- **Beslisregel:** gekozen in dezelfde opstelling. Drempel 1 was in elke wereld gelijk aan of net beter dan 1,5 of 2, ook met de stemmen per kant. Drempel 0,75 scheelde hooguit 1 punt. Het gewicht van de sterren (0,5 of 1 stem per halve ster) en van vergelijkingen van één kant (0, 0,5 of 1) maakte weinig uit.
- **Stemmen per kant of opgeteld:** in deze opstelling scheelt het 0 tot 1 punt. Die kent namelijk geen neiging om de nieuwste kop beter te noemen, en die is de reden voor de wijziging. Met de verdeling uit Jelles eigen antwoorden (13 keer beter, 6 gelijk, 2 slechter) en zónder echt verschil: opgeteld wint B in 43 % en A in 17 %, per kant allebei in 23 %.
- **Nieuwe opstelling (27 dec 2026):** `technique-sim.ts` rekent nu met 8 recepten en de lijst uit doc 24. De tabel hierboven is de oude opstelling. De beslisregel van de proef toetst de poort in een eigen wereld (`TRIAL_WORLD`), waarin de proefkandidaat in de helft van de zakken de beste is: altijd Kasuya 7 %, blind paar 39 %, om en om 33 %, met 55 % geproefd 27 % (60 herhalingen).
- **Poort in `series.test.ts`:** om en om ligt minstens 12 punten boven altijd Kasuya, met 55 % geproefd minstens 8 punten, en hooguit 8 punten onder het blinde paar.
- **Grenzen:** de opstelling toetst alleen de techniekproef. Water en maling hebben geen gesimuleerde wereld. Voor die twee is er geen gegeven waarop je zo'n wereld eerlijk kunt bouwen. Daarom zijn ze een proef, geen regel.

## Hoe meten in de praktijk

Na 2 tot 3 weken een export:
- per hefboom het aandeel "doel geraakt" en "fruit gemist", vóór en na de proef;
- hoeveel proeven tot kop 4 kwamen;
- hoe vaak de berekende uitslag werd overschreven.

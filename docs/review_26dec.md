# Brew Console · review 26 december 2026

Vraag van Jelle (26 dec): kijk zonder vooroordeel of alles wat we eerder hebben uitgezocht klopt, bekijk de app in detail, en zeg wat er verbeterd, veranderd, toegevoegd of verwijderd moet worden. Niets verzinnen, jezelf meermaals controleren, en melden waar je tegenaan loopt.

Op `main` (`a69ac11`; appcode `65aa4a3`). Er is niets aan de app veranderd. Gebruikt: de code, de tests, simulaties met de echte engine, alle schermen op telefoon- en breed formaat, de oorspronkelijke bronnen en Jelles export van 26 december (55 koppen; alleen in de werkmap van de sessie, hier alleen totalen). Elke fout hieronder is nagespeeld of op het scherm gezien, tenzij er "gelezen in de code" staat.

## Wat klopt

| Onderdeel | Uitkomst |
|---|---|
| Tests | 475 groen (engine 201, app 274), 0 fout |
| Schermen | alle schermen op telefoon en breed: geen consolefouten, geen verzoeken naar buiten |
| Pakketten | `npm audit`: 0 bekende lekken |
| Recepten tegen de bron | Hoffmann Ultimate, Kasuya, Rao, Wendelboe, Hedrick, Gagné, Howell en Barefoot komen overeen met de oorspronkelijke pagina. April wijkt bewust af (vaste tijden in plaats van wachten tot het bed droogvalt) |
| Water | De SCA-waarden (hardheid 50–175, alkaliniteit 40–70, doel 40) kloppen |
| Molen | −10,1 % per klik uit 50 metingen; 14 van de laatste 20 koppen binnen de verwachte band |

## Fouten

| # | Prio | Wat | Bewijs | Voorstel |
|---|---|---|---|---|
| 1 | H | **Vaste grammen in de gietaanwijzingen.** De timer zegt bij Hoffmann giet 2 "In ongeveer 30 seconden tot 300 g", ook als het recept daar 214 g vraagt | Gezien op het scherm. Ook bij Gagné, Wendelboe, Rao en 6 van de 9 Chemex-recepten (`techniques.ts:141` e.v.) | De grammen uit het recept invullen, met een test die vaste totalen in aanwijzingen afkeurt |
| 2 | H | **Een gewonnen maalproef telt bij elke kop opnieuw.** De klik schuift door in plaats van één stap opzij te gaan | Nagespeeld: Kasuya start 17, grover gewonnen: 19, 20 in plaats van 18; fijner gewonnen: 15, 14, 13, 12, 11 in plaats van 16. Hoffmann op klik 8 zakt naar 6, buiten het eigen adviesbereik van de molen (8–25). `engine.ts`, stap 5 | De voorkeur één keer verwerken en binnen het bereik houden; de test op de klik zelf laten controleren |
| 3 | H | **De uitslag van een proef helpt kop B.** B wordt twee keer met de vorige kop vergeleken, A één keer, en Jelle zegt vaker "beter" (13×) dan "slechter" (2×) | Met Jelles eigen antwoorden en géén echt verschil: B wint 42 %, A 17 %, geen winnaar 41 % | Per kant middelen: 23 / 23 / 54 %. Prijs: een echt verschil van een halve ster in het voordeel van B wordt iets minder vaak gezien (92 → 81 % in de simulatie) |
| 4 | M | **"Wint" is te stellig.** Zonder echt verschil wijst de regel in ongeveer 60 tot 80 % van de gevallen toch een winnaar aan | Simulatie, afhankelijk van de aangenomen ruis | Onderscheid maken tussen een lichte aanwijzing en een duidelijke uitslag |
| 5 | M | **Misleidende melding bij Hoffmann:** "Het einde wijkt af van het doel …" bij 3:23 tegen 3:30, en zelfs als de verwachting precies op het doel ligt | Het doel is één tijdstip, dus de kans "in de band" is altijd 0 (`grind.ts:366`) | Een marge rond een doel dat één tijdstip is |
| 6 | M | **Van techniek wisselen begint bij de klik van de vorige techniek.** Van Hoffmann (klik 8) naar Kasuya geeft klik 12, verwacht 3:43–4:32 | Jelles eigen Kasuya-koppen stonden op 15–17. In een techniekproef krijgt B zelfs de klik van A: Wendelboe op klik 16 verwacht 2:40 tegen een doel van 3:00–3:30 | Beginnen bij de laatste klik van die techniek; in een techniekproef elke kant de eigen klik |
| 7 | M | **Een proefkop kan worden opgeslagen zonder wat de uitslag nodig heeft.** Opslaan kan vanaf stap 2; sterren en "vergeleken met de vorige" komen later | Nagespeeld: vier vroeg opgeslagen proefkoppen geven geen uitslag, en de volgende kop meldt ten onrechte dat er nog een proef loopt | Bij een proefkop die twee vragen eerst, of waarschuwen bij Opslaan |
| 8 | M | **Een waterproef zonder verschil sluit water voor altijd af**, ook voor elke andere zak | Nagespeeld | "Geen verschil" alleen voor die zak laten gelden |
| 9 | L | **De smaaklus stelt water voor zonder smaakreden.** "Bijna" bij het doel is genoeg, ook bij levendig zuur en gemiste body | Nagespeeld | Water alleen bij vlak zuur of gemist fruit |
| 10 | L | **Tijdens een proef doet een andere kopmaat niets**, zonder dat de app dat zegt | Nagespeeld: 350 g gevraagd, recept voor 250 g | Eén zin erbij |
| 11 | L | Sync meldt onleesbare blokken alleen als er verder niets binnenkwam; datums rekenen in UTC, dus vlak na middernacht een dag verschil | Gelezen in de code (`core/sync.ts:101`, `toISOString`) | Melden; lokale datum gebruiken |

## Toevoegen

| # | Prio | Wat | Waarom |
|---|---|---|---|
| 12 | H | **Hoffmann, 1 kop** als eigen techniek: 15 g op 250 g, vijf keer 50 g, laatste giet 1:50–2:00, klaar rond 3:00 | Bron: de beschrijving bij [zijn eigen video](https://www.youtube.com/watch?v=1oB1oDrDkHM). Het recept stond al in `onderzoek_D2_D4.md` (9 nov), maar kwam nooit in de app. De app schaalt nu het recept voor 30 g / 500 g en houdt 3:30 aan. Daarvoor moet Jelle op klik 8 malen, de fijnste stand die de app adviseert, terwijl de bronnen voor de V60 11–18, 13–16 en 14–22 noemen. Jelles maat (357 g water) ligt tussen beide recepten in: schalen blijft een aanname |
| 13 | M | Rune e.a. (2026) als bron bij water | Sterkste bron tot nu toe: waterstofcarbonaat, niet hardheid, dempt zuur en fruit. 60 mg/L gaf geen aantoonbaar verschil, 120 mg/L was net te proeven. Bij Jelles waarde (123) is het verwachte effect dus klein. French press, één koffie |
| 14 | L | Herinnering als de branddatum ontbreekt; Jelles eigen waterbedrijf bij "Snel invullen" | Twee van de vier tegels bij de zak zijn nu leeg |

## Veranderen

| # | Prio | Wat | Waarom |
|---|---|---|---|
| 15 | M | Grafiek op Meer → Molen: de techniek van de laatste kop, of een keuze | Toont nu Kasuya (24 koppen), terwijl alle recente koppen Hoffmann zijn |
| 16 | L | "Je mist dit vaak" in het smaakprofiel pas vanaf twee zakken | Staat er nu op grond van één zak |
| 17 | L | "Nog te proeven" weghalen bij oude koppen | 22 koppen ouder dan een week dragen het label en zijn niet meer te proeven |
| 18 | L | Bronregel bij versheid | "Ontgassen ongeveer een maand" en "verschil na twee weken" staan niet in de samenvattingen van Smrke (2022) en Glöss (2014). De rest van die regels wel |

## Verwijderen

| # | Prio | Wat |
|---|---|---|
| 19 | L | Verouderde teksten: "Osmotic Flow als proef zodra er een betrouwbaar schema is" (`selection-rules.ts:80`, zichtbaar bij het recept), "Hoe proeven, vragen en de timer werken" (`Meer.tsx:281`), "Tik bij elke giet op Doorgelopen" (`Meer.tsx:176`), interne notities bij April en Wendelboe |
| 20 | L | Ongebruikte code: `'strength_pair'`, `PERGER_8020_NOTE`, en commentaar met verkeerde aantallen technieken |

## Eerdere conclusies die ik afzwak

- **"Sinds 29 november gaat het beter" is niet bewezen.** Vlakke koppen 9 van 22 → 0 van 5 (p = 0,14), einde in de band 7 van 14 → 10 van 12 (p = 0,11), doel geraakt 3 van 17 → 1 van 5 (p = 1,00). Het kan toeval zijn, en zak en techniek veranderden tegelijk.
- **Klik en waardering:** onder klik 11 gemiddeld 3,82 sterren (7 koppen), vanaf klik 11 3,81 (16 koppen). Geen verschil te zien.
- **De smaakproeven kunnen maar grote verschillen vinden.** Jelles sterren lopen weinig uiteen (gemiddeld 3,8, spreiding 0,43).

## Waar ik tegenaan liep

- Verve, Stumptown, Blue Bottle en Dunea waren niet te openen; van Smrke en Glöss alleen de samenvatting.
- Vijf Chemex-recepten komen uit transcripten van Jelle en Pull & Pour heeft geen webadres; die kon ik niet tegen de bron controleren.
- Van Waternet klopt de hardheid (7,8 °dH); de alkaliniteit staat niet op de pagina die ik kon lezen.
- Geen test op een echte iPhone.

## Voorgestelde volgorde

1. Fouten 1, 2, 3 en 5, met de verouderde teksten (19). **Gebouwd, zie Uitvoering.**
2. Hoffmann 1 kop (12) en de klik per techniek (6). **Gebouwd, zie Uitvoering.**
3. Proeven betrouwbaarder: 4, 7, 8, 9, 10. **Gebouwd, zie Uitvoering.**
4. De rest: 11, 13 tot en met 18 en 20. **Gebouwd, zie Uitvoering.**

## Uitvoering

### Stap 1 (gebouwd op 26 dec 2026)

| # | Wat er nu gebeurt | Gecontroleerd |
|---|---|---|
| 1 | De grammen en seconden in de gietaanwijzingen komen uit het recept, bij alle 16 recepten | Test over alle recepten en vier hoeveelheden; op het scherm bij Hoffmann en Wendelboe |
| 2 | Een gewonnen maalproef telt één keer: 17 → 18 en dan 18 | Nagespeeld over 8 tot 12 koppen, grover en fijner |
| 2b | Nieuw gevonden bij het bouwen: na elke maalproef bleef de molen op de klik van kop 4 staan, ook als de gewone klik won. Nu gaat hij terug | Nagespeeld bij gewone klik wint, geen verschil en niet geproefd |
| 3 | De uitslag middelt per kant. Zonder echt verschil winnen A en B even vaak (23 %; eerst 17 en 43 %) | Berekend met Jelles eigen verdeling; meetopstelling opnieuw gedraaid |
| 5 | De melding over het einde komt alleen bij een echt verschil met het doel | Test met een verwacht einde rond 3:23 en één dat ver afwijkt |
| 19 | Verouderde teksten en werknotities weg of herschreven | Test over de uitleg bij alle recepten en brandingen |

Alle nieuwe tests zijn ook tegen de oude engine gedraaid, en faalden daar.

**De prijs van 3:** een echt verschil van een halve ster wordt minder vaak gevonden (81 % in plaats van 92 %, simulatie). Daar staat tegenover dat een uitslag voor B nu niet meer komt doordat B vaker beoordeeld wordt.

### Stap 2 (gebouwd op 26 dec 2026)

| # | Wat er nu gebeurt | Gecontroleerd |
|---|---|---|
| 6 | Elke techniek begint op zijn eigen laatste klik. Een nieuwe techniek begint op de klik die het molenmodel verwacht | Simulatie in zes werelden: na een wissel 24 in plaats van 39 s naast het doel (basiswereld) |
| 6 | In een techniekproef heeft B een eigen klik in plaats van die van A | Test over vier koppen; A blijft gelijk, B mag bijstellen |
| 6 | Staat de molen anders dan bij de vorige kop, dan is dat de eerste regel onder "Voor je begint" | Test, en op het scherm |
| 12 | Hoffmann (1 kop) is een eigen keuze naast de Ultimate | Schema in een test tegen de bron; op het scherm in recept en timer |
| – | "Verwacht klaar tussen 3:00 en 3:00" is nu "rond 3:00" | Test |

**Wat niet zeker is.** Op Jelles eigen koppen is het voordeel van de nieuwe klikregel nog niet te meten: 6 wissels, gemiddeld 50 tegen 51 s (doc 13). De eerste klik bij Hoffmann (1 kop) is een schatting uit andere technieken.

### Stap 3 (gebouwd op 26 dec 2026)

| # | Wat er nu gebeurt | Gecontroleerd |
|---|---|---|
| 4 | De uitslag zegt "wint duidelijk" of "Lichte aanwijzing voor …, dit kan ook toeval zijn" | Simulatie van 40.000 proeven per geval: zonder echt verschil heet 2 tot 11 % duidelijk (19 % bij de meeste ruis); eerst kreeg 46 tot 75 % een winnaar zonder voorbehoud |
| 7 | Een proefkop begint met de sterren en de vergelijking. Mist er iets, dan zegt de app dat meteen, met "Nu invullen" | Schermtests, en op het scherm |
| 7 | Vier koppen zonder uitslag gelden niet meer als "er loopt al een proef"; de app zegt hoe je de uitslag alsnog krijgt | Test, inclusief alsnog invullen |
| 8 | Alleen een duidelijke uitslag sluit water voor alle koffie af; anders alleen voor die zak | Test met een duidelijke, een lichte en geen uitslag, op dezelfde en op een andere zak |
| 9 | Een waterproef komt alleen bij een vlakke zuurgraad of gemist fruit, niet bij gemiste body of zoet en niet bij een scherpe kop | Test. Op Jelles koppen geeft de smaaklus op 20 van de 22 momenten een signaal; op 15 daarvan past water |
| 10 | Vraag je tijdens een proef een andere maat, dan zegt het advies dat de maat van kop 1 blijft | Test bij drie recepten en vier maten, en op het scherm |
| 10b | Nieuw gevonden: een ander doel veranderde bij Kasuya halverwege de proef de eerste giet (76 naar 38 g). Nu blijft die van kop 1 | Test bij drie recepten |

**Wat niet zeker is.** De ruis per kop is een aanname, dus de percentages bij 4 zijn een indicatie. Een verschil van een halve ster heet ongeveer de helft van de keren niet "duidelijk".

### Stap 4 (gebouwd op 26 dec 2026)

| # | Wat er nu gebeurt | Gecontroleerd |
|---|---|---|
| 11 | Een blok dat niet opengaat wordt altijd gemeld, ook na een automatische synchronisatie en op Meer | Test met en zonder andere nieuwe blokken, en op het scherm |
| 11b | Nieuw gevonden: na een typefout in de wachtwoordzin zette het toestel toch gegevens op de server, die geen ander toestel kan openen. Het heette "Verbonden", en het toestel met de goede zin kreeg "Controleer de wachtwoordzin". Nu wordt er niets verstuurd en raakt het toestel niet verbonden | Eerst nagespeeld op de oude code; test met twee toestellen |
| 11 | Dagen en maanden volgen de tijdzone van het toestel (leeftijd van de koffie, maandkopjes, naam van de back-up). Een branddatum van morgen wordt geweigerd | Test in Nederlandse tijd, om half één 's nachts, in winter en zomer |
| 13 | Rune e.a. (2026) staat bij Water, met de grenzen erbij: één koffie, French press, en een kleiner verschil als er ook calcium in het water zit | Nagelezen in het artikel |
| 14 | Ontbreekt de branddatum, dan staat dat bij Zetten en bij de zak, met een knop naar het veld. "Staat er niet op" zet de vraag voor die zak uit | Schermtest |
| 14 | Bij "Snel invullen" staat "Mijn waarden": de laatste waarden die je zelf invulde | Test, ook na het kiezen van een voorkeuze |
| 15 | De grafiek bij Molen toont de techniek van de laatste kop, met een keuze uit alle technieken vanaf drie metingen | Test. Op Jelles koppen nu Hoffmann (17 metingen) in plaats van Kasuya (23) |
| 16 | Elk oordeel in het smaakprofiel vraagt drie koppen uit minstens twee zakken | Test. Op Jelles koppen verdwijnt "Je mist dit vaak" vier keer; alle vier kwamen van één zak |
| 17 | "Nog te proeven" staat alleen bij koppen van de laatste zeven dagen | Test. Op Jelles koppen van 24 naar 2 labels |
| 18 | "Ontgassen ongeveer een maand" is weg bij Smrke | Niet terug te vinden in de openbare samenvatting |
| 20 | Ongebruikte code weg; aantallen technieken uit het commentaar | Typecontrole en alle tests |

**Verbetering van punt 18.** De zin over twee weken bij Glöss klopte wel. Hij staat niet in de samenvatting, maar wel in het artikel: "Already after two weeks the difference […] is significantly different". Hij is gebleven, en zegt nu dat het om gemeten aromastoffen gaat.

**Keuze bij punt 14.** Er staat geen knop voor het eigen waterbedrijf in de code. Deze repo is openbaar, en bij veel bedrijven verschilt het water per gebied. "Mijn waarden" komt uit het eigen logboek.

**Wat niet zeker is.** De zeven dagen bij 17 en de twee zakken bij 16 zijn gekozen grenzen, geen gemeten waarden. Blokken die eerder al met een verkeerde zin op de server kwamen, blijven daar staan; de app meldt ze, maar ruimt ze niet op.

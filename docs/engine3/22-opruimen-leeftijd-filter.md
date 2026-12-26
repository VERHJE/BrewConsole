# 22 · Opruimen, leeftijd van de koffie en het filter (review 6 dec 2026, stap 4 en 5)

Code: `engine3/src/engine.ts` (`strengthReasons`), `app3/src/core/rust.ts`, `app3/src/core/voorspelling.ts` (`endByFilter`, `filterTracking`), `app3/src/ui/screens/Zakken.tsx`, `Logboek.tsx`, `Meer.tsx` · tests: `engine3/test/engine.test.ts`, `app3/test/lijsten.test.ts`, `app3/test/filter.test.ts`, `app3/test/leeftijd-filter.ui.test.mjs`

## Stap 4: geen advies dat de app niet kan uitvoeren (R14)

**Wat er stond:** bij een onzekere sterkte schreef de engine "een blind paar met x % verschil in dosis zou het scherper maken". Dat kon de app niet:
- er was geen knop voor zo'n proef;
- sinds stap 1 ligt de dosis tijdens een proef om en om vast.

**Wat ik deed:** ik heb geen sterkteproef gebouwd.
- Het kalibratiepaar komt uit Engine 2 en is in de meetopstelling van Engine 3 nooit getoetst.
- De sterkte leert al van elke kop: je vult in of hij te slap of te sterk was, en de dosis schuift mee.
- Een dosisproef zou daarmee botsen.

**De nieuwe tekst** (`strength.uncertain`): "Je voorkeur voor de sterkte is nog niet zeker. Die wordt scherper met elke kop waarbij je invult of hij te slap of te sterk was."
- Wanneer de tekst verschijnt, verandert niet (`StrengthPlan.calibration`). Op de export van 6 dec was dat alleen bij de Chemex.
- Een test bewaakt dat geen enkele reden nog een blind paar noemt.

Het tweede punt van stap 4 (de proefsoort `grind` krijgt een doel) is in stap 2 gedaan: de maalproef in de smaaklus.

## Stap 5a: de leeftijd van de koffie, met bron

**Wat er stond:** op de zakpagina stond een vuistregel zonder bron, in vijf fases. Daarin stonden onder meer "proeft vaak scherp", "de meeste filterkoffie smaakt nu op haar best" en "een tikje fijner malen kan helpen". Dat laatste ging ook in tegen de molen, die van de echte doorlooptijd leert.

**Nu:**
- De tegel heet "versheid", met twee fases: tot en met 21 dagen "Vers", daarna "Na 3 weken".
- Onder de tegel staat wat de bronnen zeggen, met "Waar komt dit vandaan?" (de bronnen als links).
- Het logboek toont per kop hoe oud de koffie toen was ("39 d · na branding").
- De app past het recept niet aan op de leeftijd: daarvoor is geen gemeten regel.

| Bron | Wat er staat |
|---|---|
| SCA, "Coffee Decoded: What is 'freshly roasted' coffee?" (<https://sca.coffee/sca-news/coffee-decoded-9-fresh-coffee>) | hele bonen gelden "within about three weeks of roasting" als vers; het ontgassen gaat de eerste 20 dagen snel en daarna veel langzamer; in die weken verliest de koffie snel aroma; verse koffie bloeit sterker bij filterkoffie |
| Smrke e.a. (2022), Food Packaging and Shelf Life 33, 100893 (<https://doi.org/10.1016/j.fpsl.2022.100893>) | na het openen van de zak gaat de versheid sneller achteruit; een zak met schroefdop hield het aroma het best vast, een clip, plakband of bewaarbus slechter |
| Glöss e.a. (2014), Chimia 68(3), 179–182 (<https://doi.org/10.2533/chimia.2014.179>) | verpakking met een aluminiumlaag beschermt beter; het verschil in de gemeten aromastoffen is na twee weken al significant (staat in het artikel, niet in de samenvatting) |

Tot 26 dec 2026 stond bij Smrke ook "hele bonen ontgassen ongeveer een maand". Dat is niet terug te vinden in de openbare samenvatting en is weggehaald.

**Op de eigen koppen** (export 6 dec, alleen totalen):
- Alle 7 zakken hebben een branddatum. De koppen zijn gezet tussen 18 en 66 dagen na branding, mediaan 39 dagen.
- "Vlak of fruit gemist" kwam even vaak voor bij alle leeftijden: 4 van 7 tot 28 dagen, 6 van 11 van 28 tot 42 dagen, 4 van 6 daarna.
- Te weinig koppen, en te verstrengeld met de zak, om een verband te zien. Daarom geen regel.

## Stap 5b: het filter

**Wat er al was:**
- Bij Zetten kun je onder Filter het papier kiezen; het formulier onthoudt dat per toestel.
- Bij een ander papier dan de vorige kop staat er een melding.

Op de export van 6 dec had 3 van de 57 koppen een filter. Het filter werd dus vrijwel niet bijgehouden.

**Nu:**
- Op Meer → Molen staat in "Klopte de verwachte eindtijd?" een tabel "Per filter": per filter hoe vaak de kop binnen de verwachte band eindigde, en gemiddeld waar ten opzichte van het midden.
  - Alleen V60-koppen met een gemeten einde.
  - Pas vanaf twee filters met elk minstens 3 koppen (`endByFilter`).
- Houd je het filter niet bij (minstens 5 V60-koppen, geen met een filter), dan staat er één regel hoe je dat aanzet.
- De molen rekent niet met het filter. Dat kan pas als er genoeg koppen per filter zijn. Daarna kan het filter een eigen term in het molenmodel krijgen (zoals de techniek), eerst getoetst in de meetopstelling.

## Contract

Niets veranderd. Er komen geen nieuwe velden of gebeurtenissen bij. Het filter stond al in `brew.plan.legacy.filter` en `brew.actuals.filter`, en de branddatum in de zak.

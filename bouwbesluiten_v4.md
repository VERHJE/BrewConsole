# BREW INTELLIGENCE 2.0 — Bouwbesluiten v4

Vastgelegd bij de implementatie van `Implementatieplan Reparatie v4.0` (19 bevindingen E-01 t/m E-19 uit het expertteam-review `claude_Brew_Engine_Deep_Dive_v1.md`). Dit document is de korte, uitvoerbare samenvatting van de vier Bouwbesluiten die het plan zelf niet nam (§7), plus de scope-/implementatiebeslissingen die tijdens het bouwen zelf nodig waren, en de vier openstaande onderzoeksvragen uit Fase D (§6) — geregistreerd als openstaande vragen, niet als voetnoot.

## Bouwbesluiten (§7 van het reparatieplan — vooraf voorgelegd aan Jelle, akkoord gekregen)

| # | Besluit | Betreft | Genomen keuze | Motivering |
| --- | --- | --- | --- | --- |
| **BB-1** | Worden `POUR_CYCLE_SEC`/`FINAL_DRAWDOWN_SEC` brewer-specifiek? | B-2b | **Ja — gebouwd.** | Zonder dit bleef Chemex een toestel waarvan geen enkel schema in zijn eigen contacttijd-diagnostische band viel. B-2a maakte dat eerlijk (de app geeft de gebruiker niet langer de schuld van zijn eigen schema), maar loste het probleem zelf niet op. Zie "B-2b — de precieze afleiding" hieronder voor de methode, die het plan zelf niet volledig specificeerde. |
| **BB-2** | Mag `helder` (Kasuya fase 1 = 70+50 bij 300 ml) als vertrekpunt-niveau worden toegevoegd naast de twee letterlijk gepubliceerde renderingen `zoet`/`neutraal`? | C-1 | **Ja — gebouwd.** | Twee van de drie standen zijn geen invulling maar bronversies (50+70 en 60+60, beide letterlijk gepubliceerd); alleen `helder` is een gelabelde eigen extrapolatie van een RESOLVED mechanisme — exact het patroon dat `ROAST_GRIND_ANCHOR_FRACTION` al volgt (Bouwbesluit B-2 uit v3), en toetsbaar via de leerlus. |
| **BB-3** | Mag de gemeten retentie ooit de vaste aanname van 2,0 g/g vervangen? | C-5 | **Alleen weergave, geen automatische substitutie — gebouwd.** | Automatische substitutie zou elk receptgetal in de app stilzwijgend wijzigen (non-negotiable N-1). C-5 toont het gemeten getal (vanaf 5 bruikbare metingen) náást de aanname; een expliciete schakelaar om de aanname daadwerkelijk te vervangen is een aparte, latere beslissing die niet in deze ronde is gebouwd. |
| **BB-4** | Moet `ROAST_TEMP_ANCHOR.light` (94–96 °C) omlaag, of blijft het staan met het eerlijkere label uit A-7? | A-7 | **Laten staan met het label — geen receptgetal gewijzigd.** | Verlagen zou een receptwijziging zijn op basis van een tekstredenering; het anker steunt op gangbare praktijk voor lichte brandingen, alleen niet op de specifieke studie (Batali/Ristenpart/Guinard, tot 93 °C getest) waar de oude notitie zich ten onrechte op beriep. A-7 corrigeert daarom alleen de tekst, op de twee plekken waar de tegenspraak stond (`tempBandNote` in `computeRecipe()` én de `#disclaimer`-tekst). |

### B-2b — de precieze afleiding (niet volledig gespecificeerd door het plan)

Het reparatieplan liet de exacte formule voor B-2b bewust open ("arithmetiek op een bestaand evidence-getagd getal... maar vereist expliciet akkoord"). Gekozen methode, toegepast in `brewerPourCycleConstants()`:

- **V60 blijft de referentie** (schaalfactor 1 — de bestaande 30 s/40 s, want V60's eigen 3-pulse Kernrecept-schema (160 s) valt al ruim binnen zijn eigen band van 120–210 s). Voor V60 verandert dus **niets** — geverifieerd: baseline-diff op alle V60-regels is 0.
- Voor elke andere brewer schaalt `POUR_CYCLE_SEC`/`FINAL_DRAWDOWN_SEC` mee met de verhouding tussen de **middens** van de contactTimeGuidance-banden van die brewer en V60 (`chemexMid / v60Mid = 270 / 165 ≈ 1,636`), afgerond op hele seconden. Voor Chemex geeft dat 49 s/65 s in plaats van 30 s/40 s.
- Resultaat: het 3-pulse Kernrecept-schema op Chemex landt nu op 242 s (binnen de band 240–300 s). Schema's met een ander aantal giet-momenten (Hoffmann, 2 pulses, 193 s; Perger, 1 pulse, 144 s) vallen terecht nog steeds erbuiten — D-4 (schemalengte volgt het aantal giet-momenten, niet omgekeerd) blijft dus volledig intact. B-2a's eerlijke melding ("dit schema valt zelf al buiten de band") vangt precies die resterende gevallen op.
- Dit is zelf een vertrekpunt-niveau keuze, geen gepubliceerd getal: een andere aanname over de "typische" pulseCount waarop je kalibreert (hier: 3, de Kernrecept-default) zou een net iets andere schaalfactor geven. Toetsbaar via `tests/brewconsole.pure-logic.test.mjs`, describe-blok "B-2b".

## Openstaande onderzoeksvragen (Fase D, §6 van het plan) — NIET door Claude Code opgelost

Deze vier punten vragen een inhoudelijke beslissing die de PDR §41 hard stop expliciet buiten de implementatie plaatst. Geregistreerd hier als openstaande onderzoeksbrief naar Layer 2/Layer 3, niet als code-taak.

| # | Vraag | Bevinding | Status |
| --- | --- | --- | --- |
| **D-1** | Hoe moeten de twee sensorische vensters (LOWER_STRENGTH_MODERATE_EXTRACTION vs. FULLER_BODIED) eruitzien, zodat elf profielknoppen daadwerkelijk verschillende recepten opleveren? Acceptatiecriterium: de ratio's van de twee vensters moeten minimaal 1,0 verschillen (nu: 15,51 vs. 15,27 → verschil 0,26). Deelvraag: is "fruitig → lagere EY (18–20)" verdedigbaar, of omgekeerd? | E-01 | **Open.** A-3 heeft dit tijdelijk eerlijk gemaakt in de UI (`#profile-scope-note`, gemarkeerd om te vervallen zodra D-1 is opgelost). |
| **D-2** | Onderbouwt "~15–22 g / 5–6 cm bed" (V60_DOSE_CEILING) werkelijk een ONDERgrens, of is 15 g te streng voor een enkele kop op 250 ml? Zo nee: een gelabelde waarschuwing i.p.v. een blokkade. | E-18 | **Onderzocht** (`onderzoek_D2_D4.md`, §2): 15 g blijft de ondergrens; het probleem is dat de app altijd het venstermidden kiest. D2-1 gebouwd (V60 240–415 ml, dosis op de grens, ratio binnen het venster). |
| **D-3** | De dormante beslislaag (`selectRecommendation()`, `computeRecipeFit()`, `computeEvidenceConfidence()` in de engine-bundel): inweven in `computeRecipe()`, of verwijderen? De huidige tussentoestand (bestaat, is getest, wordt niet gebruikt) is de slechtste van de drie opties. | E-10 | **Opgelost — ingeweven** (Implementatieplan v3.0, commit `e128b42`, na dit document): `computeRecipe()` kiest de winnaar nu via `selectViaCanonicalPipeline()`, dat alle drie aanroept. Niets meer te verwijderen (audit BC-26, bevestigd). |
| **D-4** | Batchgrootte schaalt nu strikt lineair op watervolume; eerder onderzoek verbiedt die aanname expliciet. Welke niet-lineariteit is onderbouwd? | §10 van de PDR | **Onderzocht** (`onderzoek_D2_D4.md`, §3): dosis↔water lineair is correct; beddiepte, tijd, maling en warmte niet. Richting onderbouwd, getal niet. D4-1 (tijdsoordeel per hoeveelheid) en D4-2 (richting-hints) gebouwd; D4-3/D4-4 niet. |

**E-14 (branddiepte-resolutie te grof)** is in het reparatieplan zelf al gemarkeerd als "geregistreerd, geen actie" — geen taak, dus hier niet herhaald als open vraag.

## Scope- en implementatiebeslissingen tijdens het bouwen

Plekken waar het reparatieplan een letterlijke `old_str`/`new_str` gaf, maar de daadwerkelijke bestandstoestand of een aanverwant testbestand een net iets andere aanpassing vroeg dan het plan expliciet aankondigde. Geen van deze wijzigt een receptgetal buiten wat de betreffende taak zelf al beoogde.

**A-7 — de tegenspraak stond niet letterlijk hetzelfde geformuleerd op de twee plekken.** Het plan noemt één exacte zin die op twee plekken zou voorkomen (`tempBandNote` en de `#disclaimer`-tekst). In de werkelijke bestandstoestand kwam de aanklagende clausule ("de band loopt daarom niet stilzwijgend door tot 96°C alsof dat wél getest is") maar op één plek letterlijk voor; de disclaimer-tekst bevatte een korter afgeknipte variant van dezelfde onterechte claim. Beide zijn gerepareerd met inhoudelijk dezelfde correctie (het 94–96 °C-anker ligt zelf boven het geteste bereik), in bewoording aangepast aan de bestaande zin ter plekke.

**A-6 raakt een bestaande test die de plan-auteur niet had voorzien.** Een reeds bestaande pure-logic-test regexte de basisratio met een letterlijke punt (`/^1:17\.[4-7]$/`) — een toevallige bijvangst van de oude inconsistentie die A-6 nu juist repareert. De regex is bijgewerkt naar een komma; de numerieke intentie (orde van grootte 17,4–17,7 / 17,2–17,5) is ongewijzigd.

**C-1's eigen testvoorstel had een niet-geverifieerde rounding-aanname.** De plan-tekst geeft een multi-volume-invariant-test (`[270, 300, 340, 380]` ml) die fase-1-water vergelijkt met een naïef afgeronde 40%-verwachting. Bij 270 ml wijkt dat af van de al bestaande, door C-1 ongewijzigde afronding-op-vijftal van `phaseWater` (108 → 110 g). De test is aangepast om diezelfde, al bestaande afrondingsconventie te volgen — geen appcode gewijzigd.

**B-4 + C-1 raken drie bestaande tests die het plan zelf niet in §8.2 noemt.** Naast de vier tests die §8.2 expliciet vervangt (de "schijnkeuze-detectie"-suite), bleken drie tests in de suite "Schijnkeuze-samenvoeging" de oude `PROFILE_MERGE_GROUPS`-vorm (met `zoet` erin) te coderen: `canonicalProfileKey()`, `visibleProfileKeys()` en `displayScoreFor()`. Bijgewerkt naar de nieuwe groep (`klassiek`/`vol_rond`, zonder `zoet`) — mechanisch gevolg van de taak, geen zelfstandige beslissing. Twee kernflow-smoke-tests (het aantal zichtbare profielknoppen op V60, en het aantal tweeling-notities in `#profile-grid`) zijn om dezelfde reden bijgewerkt (9→10 zichtbaar; 0→4 tweeling-notities, want B-4 detecteert nu ook de twee eerder gemiste groepen `fruitig_clean`/`bloemig_delicaat` en `sirooprig_vol`/`evenwichtig_flex`, die niet zijn samengevoegd tot één knop en dus terecht een zichtbare notitie krijgen).

**A-5 — `sizeWarning`-veld in `buildFallbackRecipe()` volledig verwijderd, niet op `''` gezet.** Het plan is op dit punt intern dubbelzinnig geformuleerd ("laat `sizeWarning: ''` staan in `buildFallbackRecipe()` niet bestaan — verwijder daar ook"); gelezen als een instructie om het veld in de fallback-tak te verwijderen (in `computeRecipe()` zelf blijft het veld bestaan met een altijd-lege waarde, voor compatibiliteit met bestaande lezers).

## Wat hierdoor niet verandert

Ongewijzigd, zoals §0.3 (non-negotiables) en de regressiematrix (§9) van het reparatieplan vereisen: de engine-bundel is byte-identiek; `computeMethodAdvice()`, `buildReasoningLines()`, de seed-boondata, OCR, de brouwtimer/wake-lock-logica en de PWA/service-worker-cachestrategie zijn niet aangeraakt (geen `CACHE_VERSION`-ophoging). Alle bestaande FORBIDDEN-edge-tests (`hardnessNudge`/`alkalinityNudge` → `{temp:0}`) blijven groen. Back-ups van schemaVersion 1 t/m 4 laden allemaal zonder verlies; export→import→export is rondgang-identiek (getest in `kernflow.smoke.test.mjs`).

## Testresultaten

131/131 tests groen (`node --test tests/*.test.mjs`), over vier bestanden — zie `docs/archief/implementatierapport_v4.0.md` voor de volledige uitsplitsing per taak.

---

# Bouwbesluiten — Implementatieplan Bypass v1.0

Vastgelegd bij de implementatie van `Implementatieplan Bypass v1.0` (`claude_Implementatieplan_Bypass_v1.md`), onderbouwd door `claude_Research_Brief_Bypass_v1.md`. Bindend zodra hier vastgelegd, zoals het plan zelf aangeeft (§0). Fase A + B + C gebouwd; Fase D (persoonlijk bypass-model, bypasswater-type als segmentsleutel) en Fase E (doel-TDS) zijn bewust niet gebouwd — zie "Niet gebouwd" hieronder.

## Besluiten (§5 van het plan — vooraf voorgelegd aan Jelle, akkoord gekregen)

| # | Besluit | Genomen keuze | Motivering |
| --- | --- | --- | --- |
| **Bouwscope** | Alleen Fase A, A+B, A+B+C, of nog niet bouwen? | **Fase A + B + C.** | Repareert zowel de onjuistheden/het datagat (A+B) als voegt de instelbare keuze toe (C) — de gebruiker wil niet alleen eerlijkheid, ook de zelf-te-kiezen 20/30/40%-stap en proef-en-vul. |
| **Oude bypass-loggingen** | Uit de normale leercorrectie halen, of laten meetellen zoals nu? | **Eruit halen.** | Vóór audit H7 was het percentage procesafhankelijk (25–37,5%) en niet meer te reconstrueren; sowieso is bypass een andere techniek dan waar de normale maalcorrectie voor gemeten wordt (vervuilingsregel 4). Kanttekening: dit kan `n` onder `LEARNING_MIN_N` laten zakken — `learningCorrectionText()` benoemt dat nu expliciet. |
| **Chemex-scope** | De concentraat/bypass-knop bij Chemex verbergen, of laten staan met een experimenteel-label? | **Verbergen (BP-9).** | Geen enkele gevonden bron (Drip Roast's V60-bypassgids, de patenten, de competitieroutines) gaat over Chemex — een label zou nog steeds een knop tonen voor een niet-onderbouwde combinatie. `bypassMethodSupported`-guard in `computeRecipe()` blijft de eigenlijke garantie tegen stille toepassing. |

## Wat is gebouwd

**Fase A — eerlijkheid.** Label "Intensiteit" → "Concentraat + bypass (optioneel, experimenteel — alleen op V60)"; de "...normale sterkte"-claim geschrapt (met volledig volumeherstel is de kop hooguit even sterk bij gelijke extractie, RB §4.4) en vervangen door een expliciete RESEARCH_GAP-toelichting; het eenzijdige "doorgaans iets fijner/warmer"-advies vervangen door een neutrale weergave van de tegenstrijdige bronnen (RB E6/E7, beide CONTESTED); de interne toeschrijving aan "Scott Rao's bypass-techniek" gecorrigeerd (Rao publiceert over batchbrouwen/bed-diepte, niet over deze V60-smaaktechniek — RB §3); een experimenteel-kaart toegevoegd (PDR §27: hypothese/verwacht effect/mogelijk voordeel/risico/evidence-niveau/vertrouwen), hergebruikt de bestaande `.prep-intel-card`-vorm.

**Fase B — data-integriteit.** `RECORD_SCHEMA_VERSION` 4→5: nieuwe, additieve velden `bypassPct`/`pourWaterG`/`bypassPlannedG`/`bypassActualG`/`bypassMoment` op elke logging (oude records blijven `null`, niets met terugwerkende kracht aangevuld). `learningEligibleEntries()` sluit elk bypass-record uit (vervuilingsregel 4). Brew Mode's dubbelzinnige "aanvullen tot X g totaal" vervangen door een expliciete weeginstructie (dripper eraf, tarreren) plus "proef-en-vul". Klaar-scherm toont nu de werkelijke brewer-ratio bij bypass (`renderBrewLogHonestSummary()`) en onderdrukt het in/buiten-oordeel op de contacttijdband (die is afgeleid voor vol volume). Triage-diagnose bij de bypass-vraag uitgebreid met de tweede mogelijke oorzaak (extractieverlies in de geconcentreerde fase), eerste zin ongewijzigd.

**Fase C — instelbaar percentage + proef-en-vul.** `BYPASS_PCT_OPTIONS = [20, 30, 40]`, chiprij Uit/20%/30%/40% (elke optie toont zijn eigen brouwratio), vervangt het vaste 30%. `bypassAdvice(pct)` klemt op deze drie waarden; `computeRecipe()` kreeg het percentage als 13e, optioneel parameter (default 30, dus alle ±85 bestaande testaanroepen met 12 argumenten blijven ongewijzigd correct). Moment-keuze (achteraf/vooraf) stuurt welke weeginstructie Brew Mode toont. `bean.lastBrew` onthoudt het gekozen percentage (oude records zonder percentage: 30% als UI-beginstand, nooit teruggeschreven).

**Niet gebouwd (Fase D/E, buiten deze bouwronde):** het persoonlijke bypass-leermodel (eigen "emmertjes" per percentage, met dezelfde terugvalladder als het boontype-model) en het bypasswater-type als segmentsleutel (BP-7) — vereist een eigen UI-veld en leerlus-uitbreiding die niet is meegenomen in Fase A+B+C. Doel-TDS-modus (Fase E) is uitgesteld zolang er geen refractometer-workflow is (PDR §23: de normale gebruiker heeft geen TDS-meting nodig).

## Wat hierdoor niet verandert

`computeRecipe()`-uitvoer bij `bypassEnabled=false` blijft op elk gouden-snapshot-volume/profiel/branddiepte-combinatie byte-identiek (baseline-diff leeg na elke commit). Dosis, ratio, temperatuur en maalstand blijven volledig onafhankelijk van bypass en van het gekozen percentage. De FORBIDDEN-edge-garantie uit audit H7 blijft volledig intact: proces, branding, experimenteel-vlag en waterchemie sturen het bypasspercentage nooit — alleen het expliciete, door de gebruiker gekozen percentage doet dat.

## Testresultaten

383/383 tests groen (`npm run qa`), inclusief 5 nieuwe tests specifiek voor dit plan (`bypassAdvice()`-klemgedrag, `computeRecipe()`'s 13e argument, vervuilingsregel 4, de Chemex-hide-guard, en een volledige rondgang met 40% bypass van percentagekeuze tot opgeslagen logvelden).

# Bouwbesluit — halve sterktestap (diag-2026.2)

Vastgelegd bij de wijziging die uit een gebruikersmelding kwam: de standaard miste de heldere, fruitige smaak; het advies "een stap lichter" (−8% koffie) was te slap; er bestond geen stand daartussen om te kiezen of om geadviseerd te krijgen.

## Besluit (vooraf voorgelegd aan Jelle, akkoord gekregen)

| # | Besluit | Genomen keuze | Motivering |
| --- | --- | --- | --- |
| **Halve stap** | Alleen zelf kunnen kiezen, of ook als advies? | **Kiezen én advies.** | Alleen kiezen laat de adviesketen in een doodlopende straat: na een hele stap die te ver ging, zei de app "herhaal deze stand eerst" of ging hij helemaal terug naar de standaard — de kop die het doel al miste. Het midden is dan de logische volgende test. De stapgrootte is de helft van de bestaande 8% (eigen keuze, geen evidence-claim, net als de hele stap). |

## Wat is gebouwd

- **Kiezen:** `strengthAdjust` loopt over −1, −½, 0, +½, +1 (dosis −8%, −4%, standaard, +4%, +8%; watervolume blijft gelijk). `computeRecipe()` rondt af op het halve-stappenraster; de dosisklem (15–22 g, B-1) blijft gelden en meldt een klem zoals voorheen. De chiprij op het receptscherm heeft vijf standen.
- **Advies:** zit je op −8% of +8% en wijst het oordeel terug naar standaard ("te slap" / "te sterk", of "slechter dan de vorige"), dan adviseert de app eerst de halve stap (±4%) i.p.v. "herhaal" of helemaal terug. Bij "veel te slap/sterk" blijft het een hele stap terug. Een halve stap wordt nooit direct weer teruggedraaid (hysteresis). Is de halve stap niet haalbaar (geen effect op de dosis), dan geldt het oude gedrag. Een stap loopt nooit dwars over standaard heen (`landStrength()`).
- **Teksten:** "Een halve stap sterker/lichter: ~4% meer/minder koffie (van → naar in gram)", met uitleg waarom het midden (`halfway` / `halfway_worse`).
- `DIAGNOSIS_RULESET_VERSION` `diag-2026.1` → `diag-2026.2`. De advies-poort (≥20 getest, ≥65% gelukt, ≤15% schade) filtert niet op versie en telt een halve stap als elke andere stap mee.

## Wat hierdoor niet verandert

Elk bestaand recept (standaard en ±8%) blijft byte-identiek (golden fixtures, B-1-sweep, FORBIDDEN-edges en break-it-matrix lopen nu ook over ±4% en blijven groen). Advies vanaf standaard, na "veel te …" en bij maalstappen is ongewijzigd. De blinde helder-proef (A/B) blijft 0 tegen −8%.

**Vervolg (op verzoek):** de opt-in "Voortaan bij Helder & fris…" zet voortaan een halve stap (−4%, `AB_LIGHTER_STEP`) in plaats van een hele (−8%, dat bleek te slap). De opt-in blijft een eigen, bewuste keuze na de blinde proeven en wordt nooit vanzelf aangezet; de proef zelf vergelijkt nog steeds met één hele stap lager.

**Vervolg 2 (op verzoek):** ook de blinde helder-proef vergelijkt nu standaard met −4% (`AB_LIGHTER_STEP`), zodat wat getest wordt gelijk is aan wat de opt-in zet. Elke proef bewaart zijn `variantStep`; proeven tellen alleen mee voor de stap waarmee ze gedaan zijn. Oudere proeven (zonder `variantStep`, gedaan met −8%) blijven bewaard maar tellen niet mee voor het oordeel over −4%; de proefkaart meldt dat. Een al aangezette voorkeur blijft aan.

## Testresultaten

808/808 tests groen (`npm run qa`), inclusief 12 nieuwe pure tests (advieskeuzes, landing op het raster, teksten, dosis, poortstatistiek) en 2 browsertests (vijf chips op één regel, volledige cyclus −8% → halve stap → ingesteld → getest "beter" → houd zo).

# Expertreview oktober 2026 — Sprint A (fouten en vertrouwen)

Uit de expertreview van oktober 2026 (bevindingen R-01 t/m R-22). Sprint A raakt geen receptgetal en geen adviesregel; akkoord gekregen om te starten.

| # | Wat was er mis | Wat is gebouwd |
| --- | --- | --- |
| **R-01** | Een gelogde kop opnieuw openen ("← Terug naar timer" → "Proeven & loggen") toonde een lege proefkaart; opslaan overschreef proefkaart, advies en bevestiging. | `openBrewLogEntry()` vult de kaart uit het bewaarde record (`tastingDraftFromRecord()`, `actualsModeOfRecord()`) en toont het bewaarde advies. |
| **R-05** | "Bloemig & delicaat (Hedrick-methode)" en "Naar Hedrick's aanpak", terwijl de engine Hedrick nooit maakt. | Teksten eerlijk gemaakt; de tekstentest controleert nu dat een profielbeschrijving alleen een bronnaam noemt als de engine dat schema ook maakt. |
| **R-06** | Wie zonder boon begon, kon nergens alsnog een boon koppelen; de leerlus deed dan niets. | Boonkiezer (`openBeanPicker()`) op het receptscherm en na opslaan, met snel een boon aanmaken (alleen een naam; branding en profiel van het recept). `linkBrewToBean()` koppelt achteraf met dezelfde bijwerkingen als bij het zetten. |
| **R-07** | "Zet deze boon" (boondetail) liep altijd via het methode-advies en vroeg het profiel opnieuw. | Na de eerste kop gaat de boondetail direct naar het recept (`brewBean()`); op de bonenkaart heet de tweede knop dan "Anders zetten →". Een profiel gekozen in het advies wordt het profiel van de boon. |
| **R-08** | Een "check eerst"-advies verdween na het Klaar-scherm. | De boon bewaart het (`pendingCheck`) tot de volgende gelogde kop; Home en het receptscherm tonen het. |
| **R-16** | "Gezet zoals gepland?" werd makkelijk overgeslagen; de kop telde dan niet mee. | Opslaan zonder bevestiging vraagt het nog één keer: "Ja, opslaan", "Anders…" of "Weet ik niet, toch opslaan". |
| **R-17** | De brander werd de boonnaam; "250g" werd niet herkend. | Nieuw veld Brander; `extractRoasterFromText()`, `extractBagSizeFromText()`; regels in hoofdletters worden netjes gemaakt. |
| **R-18** | Na een boon opslaan via de Bonen-tab stond er toch "← Methode". | `showScreen(…, { keepTabRoot })`. |
| **R-19** | Klaar-scherm toonde de plantemperatuur als resultaat. | Label "Temp. (plan)". |
| **R-21** | Bonenkaart was een knop met knoppen erin; alkaliniteitseenheid zonder label. | De boonnaam is de knop; de kaart vangt alleen de tik eromheen. Label toegevoegd. |

# Expertreview oktober 2026 — Sprint B (de smaaklus sluiten, diag-2026.3)

Vooraf voorgelegd en akkoord gekregen: "Zet opnieuw" mag je vorige kop exact herhalen (herziet besluit C2 "sterkte per keer"), en de adviesregels mogen naar diag-2026.3.

## Besluiten

| # | Besluit | Gebouwd |
| --- | --- | --- |
| **R-02 / "Mijn recept per boon"** | "Zet opnieuw" herhaalt je vorige kop: maalstand (de bevestigde werkelijke klik, anders de geplande) en sterkte, naast methode, water en bypass. | `bean.stands[methode]` = de stand van de laatst gelogde kop (`standFromRecord()`, `updateBeanStand()`; een oudere kop overschrijft niets). `brewAgain()` zet hem; een klaargezette stap verandert daarna precies één ding. Receptscherm: "jouw stand" in de tegels en een kaart met "Terug naar het basisrecept". Na een kop van 2/5 of een "check eerst" vraagt die kaart of je liever het basisrecept wilt. Via het methode-advies begin je bewust opnieuw (C2 blijft daar gelden). Ook op de Chemex onthoudt dit jouw klik. "Zet je beste kop opnieuw" zet nu ook de maalstand van die kop. |
| **R-03** | "Droog/wrang" blokkeert het advies alleen bij een goede sterkte; een sterkteklacht krijgt zijn dosisstap met een giettip. Bitter + droog + vlak zuur (zonder water dat de zuren dempt) = waarschijnlijk overextractie → 1 klik grover. "Te sterk" met alleen een zwakke aanwijzing voor overextractie (bv. alleen bitter) → eerst minder koffie. | `diagnoseTasting()` (`flat_over`), `recommendNext()`. |
| **R-04** | Na een kop die het doel net niet haalde (of 4 of minder): "Wat miste je?" — meer fruit/helderheid → halve stap lichter; meer body → halve stap sterker; meer zoetheid → 1 klik fijner (niet bij bitter); minder bitter → 1 klik grover. Bij "meer fruit" eerst het water als dat de zuren dempt (alkaliniteit > 70); bij een zak van meer dan 3 weken na branden komt er een eerlijke versheidstip bij (`old_fruit`, geen receptfix: die bestaat niet). Een duidelijk extractie- of sterktesignaal gaat vóór de wens; geen heen-en-weer. | `TASTING_MISSED`, `missedQuestionApplies()`, `goalStepFor()`; de stap verschijnt alleen in de proefkaart als hij erbij hoort. |
| **R-09** | Een geslaagde kop (4/5) mag je verfijnen, maar alleen als je zelf zegt wat beter kan; zonder antwoord blijft het "Houd dit recept zo". | `recommendNext()` (`refine`). |
| **R-10** | "Houd zo" dat bij de volgende vergelijkbare kop weer geslaagd was, telt apart als "bevestigd". De poort en de drempels veranderen niet. | `adviceOutcomeStats().keep`, getoond onder Statistieken. |

## Effect, gemeten met een virtuele proever

30 virtuele bonen (beste klik 13–18, beste sterkte −8% … +8%), elke kop door de echte adviesmotor:

| | Komen tot rust | Op hun beste kop (5/5) | Gem. koppen |
| --- | --- | --- | --- |
| Vóór (terug naar start na elke kop, diag-2026.2) | 7 / 30 | 1 | — |
| Alleen onthouden (diag-2026.2) | 20 / 30 | 1 | — |
| Onthouden + diag-2026.3 + "Wat miste je?" | 30 / 30 | 30 | 4,7 |

Een model is geen echt panel: de richting is duidelijk, de precieze getallen niet. De simulatie staat als vaste test in `tests/dial-in-review.test.mjs` (minimaal 27/30).

## Wat hierdoor niet verandert

Geen enkel engine-receptgetal (golden fixtures, FORBIDDEN-edges en de break-it-matrix zijn ongewijzigd groen). Proces, hoogte en water sturen nog steeds geen receptgetal. De advies-poort (≥20 getest, ≥65% gelukt, ≤15% slechter) is ongewijzigd; Fase 5 blijft dicht tot die gehaald is.

# Expertreview oktober 2026 — Chemex standaard 500 ml (R-11)

Akkoord gekregen (receptgetal: de standaardhoeveelheid). De Chemex start voortaan op 500 ml i.p.v. de engine-standaard van 300 ml (dezelfde als de V60): een dun bed in de grote kegel loopt te snel door, wat de app zelf al als "klein brouwsel" meldde. Dosis en ratio volgen uit hetzelfde doelvenster (500 ml → 28,8 g, 1:17,4). Daarbij: op de Chemex staat de maalgraad niet meer dubbel ("middelgrof middelgrof"), en zonder bekend klikgetal zegt de tegel dat de app jouw klik onthoudt als je hem na het zetten invult (zie R-02). Een overlay die niet bij de hoeveelheid past (Rao Chemex tot een vast maximum) toonde een interne Engelse engine-code; die wordt nu in gewone taal uitgelegd.

# Expertreview oktober 2026 — ideeën 5, 6 en 7 (deze zak, per brander)

Gekozen uit de brainstorm. Geen van drieën verandert een receptgetal of adviesregel.

- **Drinkvenster per zak (idee 5).** Bewust de bestaande versheidstabel: "uitgerust" = dag 7 t/m 21 na branden (`drinkWindowFor()`). Op de boondetail als vuistregel, nooit als meting ("Proef zelf"), met de rustdagen ervoor en een melding als je meer koppen over hebt dan dagen in het venster. Een roast-afhankelijk venster is bewust niet gebouwd: dat zou de versheidsmelding op het receptscherm tegenspreken.
- **Deze zak (idee 6).** Aantal koppen, gemiddeld oordeel, voorraad en de beste kop van de zak (`bagSummaryFor()`, `bestCupOf()`), met "Zet deze kop opnieuw" (inclusief de maalstand, zie R-02). Bij een lege zak: bewaar deze stand voor als je de boon opnieuw koopt.
- **Per brander (idee 7), alleen weergave.** Nieuw veld Brander op de boon (zie R-17). Op de boondetail en onder Statistieken: hoeveel bonen en koppen van die brander, gemiddeld oordeel, en waar je goede koppen meestal lagen t.o.v. de startklik (`roasterSummary()`). Dit stuurt bewust niets: leren uit je koppen (een startklik per brander voorstellen) hoort bij Fase 5 en wacht op de adviespoort.

# Expertreview oktober 2026 — aanrechtmodus (idee 20)

Gekozen uit de brainstorm. De timer krijgt een aanrechtmodus: de giet-instructie ("Giet tot 120 g", "Wacht · 0:18") groot en leesbaar op afstand, de "Bed droog"-knop groter, en de minder belangrijke regels (lopend totaal, giet-snelheid) weg. Op een liggende tablet staat de wijzerplaat links en de instructie rechts. Standaard aan vanaf 700 px breed (tablet), standaard uit op een telefoon; met "Aanrechtmodus" op het timerscherm per toestel aan of uit te zetten (een per-toestel voorkeur in de browseropslag). Welke instructie er staat en wanneer, verandert niet. De verdere vormgeving komt mee in de visuele review.

# Expertreview oktober 2026 — Sprint C (tempo, voorbereiding, water, één smaakvraag)

Uit het verbeterplan van de review; geen receptgetal en geen adviesregel veranderd.

| # | Besluit | Gebouwd |
| --- | --- | --- |
| **R-14** | Giet-snelheid als een rustig straaltje: 4–8 g/s. Boven ±8 g/s roer je het bed op; het oude label ("~6–17 g/sec") kwam van een aangenomen 5–15 s per giet. Het schema (de starttijden) blijft gelijk. | `POUR_RATE_GPS`, `pourTimeLabel()`: per giet de giettijd bij 4–8 g/s ("~8–15 s"); een giet met een gepubliceerd eindmoment (Hoffmann) toont zijn eigen venster. De timer houdt "Giet tot …" vast zolang de giet bij 6 g/s duurt (`pourSecFor()`, minstens 5 s) en toont "+60 g in ~10 s". Vervangt `ASSUMED_SINGLE_POUR_SEC`. |
| **R-15** | De klok start niet meer direct vanaf het receptscherm. "Naar de timer" opent een klaar-check (filter spoelen, koffie en maalstand, weegschaal op 0, watertemperatuur) met "Start de klok"; het brouwsel (v6-record) ontstaat pas bij die tik. ▶ doet hetzelfde, ↻ brengt je terug naar de klaar-check, weggaan vanuit de klaar-check vraagt geen bevestiging. | `timer.armed`, `startBrewClock()`, `brewReadyItems()`, `renderBrewReady()`; de maalstand komt uit dezelfde bron als de maaltegel (`prepGrindValue()`). |
| **R-13** | Eén smaakvraag i.p.v. "profiel" (scherm) + "doel" (chips op het receptscherm). Het smaakscherm vraagt "Wat wil je proeven?": **Helder & fris** = heel_fruitig (Kasuya 4:6 met een grotere eerste giet, iets minder koffie) en doel Helder & fris; **Gebalanceerd** = klassiek (gelijke beurten), zonder aparte doelvraag op de proefkaart; **Rond & vol** = zoet (Kasuya 4:6 met een kleinere eerste giet) en doel Rond & vol. Alle drie bestaande profielen: geen nieuw receptgetal. Daaronder optioneel een gietstijl (Hoffmann, Rao, April, Snel/Perger, Basisrecept), met zijn eigen recept en zonder smaakdoel; een stijl met een naam staat er alleen als hij op die methode een eigen schema heeft (April en Rao niet op de Chemex). Profielen zonder eigen recept (vol_rond = klassiek, bloemig_delicaat, sirooprig_vol) staan niet meer als keuze; bonen die er een hebben werken door. Via het methode-advies volgt het doel uit het gekozen profiel (`goalForProfile()`). | `TASTE_CHOICES`, `STYLE_CHOICES`, `styleChoicesFor()`, `tasteDetail()` (de uitleg per smaak komt uit het recept zelf), `choiceTwinLabels()` (op de Chemex: "zelfde recept als …", het verschil zit dan in de proefkaart), `setGoalForChoice()`. De doel-chips op het receptscherm zijn weg; de samenvatting bovenaan noemt de smaak. |
| **R-12** | Water vroeg en concreet, zonder receptgetal. Bij je eerste boon één keer: "Welk water gebruik je?" met Dunea, Waternet, PWN (Andijk), "ander waterbedrijf of flessenwater" (naar Instellingen) en "Ik meng 1:1 met gedemineraliseerd water". Alleen bedrijven met één gepubliceerde, stabiele samenstelling; de waarden komen uit hun eigen kwaliteitsrapporten en de bron staat erbij. Bij Helder & fris met water dat veel buffert (> 70 mg/L CaCO3) één regel op het receptscherm met de mengtip. | `WATER_COMPANY_PRESETS` (Dunea ±170 mg/L HCO3 / 1,4 mmol/L, rapporten 2021–2024; Waternet 207 / 1,38, jaaroverzicht 2025; PWN Andijk 136 / 1,35, Q1 2023), `waterTipFor()`, `openWaterAsk()` (één keer, `brewconsole_water_asked`). |

**Correctie die hierbij hoort (R-12):** de adviesmotor keek naar de alkaliniteit van je kraanwater zonder de verdunning. Wie 1:1 mengde, kreeg dus bij een vlakke kop toch "Check eerst je water". Het advies gebruikt nu het water dat je echt gebruikte (`effectiveAlkalinityCaCO3()`, uit de watersnapshot van de kop). De regel zelf en de grens (70) zijn ongewijzigd.

**Gevolg om te weten (R-13):** wie Helder & fris kiest, krijgt op de V60 het Kasuya-schema met de grotere eerste giet en begint op 350 ml (de standaard van dat profiel); de blinde proef staat dan op het receptscherm, waardoor dat scherm langer is dan bij Gebalanceerd. Een boon met een eerdere combinatie (bijv. Klassiek + doel Helder & fris) houdt die bij "Zet opnieuw".

# Expertreview oktober 2026 — Sprint D (data en code)

| # | Besluit | Gebouwd |
| --- | --- | --- |
| **R-20** | Alles staat alleen in de browseropslag van één toestel. (1) Na je eerste gelogde kop vraagt de app de browser om blijvende opslag (`navigator.storage.persist()`; niet eerder, want Firefox vraagt daarvoor toestemming). (2) Op Home een rustige herinnering als je laatste back-up 30+ dagen oud is (of er nooit een was en je eerste gegevens 30+ dagen oud zijn), pas vanaf 3 gelogde koppen; "Later" houdt het een week stil; "Back-up maken" exporteert meteen. (3) Instellingen → Data toont of de opslag blijvend is, hoeveel er in gebruik is (van de ±5 MB die een browser meestal toestaat, met "bijna vol" vanaf 80%) en wanneer je laatste back-up was. | `backupReminderDue()` (puur, getest), `renderHomeBackupReminder()`, `requestPersistentStorage()`, `storageStatusText()`, `markBackupDone()` (`brewconsole_last_backup_at`). Geen gegevens verlaten het toestel. |
| **R-22** | Historisch commentaar uit de code. Alle 303 commentaarblokken met een geschiedenismarkering (NIEUW, FIX, HERZIEN, BIJGEWERKT, UITGEBREID, HERAUDIT) buiten de gebundelde engine zijn één voor één herschreven tot het *waarom van vandaag* (bronnen, invarianten, grenzen en verwijzingen naar tests en besluiten blijven staan); 19 blokken zonder actuele uitleg zijn weg. Twee commentaren die niet meer klopten zijn gecorrigeerd (reset start als nieuwe gebruiker, niet met voorbeeldbonen; de "Verfijn"-sectie is altijd bereikbaar). De oorspronkelijke teksten staan woordelijk in `docs/codegeschiedenis.md`. Het app-bestand is ±95 kB kleiner (1,05 MB → 0,96 MB). De engine-bundel blijft ongemoeid: die wordt gegenereerd uit de TypeScript-bron. Afspraak voortaan: geschiedenis hoort in deze bouwbesluiten, in de code alleen het waarom. | `docs/codegeschiedenis.md`. Geen gedragswijziging: alle 877 tests groen. |
| **R-22 (staat per boon)** | Wat per boon hoort, staat sinds Sprint B op de boon: maalstand en sterkte (`bean.stands`, R-02), het smaakdoel (`bean.goal`), methode/water/bypass (`bean.lastBrew`), een klaargezette stap (`pendingAdjust`) en een openstaande check (`pendingCheck`). De ±40 overige globale variabelen zijn formulier-, filter-, timer- of opslagstaat die bewust per sessie of per toestel geldt. Ze naar modules verhuizen is een herstructurering zonder gebruikerswinst in één bestand zonder build-stap; niet gedaan. | — |

# Visuele en UX-audit "Calm Precision" — fase 1 (vóór release)

Uit de roadmap van de audit (document "Visuele & UX-audit — Calm Precision"), fase 1 "Moet vóór release": VA-01 t/m VA-10, plus VA-18 en VA-19. Geen receptgetal, geen adviesregel en niets in de engine-bundel veranderd. Keuze van Jelle bij VA-07: roast zelf kiezen (niets voorgekozen), proces standaard "Weet ik niet".

| # | Besluit | Gebouwd |
| --- | --- | --- |
| **VA-01** | Tekst op de timerfoto krijgt eigen kleuren, los van het thema: de foto en de scrim zijn altijd donker, dus ook in het lichte thema lichte tekst. | Tokens `--on-photo`, `--on-photo-dim`, `--on-photo-faint`, `--on-photo-accent` voor instructie, subregel, klaar-check, bed-droog-hint, lopend totaal, giet-tip, eindnotitie en titel. |
| **VA-02** | De foto is sfeer, de tekst het instrument: de foto gedimd (`brightness(.55)`) en de scrim in het midden donkerder, zodat geen instructie op de witte kegel of de lichte voet staat. | `.brew-hero-img`, `.brew-hero-scrim`; `.brew-bg` heeft een donkere grond. |
| **VA-03** | Lichtthema-contrast herijkt. De gevulde primaire knop krijgt eigen tokens per thema (`--primary`, `--primary-hover`, `--on-primary`), hover alleen bij een echte muis; `--copper-light` in licht #7A4A1F; tekst in gevaarkleur via `--danger-text`. Smaaktags en wielcategorieën dragen hun kleur als stip, de tekst blijft in tekstkleur (een gele of lichtgroene tag was onleesbaar op wit). | `--tag-color` + `::before` op `.bean-tag` en `.flavor-cat-name` (`flavorTagChipsHtml()`, `renderFlavorTagChips()`); uitkomst in de adviesketen als rand i.p.v. gekleurde tekst. |
| **VA-04** | Receptscherm: eerst titel en boon, dan de vier hoofdgetallen, dan hoogstens één melding onder "Voor deze kop"; alle andere meldingen achter "Waarom dit recept?" (met het aantal in de kop). Volgorde: je gekozen stap, (een lopende blinde proef of "voortaan zwakker"), check eerst, jouw stand, beste kop, leercorrectie, hypothese, watertip, (uitnodiging blinde proef), feit uit je data, tweelingnotitie. Statusmeldingen zonder actie ("nog geen leercorrectie", het feit uit je data, de tweelingnotitie) komen nooit bovenaan. | `prepNoteOrder()`, `arrangePrepNotes()` (verplaatst alleen; de meldingen worden gevuld zoals voorheen). |
| **VA-05** | Aanrechtmodus op tablet en desktop (liggend, ≥ 900 px): het brouwscherm gebruikt tijdens het zetten de hele breedte; de instructie schaalt met haar kolom (container query, `clamp(44px, 10.5cqi, 92px)`); getal en eenheid breken nooit af ("240 g" niet-afbrekend, de tekst zelf blijft gelijk); Stop rechtsboven op het brouwscherm; badge, balk, pil en knoppen op één linkeras. | `keepUnitsTogether()`, `.nobr`, CSS onder `#screen-brew[data-counter="on"]`. |
| **VA-06** | Scanresultaat in een kolom, binnen het scherm. | `.process-note.scan-review`. |
| **VA-07** | Naam en roast verplicht; leeg opslaan maakte stil een "Naamloze boon" op Medium. Melding in tekst onder het veld (`role="alert"`, gekoppeld via `aria-describedby`), `aria-invalid` op het naamveld, focus naar het eerste ontbrekende veld. Geen roast voorgekozen (die stuurt temperatuur en maling); proces standaard "Weet ik niet" i.p.v. Washed. Bestaande bonen bewerken verandert niets aan hun waarden. | `validateBeanForm()`, `setBeanFieldError()`; scancontrole zegt "kies hieronder de branding" als de roast niet herkend is. |
| **VA-08** | Invoervelden op 16 px (`--fs-body`): iOS zoomt dan niet in bij focus. | `.form-input`. |
| **VA-09** | Eén focusbeheer voor alle vijf dialogen (bevestiging, watervraag, bonenkiezer, waterhoeveelheid, zetstap): focus erin bij openen (bij de bevestiging op de veilige keuze), Tab blijft binnen de dialoog, Escape = annuleren/later/sluiten, focus terug naar de opener. | `openDialog()`, `closeDialog()`, één `keydown`-listener. |
| **VA-10** | Eén woordenlijst. De naam in `PROFILE_INFO` is wat je ziet: een smaak (Helder & fris, Gebalanceerd, Rond & vol) of een gietstijl (Hoffmann, Rao, April, Snel (Perger 80/20), Basisrecept). Een stijl met smaakdoel heet "Helder & fris · Hoffmann". "Fresh & Clean", "Heel fruitig", "Fruitig & Clean", "Klassiek" e.d. staan nergens meer op het scherm. Twee stijlen zonder smaakkeuze houden een Nederlandse naam: Bloemig & delicaat, Sirooprig & rond. **Voorstel ter vaststelling door Jelle** (zo vroeg de audit). | `profileLabel()`, `profileDirectionLabel()`, `beanProfileLabel()`; `choiceLabelForState()` gebruikt dezelfde functie. Gebruikt op recept, proefkaart, logboek, bonenkiezer, boondetail, bonenformulier en advies. Een test borgt dat `TASTE_CHOICES`/`STYLE_CHOICES` exact de `PROFILE_INFO`-namen gebruiken. |
| **VA-18** | De actieve rij in "Volledig schema" kreeg nooit een markering: de JS zet het attribuut zonder waarde, de CSS zocht `="true"`. | Selector `[data-active]` / `[data-done]`. |
| **VA-19** | Na "Start de klok" terug naar boven (de klok en de eerste instructie in beeld) en de focus op de pauzeknop. | `startBrewClock()`. |

**Gemeten na de bouw** (dezelfde meetscripts als de audit, Chromium):

- Contrast: tekst onder 4,5 : 1 (zonder foto als achtergrond) van 18 naar 0 plaatsen in het donkere thema en van 169 naar 0 in het lichte, over dezelfde 54 schermopnamen. Daarvoor ook het favorietenhartje: `--berry` donker #D27089, de hartjesknop op de boonfoto een donkerder vlak.
- Tekst op de timerfoto: het slechtste 5%-contrast onder de instructie was 1,75 : 1 (klaar-check, iPhone SE); nu overal ≥ 6,3 : 1, mediaan ±17 : 1.
- VA-04: op de iPhone (390 × 844) staan bij zes combinaties (drie bonen, drie smaken zonder boon) alle getallen boven de knoppenrij, met niets tussen titel en getallen. **Nog niet op de iPhone SE (375 × 667):** daar valt de onderste getallenrij 80–160 px onder de knoppenrij. Dat vraagt compactere tegels; buiten het acceptatiecriterium, voor fase 2.
- VA-05: op 1024 × 768, 1180 × 820, 1366 × 1024 en 1440 × 900, in de fasen klaar, gieten, wachten en doorlopen: de instructie op één regel (55–79 px), geen losse eenheid, Stop rechtsboven (20 px van de rand, direct onder de kopregel van de app), instructie, subregel, badge en pil op één linkeras, geen horizontale scroll.
- VA-09: focus start op "Nee, doorgaan", Tab en Shift+Tab blijven in de dialoog, Escape sluit zonder te stoppen en de focus staat weer op Stop.
- VA-19: na "Start de klok" op de iPhone SE en liggend: scrollpositie 0, de klok in beeld, focus op de pauzeknop (was: klok 104–367 px boven beeld).

## Testresultaten

896 tests groen (`npm run qa`), waarvan 19 nieuw: 12 in `tests/visual-fase1.test.mjs` (woordenlijst, getal + eenheid, meldingsvolgorde) en 7 browsertests in `tests/kernflow.smoke.test.mjs` ("Visuele audit fase 1": VA-04, 05, 07, 09, 10, 18, 19). Aangepaste bestaande tests: de helper `saveBean()` vult nu de verplichte naam en roast (Medium, de oude stille standaard); de scancontrole verwacht de nieuwe teksten; de leercorrectie-tests klappen "Waarom dit recept?" open en controleren dat "nog geen leercorrectie" niet bovenaan staat; de Fase 7-test kiest Washed en Gebalanceerd nu zelf.

# Visuele en UX-audit "Calm Precision" — fase 2 (rust en vertrouwen)

Uit dezelfde roadmap, fase 2: VA-11 t/m VA-17, VA-20, VA-21, VA-26, VA-29, VA-30, VA-32 t/m VA-34, plus kans K1 (de timer als instrument). Geen receptgetal, geen adviesregel en niets in de engine-bundel veranderd (de bundel is byte-gelijk aan die van fase 1). Keuzes van Jelle: productnaam **Brew Console**; de tab Smaakprofiel **verbergen zolang er geen smaakdata is**; "Zet deze boon" gaat **direct naar het recept**; de tabbalk **verdwijnt tijdens een taak**.

| # | Besluit | Gebouwd |
| --- | --- | --- |
| **K1 · VA-15** | De timer is een instrument. Geen woordmerk of themaknop erboven; de foto vult het hele scherm, ook op iPad en desktop; de inhoud staat in een rustige kolom (max. 560 px). In de aanrechtmodus (liggend, ≥ 900 px) blijft de volle breedte. Stop staat rechtsboven. | CSS onder `.app[data-state="brew"]`; `.brew-bg` zonder hoeken. De oude `:has()`-regel voor de aanrechtmodus is weg. |
| **VA-16** | Elk gegeven één keer in beeld. De klaarstand heeft één startactie ("Start de klok"; ▶ en ↻ pas na de start). De voortgangsbalk naast de badge "giet 1/3" is weg. Tijdens het wachten noemt de subregel de fase ("Bloom — laat het water zakken") en staat het volgende doel alleen in de pil. | `#screen-brew[data-armed]` verbergt ▶/↻; `.brew-pour-progress` (opmaak, CSS en JS) verwijderd. |
| **VA-17** | Pauze herkenbaar zonder kleur: het label "Gepauzeerd" in de klok, "▶ Hervat" op de knop, ring en instructie gedimd. De schermlezer hoort "Gepauzeerd" via de stapregel. De aanrechtmodus-knop is een echte schakelaar. | `setPauseBtnLabel()`, `#screen-brew[data-paused]`, `#dial-paused`; `.counter-toggle` met `role="switch"` en `aria-checked`. |
| **VA-14** | Home heeft één gevulde knop: "Zet opnieuw" op de kaart Je volgende kop, of "Nieuw brouwsel starten" als er nog geen volgende kop is. De rij snelkeuzes eronder (een derde startpunt) is weg. In de bonenstrip beginnen alle foto's op dezelfde hoogte. Lege start: één uitnodiging met "Boon toevoegen". Op het methodescherm staat de titel direct onder de koprij; de kaart Je volgende kop staat onder de methodekeuze. | `.home-cta--primary`, `#home-empty-hint`; `#home-chip-row` verwijderd. |
| **VA-12** | Logboek compact: elke kop is één regel (datum · methode · oordeel · wat je veranderde · adviestitel), die openklapt tot de volledige kaart. Hartje als tikdoel van 44 px; "Zet je beste kop opnieuw" als secundaire knop. | `renderBrewLogEntryCard()` met `<details class="brewlog-entry-details">`. |
| **VA-13** | Bonenkaart rustig: foto, naam (met ♥ als favoriet), één regel met proces · roast · versheid · voorraad, hoogstens drie smaaktags als tekst (+N), en één actie: "Zet opnieuw · V60" als er een vorige kop is, anders "Zet deze boon". Verwijderen staat op het boondetail. Zoekveld en sortering onder elkaar. | `.bean-card-go`, `#bean-detail-delete-btn`. |
| **VA-11** | De tab Smaakprofiel verschijnt pas als de boon smaakdata heeft (keuze Jelle). | `renderBeanDetailRadar()` zet `hidden` op de tab. |
| **VA-26** | Het thema volgt het systeem, tenzij je zelf kiest: Instellingen → Weergave (Systeem / Licht / Donker). De themaknop in de koprij is weg. `theme-color` is gelijk aan `--bg`. Een klein script in de `<head>` zet het thema vóór de eerste weergave (geen flits). Wie vroeger zelf wisselde, houdt die keuze; wie nooit wisselde, volgt voortaan het systeem. De back-up neemt "systeem" mee. | `themePref()`, `applyThemePref()`, `setThemePref()`, `loadTheme()` met een `matchMedia`-luisteraar; `<script id="theme-boot">`. |
| **VA-29 · VA-30** | Geen tabbalk tijdens een taak: recept, timer en proefkaart tot je die opslaat (keuze Jelle). Terug gaat via de terugknop; na het opslaan komt de balk terug, ook als het formulier blijft staan omdat er nog antwoorden open zijn. De kop van de proefkaart is compact (vinkje naast de titel, de drie getallen op één regel), zodat vraag 1 met alle opties op een iPhone SE in beeld staat. De knoppenrij op het recept zit zonder balk tegen de onderrand. De tabbalk is 94% dekkend (was 72–78%) en de overgang boven de knoppenrij is 8 px (was 30%), zodat er geen tekst doorschemert. | `isTaskScreen()`, `syncNavbar()` (vanuit `showScreen()` en `setBrewLogMode()`), `.app[data-task]`, token `--surface-bar`. |
| **VA-34** | "Zet deze boon" (bonenkaart, boondetail, en "Zet opnieuw" zonder vorige kop) gaat direct naar het recept, met de roast en het smaakprofiel van de boon (keuze Jelle). Past de boon ongeveer even goed bij twee smaken, dan eerst kort de smaakkeuze, met een regel die beide noemt. Zonder bekende roast of profiel: het adviesscherm zoals voorheen. Het adviesscherm blijft bereikbaar via "Niet zeker?"; een boon kiezen op dat scherm werkt als voorheen (BC-01). | `brewBeanDirect()`; `applyAdvice({ toProfile, tieNote })`; `#profile-tie-note`. |
| **VA-32** | Toegankelijkheidsstructuur. Sectiekoppen zijn `<h2>` (31 labels), de adviesketen `<h3>`; een `:where(h2,h3)`-reset houdt het uiterlijk gelijk. De timertitel is een `<h1>` die de focus krijgt bij openen, dus aangekondigd wordt. De tabs (boondetail, logboek) volgen het ARIA-tabpatroon: `aria-controls`, `role="tabpanel"`, één tabstop, pijltjes, Home en End; de themakeuze is een radiogroep met één tabstop en pijltjes. Tikdoelen ≥ 44 px: Stop, de hartjes, verwijderen, de smaakcategorieën, "meer"-knoppen, de rijen van de receptentabel, de keuzes op de proefkaart en de waterschuif. | `wireDetailTabs()`, `selectDetailTab()`. |
| **VA-33** | Eén productnaam (Brew Console, ook in `package.json`) en één stem. Weg: "Familiar. Refined. Extraordinary." (nu "Vertrouwd. Verfijnd. Bijzonder."), "Brew stoppen?", "Fine-tunet", "loggings" (nu "(gelogde) koppen"), "het engine-geldige venster" (nu "Past bij dit recept: 240–415 ml."), "leercorrectie" (nu "maalcorrectie"), "boontype + methode", "werkelijke stand" (nu "gemalen op klik 15"), "schema-tijd (niet gemeten)" (nu "volgens schema 3:30"). Decimale komma in klikken; "Backup" wordt "Back-up". | Alleen tekst; `prepNoteIsStatusOnly()` volgt de nieuwe zin. |
| **VA-20** | Eén knopfamilie. Elke gevulde knop draagt `.btn-primary` (minimaal 52 px hoog, `--radius-md`, de sansletter, de primaire tokens); `.btn-primary--sm` en `.pill-cta` zijn 44 px. Eén secundaire stijl voor `.btn-secondary`, `.advisor-primary`, `.advisor-link` en `.bean-use-btn`: oppervlak, koperen rand, sansletter. De serif blijft voor titels. De back-upknoppen staan op een smalle telefoon onder elkaar, zodat het label op één regel blijft. | Eén canonieke regel voor `.btn-primary, .start-btn, .pill-cta, .advice-cta`. |
| **VA-21** | Tokens in plaats van losse waarden. Eén `[hidden]`-regel voor de hele app (35 losse reparaties weg); één `body::before`; 68 kleurliteralen vervangen door tokens (`--copper-a02…a35`, `--ink-a00…a90`, `--glow-*`, `--rate-1…5` e.d.); 16 vaste hoeken naar `--radius-*`. Inline stijlen in de opmaak van 165 naar 8 (alle 8 datagestuurd, zoals de tagkleur). Een omzetting maakte de rode rand om de dosis onvoorwaardelijk; teruggezet naar alleen bij "bijna op", met een test. | `tests/design-system.test.mjs` (lint, draait mee in `npm run qa`). |
| **VA-27 (meegenomen)** | De waterschuif kreeg het koperaccent in plaats van systeemblauw. De tekst was al aangepast onder VA-33. | Eén regel CSS. |

**Gemeten na de bouw** (dezelfde meetscripts als de audit, Chromium):

- Contrast: 0 teksten onder 4,5 : 1 (zonder foto als achtergrond) over 54 schermopnamen (27 schermen × licht en donker), net als na fase 1.
- Tekst op de timerfoto (5 fasen × 4 formaten × 2 thema's, 208 metingen): allemaal boven de norm. Kleine tekst ≥ 5,2 : 1, de grote instructie ≥ 4,4 : 1 (norm 3), mediaan 12,3 : 1. **Lager dan na fase 1 op de iPad** (instructie liggend in de fasen doorlopen en klaar 5,6–7,0 → 4,4): de foto vult daar nu het hele scherm, dus de instructie staat boven een lichter deel van de kan. Nog ruim binnen de norm; een iets sterkere scrim op brede schermen kan in fase 3.
- Tikdoelen onder 44 px op de hoofdschermen: van 76 (audit) naar 1. Die ene is het selectievakje "Ik meng mijn kraanwater", dat binnen een label van 44 px hoog staat; het label is het tikdoel.
- K1: op iPhone, iPhone SE, iPhone liggend, iPad staand, iPad liggend en desktop, in de klaarstand en tijdens het gieten: geen koprij, geen tabbalk, de foto vult het scherm en er is geen horizontale scroll.
- VA-30: op de iPhone SE kost de vaste onderrand op het recept nu de knoppenrij (± 76 px, was ± 138 px). De vier hoofdgetallen (water, koffie, maalgraad, temperatuur) staan nu ook op de iPhone SE boven de knoppen; dat was het open punt van VA-04. Ratio en brouwtijd vallen er net onder.
- Klaarstand op de iPhone SE: "Start de klok" staat zonder scrollen in beeld (onderkant 662 van 667 px).
- Knopteksten op 375 px: geen enkel label breekt af of wordt afgekapt. De knoppen met icoon en label, kaarten met titel en uitleg, en de bypasskeuzes met percentage en ratio staan bewust op twee regels.

**Open punten:** de controle met VoiceOver op een echte iPhone (VA-32 [H]); de scrim op brede schermen (hierboven); "Meer over deze maalstand ↓" is een tekstlink die in de smalle tegel op twee regels staat.

## Testresultaten

918 tests groen (`npm run qa`), waarvan 22 nieuw: 8 in `tests/design-system.test.mjs` (de lint voor VA-20 en VA-21: geen losse kleur buiten de themablokken, geen statische inline stijl, één `[hidden]`-regel, geen ongedefinieerde custom property, hoeken via tokens, één `body::before`, elke gevulde knop `.btn-primary`, knoppen in de sansletter) en 14 browsertests in `tests/kernflow.smoke.test.mjs` ("Visuele audit fase 2": K1/VA-15 op twee formaten, VA-16, 17, 14, 13, 12, 11, 26 met toetsenbord, 29/30 op de iPhone SE, 34 met een bijna-gelijke boon, 32, 33, 20, en de rode rand om de dosis). Aangepaste bestaande tests: een helper `navTo()` tikt de tabbalk als die zichtbaar is (tijdens een taak is hij weg); een helper `expandLogEntries()` klapt de logregels open voordat een test de inhoud leest; de timertests verwachten de nieuwe wachtregel, "Start de klok" na ↻ en de schakelaar (`aria-checked`); de thematest gaat via Instellingen; verwijderen van een boon gaat via het boondetail; boondetail → recept is direct; de VA-19-test van fase 1 meet liggend (844 × 390), omdat de klaarstand op de iPhone SE nu niet meer scrolt; en de teksttests volgen de nieuwe woorden ("gemalen op klik", "volgens schema", "gelogde koppen", "maalcorrectie").

# Visuele en UX-audit "Calm Precision" — fase 3 (afwerking)

Uit dezelfde roadmap, fase 3: VA-22 t/m VA-25, VA-27, VA-28, VA-31 en VA-35 t/m VA-47. Geen receptgetal, geen adviesregel en niets in de engine-bundel veranderd (byte-gelijk aan fase 2). Keuzes van Jelle na een vergelijking van schermopnamen: getallen in de **tekstletter** (VA-43), **kleurstalen** voor bonen én roastkaarten (VA-47/28/40), en op het smaakscherm **alleen koper** (VA-23).

| # | Besluit | Gebouwd |
| --- | --- | --- |
| **VA-22** | Eén iconenset. Geen emoji of losse tekens meer in knoppen en labels (☕ 🔍 📷 🧪 🔔 🗑️ ⬇️ ⬆️ 🌸 ⚠ ✎ ↻ weg; het hartje en de camera zijn lijniconen). Alle lijniconen tekenen met 1,7 px, ook als ze groter of kleiner getoond worden (`vector-effect: non-scaling-stroke`); er waren vijf lijndiktes. `★ Beste kop` en `✓` blijven: dat zijn tekstletters in inhoud. | `HEART_ICON`, `HEART_ICON_FILLED`, `CHECK_ICON`, `.icon`. |
| **VA-23** | Smaakscherm: geen eigen kleur per smaak of stijl meer; iconen neutraal, koper alleen voor de gekozen regel (ook het bolletje op het receptscherm). De intro is één zin; wat je keuze wel en niet verandert staat achter "Wat verandert je keuze?" (de tekst zelf is gelijk gebleven, de test op eerlijke UI-teksten blijft gelden). | `.profile-icon`, `.more-info`. |
| **VA-24** | Boonformulier: labels van 14 px, uitleg als hulptekst onder het veld, "optioneel" klein en in de gewone letter, een kortere en gedempte scan-disclaimer. Smaaknotities: een zoekveld en twaalf suggesties (eerst je gekozen notities, dan wat je het vaakst koos, aangevuld met veelvoorkomende notities). Het volledige SCA-wiel (139 notities, met het smaakdiagram) staat achter een knop; een keuze daar en in de suggesties is dezelfde. Enter in het zoekveld verstuurt het formulier niet. | `flavorQuickTags()`, `renderFlavorQuick()`, `toggleFlavorTag()`, `setFlavorWheelOpen()`. |
| **VA-25** | Water in Instellingen: velden en uitkomsten zichtbaar, de uitleg achter "Hoe vind ik dit?", de keuzelijst voor verdunning over de volle breedte (niet meer afgekapt). De regel "pH: niet in te vullen" toonde iets wat niet kan; die zin staat nu in de uitleg. De herkomstregel is korter. | `#water-howto`. |
| **VA-27** | (Al in fase 2: koperen schuif en de tekst "Past bij dit recept".) Nu ook overal: selectievakjes, keuzerondjes en schuiven in koper. | `accent-color`. |
| **VA-28** | Boondetail: een kleine kop (kleurstaal, naam, herkomst, hartje) en direct daaronder "Zet deze boon" als primaire knop, boven de vouw op 390 × 844. De gegenereerde beschrijving (die naam, herkomst en labels herhaalde) is weg; feiten zonder waarde (de "—"-rijen) worden niet getoond. "Bewerken" en "Boon verwijderen" staan onderaan. | `#bean-detail-swatch`, `.bean-detail-head`. |
| **VA-31** | Statistieken: onder de 20 geteste stappen geen percentage ("100%" na één test las als een oordeel), wel "1 van 1" en een balk naar 20. Alleen weergave; de adviespoort zelf is gelijk. | `.gate-progress` in `renderAdviceOutcomeSection()`. |
| **VA-35** | Desktop en iPad liggend: de zijbalk loopt over de volle hoogte; alleen de actieve bestemming is gemarkeerd ("Zet" was altijd koper en vet); knoppen en lopende tekst hoogstens 720 px breed; Home vanaf 1100 px in twee kolommen (je kop links, je bonen rechts als raster). | `.home-main`, `.home-side`. |
| **VA-36** | iPad staand: recepttegels in één rij even hoog; op Home vanaf 700 px de bonen als raster dat de breedte vult. | `#stats-grid{align-items:stretch}`. |
| **VA-37** | Splash: de laadbalk die animeerde terwijl er niets laadde is weg (de tagline was al Nederlands, VA-33). | — |
| **VA-38** | De ring staat bij het openen van de timer meteen leeg (hij draaide 0,9 s terug van vol); een sprong terug (nieuw brouwsel, reset) gaat zonder overgang. De gloed ademt niet meer doorlopend, alleen drie keer tijdens de voorwaarschuwing vóór een giet. | `setDialFill()`, `.dial-wrap.pre-alert`. |
| **VA-39** | Recept: "Kies een boon" op een eigen regel (de knop van 44 px maakte de regelafstand ongelijk); tabelkop "Erbij" in plaats van "Water erbij"; daardoor staat "Klaar — laten doorlopen" in de iPad-zijkolom op één regel. | — |
| **VA-40** | Roastkaarten: de kleurstaal is het beeld; de keuze herken je ook zonder kleur, aan een dubbele koperen rand en een vinkje. Op de telefoon een lijst; vanaf 700 px vijf kaarten naast elkaar. | `renderRoastGrid()`. |
| **VA-41** | Adviesblok: de titel is "Maal 1 klik fijner"; de klikken staan één keer, in de tegels Nu → Volgende. Elders (Home, logboek) houdt de titel de klikken, want daar zijn geen tegels. | `titleShort` uit `recommendationTexts()`. |
| **VA-42** | Klaarstand en proefkaart: 14 px tussen "Proeven & loggen" en "Volledig schema"; tegellabels op één regel ("Temp." met eronder "gepland"). | — |
| **VA-43** | Getallen buiten de timer in de tekstletter met even brede cijfers; de eenheid kleiner en gedempt (17,3 g, 300 ml, 94–96 °C). De timer en het woordmerk blijven monospace. | `.unit`. |
| **VA-44** | Selectievakje "Ik meng mijn kraanwater": 24 px en koper. | — |
| **VA-45** | Een lange badge breekt tussen woorden af in plaats van buiten beeld te lopen (de bypass-badge eindigde op 424 px bij een scherm van 390). | `.badge`. |
| **VA-46** | Hover alleen met een echte muis: alle 25 hover-regels staan onder `@media (hover:hover)`, zodat op iOS na een tik geen hoverkleur blijft hangen. Een lint bewaakt dat. | — |
| **VA-47** | Bonen zonder eigen foto krijgen een kleurstaal van hun roastgraad met hun initialen (lijst, Home, boondetail), geen stockfoto die op een foto van de zak leek; lichte stalen met donkere letters, donkere met lichte. De vijf roastfoto's (874 kB) zijn uit de repository en uit de offline-cache; `CACHE_VERSION` gaat van 2 naar 3, zodat ze ook uit de cache van bestaande gebruikers verdwijnen. Een eigen foto per boon is kans K10 (fase 4). | `roastSwatchHtml()`, `beanInitials()`; `sw.js`. |

**Gemeten na de bouw** (dezelfde meetscripts als de audit, Chromium):

- Contrast: 0 teksten onder 4,5 : 1 (zonder foto als achtergrond) over 54 schermopnamen, licht en donker. Tekst op de timerfoto: 208 metingen, alle boven de norm (ongewijzigd t.o.v. fase 2).
- Tikdoelen onder 44 px op de hoofdschermen: 1, het selectievakje van 24 px dat binnen een label van 44 px staat.
- VA-24: het boonformulier volledig uitgeklapt was 9,5 schermhoogtes op 390 × 844; nu 3,97 (norm ≤ 4). Het volledige smaakwiel komt daar bovenop als je het opent.
- VA-28: "Zet deze boon" staat op 390 × 844 boven de vouw; geen "—"-rijen.
- VA-35: op 1440 × 900 is geen knop breder dan 720 px (was 802 px); precies één bestemming gemarkeerd.
- VA-38: de ring bij het openen van de timer: was een dashoffset van 10 → 565 in 0,9 s (vol naar leeg); nu vanaf het eerste beeld 565 (leeg).
- VA-45: met bypass aan en alle blokken open geen horizontale overloop (de lange badge eindigt op 340 px bij een scherm van 390).
- Knopteksten op 375 px: geen label breekt af of wordt afgekapt; "Niet zeker? Advies bij je boon →" is daarvoor korter geworden. "Meer over deze maalstand ↓" is een tekstlink in een smalle tegel en staat op twee regels (open punt uit fase 2).
- De offline-cache is ±874 kB kleiner (vijf roastfoto's).

**Open punten:** de controle met VoiceOver op een echte iPhone (uit fase 2), de scrim op brede schermen (uit fase 2), en de hover-staat op een echte iPhone (VA-46 [H]). Een eigen foto per boon is kans K10 (fase 4).

## Testresultaten

932 tests groen (`npm run qa`), waarvan 14 nieuw: 3 in `tests/design-system.test.mjs` (geen emoji in knoppen, labels of uitklapkoppen; één lijndikte voor lijniconen; elke `:hover` binnen `@media (hover:hover)`) en 11 browsertests in `tests/kernflow.smoke.test.mjs` ("Visuele audit fase 3": VA-22, 23, 24, 25, 28, 35, 36, 37/38, 39/42/43, 44/27, 45). Aangepaste bestaande tests: de fototest controleert nu de kleurstalen (lijst, Home, boondetail, roastkaarten; geen `<img>`); de servicewerkertest gebruikt cache `brew-console-v3` en een andere foto; de pH-regel staat in de uitleg (VA-25); de statistiektest verwacht "1 van 1" zonder percentage en een voortgangsbalk (VA-31); de adviestitel is "Maal 1 klik fijner" met de klikken in de tegels (VA-41); en receptgetallen staan in de tekstletter, de timer in monospace (VA-43). De lint kent `--swatch` (zet het element zelf, net als `--tag-color`) en `border-radius: inherit`.

# Knoppen in gedraaid koper (Knoppenlab, sterkte "subtiel")

De knoppen waren plat en één kleur. Uit het Knoppenlab (drie richtingen, daarna drie sterktes van gedraaid koper) is gekozen voor **gedraaid koper, subtiel**: het materiaal van een koperen waterkoker of draaiknop, met draaisporen en een zachte glans, maar rustig genoeg dat de tekst en het recept het belangrijkste blijven. Alles is CSS: gelaagde verlopen, geen afbeeldingen, geen nieuwe afhankelijkheden.

| Knop | Wat het is | Waar |
|---|---|---|
| **Primair** (Start, Opslaan, Hervat, adviesknoppen; `.btn-primary`) | Een koperen staaf: fijne draaisporen in de lengte, een cilinderverloop van licht boven naar donker onder, een lange reflectie die naar de randen zwakker wordt, een facetrand (licht boven, donker onder) en een korte slagschaduw. Tekst licht gegraveerd. Bij indrukken rolt de lichtband mee naar beneden en zakt de knop 1 px. Zonder verloop (oude browser) blijft het `--primary`. | `.btn-primary, .start-btn, .pill-cta, .advice-cta` |
| **Timer: pauze** | Een koperen draaiknop: een geslepen ring (licht van linksboven), een vlak met concentrische draaisporen, een vierlobbige reflectie die bij hover en indrukken een paar graden meedraait, en een gegraveerd icoon. Gepauzeerd wordt het de pil "Hervat" in dezelfde staaf als de primaire knop. | `.brew-controls #pause-btn` |
| **Timer: Home en Reset** | Dezelfde knop in donker brons, zodat de pauzeknop de enige koperen blijft (één primaire actie per scherm). | `#home-btn, #reset-btn` |
| **Secundair** | Alleen de rand is gedraaid metaal (licht boven, donker onder); het vlak blijft het oppervlak. De destructieve knop in Instellingen blijft rood. | `.btn-secondary, .advisor-primary, .advisor-link, .bean-use-btn` |

Hetzelfde metaal in beide thema's (koper verandert niet van kleur als het licht anders is); alleen de slagschaduw is in het lichte thema warmer en lichter. Hover alleen met een muis (VA-46); met "minder beweging" geen overgang. De reflectie draait en rolt via de geregistreerde eigenschappen `--rot` en `--roll` (`@property`). Alle kleuren staan als tokens in `:root` (`--metal-*`, `--knob-*`, `--bronze-*`).

**Gemeten** (Chromium, 390 × 844, licht en donker, per pixel in de tekstzone): knoptekst `--on-primary` op het gerenderde koper minstens 6,1 : 1 in rust en 4,6 : 1 ingedrukt (de donkerste plek); op de Hervat-pil 5,0 : 1. Het icoon op brons 5,8 : 1. De rekenkern is ongewijzigd.

**Testresultaten:** 936 tests groen (`npm run qa`), waarvan 4 nieuw in `tests/kernflow.smoke.test.mjs` ("Gedraaid koper (knoppen)": de staaf en het meerollen bij indrukken; de draaiknop, brons en de gepauzeerde staaf; de metalen rand van de secundaire knop; geen overgang met minder beweging).

# Knoppen in champagnekoper en zachtere blokranden

Na het gedraaide koper (hierboven) vond Jelle de horizontale draaisporen te druk. Op basis van een voorbeeld (een plaat geborsteld champagnekoper) is het herzien:

| Wat | Was | Nu | Waar |
|---|---|---|---|
| **Primaire knop** (en "Hervat") | Koperen staaf met horizontale draaisporen en een reflectie in de breedte. | **Egaal champagnekoper**: één verloop dat in het midden licht is (#C9A676) en naar boven en onder donkerder wordt (#84613F), met de **borstelstructuur** van het voorbeeld: lange, fijne verticale haarlijnen. De facetrand en schaduw blijven. Bij indrukken rolt de lichtband nog iets mee (half zo ver als eerst). | `--metal-bar`, `--metal-grain`; `.btn-primary` |
| **Timer: pauze** | Oranjekoperen draaiknop. | Dezelfde gedraaide knop (concentrische sporen) in champagnekoper, zodat hij bij de primaire knop hoort. Home en Reset blijven brons. | `--knob-*` |
| **Secundaire knop** | Rand in oranjekoper. | Rand in champagnekoper. | `.btn-secondary` e.a. |
| **Informatieblokken** (Je volgende kop, Back-up, het adviesblok, "Volgende keer" bij het recept) | Rand in vol koper. | Zachtere rand: koper op 40 % dekking. Keuzes (geselecteerde roast, chip, stap) houden vol koper, want daar betekent de rand "dit is gekozen". | `--block-accent-border` |

De borstelstructuur is uitgerekte ruis (SVG `feTurbulence`, hoge frequentie in de breedte, heel lage in de hoogte), als ingebouwd beeld in `:root`, met `background-blend-mode: overlay` over het verloop: 50 % grijs verandert niets, lichter en donkerder geven de haarlijnen. Geen afbeeldingsbestand, geen afhankelijkheid.

**Gemeten** (Chromium, 390 × 844, licht en donker gelijk):

- Kleurverloop over de knophoogte: #96724B → #C9A676 (midden) → #AB865C; het voorbeeld loopt van #7D5B3F aan de rand naar #CAA676 in het midden.
- Structuur: spreiding per rij 6,7–7,7 (op een schaal van 255); het voorbeeld 3,7–7,7.
- Knoptekst `--on-primary` tegen elk afzonderlijk pixel van de structuur in de tekstzone: minstens 5,1 : 1 in rust en 4,7 : 1 ingedrukt; gemiddeld 7,4 : 1. Om dat te halen zijn de flanken van het verloop iets lichter dan in het voorbeeld en rolt de lichtband bij indrukken maar half zo ver.

**Testresultaten:** het blok "Champagnekoper (knoppen)" in `tests/kernflow.smoke.test.mjs` (5 browsertests): geen horizontale strepen, één verloop met de structuur erover, meerollen bij indrukken, de pauzeknop en "Hervat", de metalen rand van de secundaire knop, de zachtere blokrand en geen overgang bij minder beweging. De rekenkern is ongewijzigd.

# Knoppen in geborsteld champagnekoper en zachtere blokranden

Na het gedraaide koper (hierboven) vond Jelle de horizontale draaisporen te druk. Op basis van een voorbeeld (een plaat geborsteld champagnekoper) is het herzien, in twee rondes: eerst egaal, daarna met de structuur van het voorbeeld, "echt fijn geborsteld, geen strepen".

| Wat | Was | Nu | Waar |
|---|---|---|---|
| **Primaire knop** (en "Hervat") | Koperen staaf met horizontale draaisporen en een reflectie in de breedte. | **Geborsteld champagnekoper**: één verloop dat in het midden licht is en naar boven en onder donkerder wordt, met de borstelstructuur van het voorbeeld (korte, fijne verticale vezels met wat spikkel). De facetrand en schaduw blijven. Bij indrukken rolt de lichtband nog iets mee (half zo ver als eerst). | `--metal-bar`, `--metal-grain`; `.btn-primary` |
| **Timer: pauze** | Oranjekoperen draaiknop. | Dezelfde gedraaide knop (concentrische sporen) in champagnekoper, zodat hij bij de primaire knop hoort. Home en Reset blijven brons. | `--knob-*` |
| **Secundaire knop** | Rand in oranjekoper. | Rand in champagnekoper. | `.btn-secondary` e.a. |
| **Informatieblokken** (Je volgende kop, Back-up, het adviesblok, "Volgende keer" bij het recept) | Rand in vol koper. | Zachtere rand: koper op 40 % dekking. Keuzes (geselecteerde roast, chip, stap) houden vol koper, want daar betekent de rand "dit is gekozen". | `--block-accent-border` |

**Hoe de structuur is gemaakt.** Uitgerekte ruis (SVG `feTurbulence`: fijn in de breedte, langer in de hoogte) plus een beetje fijne spikkel, als ingebouwd beeld in `:root`; geen afbeeldingsbestand. Drie keuzes maken het "fijn geborsteld" in plaats van "strepen":

- **Kort, niet doorlopend.** Vezels van ongeveer 17 px in plaats van lijnen over de hele knophoogte; doorlopende lijnen lezen als strepen.
- **Op schermpixelniveau.** Getekend op 3× en getoond op 1×, zodat een vezel één à twee schermpixels breed is op een iPhone.
- **Multiply, niet overlay.** Met overlay was de structuur het sterkst in de donkere randen ("vacht"); met multiply schaalt ze mee met het licht, zoals bij het voorbeeld: zwak aan de randen, het duidelijkst in het lichte midden. Omdat multiply alleen donkerder maakt, is het verloop 6 % lichter gezet.

**Gemeten** (Chromium, 390 × 844, licht en donker gelijk):

- Kleur over de knophoogte: #96714B → #C9A676 (midden) → #AA855C; het voorbeeld loopt van #7D5B3F aan de rand naar #CAA676 in het midden.
- Structuur (spreiding per rij, schaal 0–255): 4,3 aan de rand tot 6,6 in het midden; het voorbeeld 3,7 tot 7,7. Op 3× en op telefoonschaal haalt het voorbeeld 6,9, deze knop 5,5.
- Knoptekst `--on-primary` tegen elk afzonderlijk pixel van de structuur in de tekstzone: minstens 4,9 : 1, in rust en ingedrukt, op 2× en 3× (de startknop 5,1, de Hervat-pil 4,9); gemiddeld 7,3 : 1. Om dat te halen zijn de flanken van het verloop iets lichter dan in het voorbeeld en rolt de lichtband bij indrukken maar half zo ver.

**Testresultaten:** het blok "Champagnekoper (knoppen)" in `tests/kernflow.smoke.test.mjs` (5 browsertests): geen horizontale strepen, één verloop met de structuur erover (multiply), meerollen bij indrukken, de pauzeknop en "Hervat", de metalen rand van de secundaire knop, de zachtere blokrand en geen overgang bij minder beweging. De rekenkern is ongewijzigd.

# Primaire knop in mat champagnekoper (UI Refinement V1.0)

Jelle leverde een precieze specificatie aan: een rustig, bijna egaal vlak in champagnekoper, zonder strepen, textuur of glans. Op zijn keuze geldt die voor de **hele primaire knopfamilie** (`.btn-primary`: Zet opnieuw, Start, Naar de timer, Opslaan, Zet deze boon, Proeven & loggen, Hervat, enz.), niet alleen voor "Zet opnieuw", zodat de app één hoofdknop houdt (VA-20).

**Weg:** de geborstelde textuur (`--metal-grain`, een SVG-ruis via `multiply`), het staafverloop met rollende lichtband (`--metal-bar`, `--roll` en `@property --roll`) en de bijbehorende rand-, druk- en reliëftokens (`--metal-1`, `-3`, `-deep`, `-edge-hi`, `-edge-lo`, `-seat`, `-press`, `-press-hi`, `-emboss`). De dode kleuren in `.bed-dry-btn` zijn opgeruimd: die werden al door `.btn-primary` overschreven.

**Nieuw:**

| Eigenschap | Waarde |
|---|---|
| Vlak | `#D4A574`, met een heel zacht verloop van boven naar onder: `#E2BC91` 0 % → `#DAB082` 24 % → `#D4A574` 55 % → `#C99160` 100 %. Geen `::before`/`::after`, geen textuur. |
| Rand | 1 px `rgba(105,63,34,.22)`; bovenrand `rgba(255,242,222,.42)` als fijne lichtrand. |
| Schaduw | `inset 0 1px 0 rgba(255,242,222,.12), 0 2px 0 rgba(105,63,34,.28), 0 5px 12px rgba(0,0,0,.18)`. De interne highlight blijft: op 3× vormt hij met de bovenrand één aflopende lichtrand, geen dubbele lijn. |
| Vorm | 64 px hoog, hoek 17 px (afgeronde rechthoek, geen pil), volle breedte, zijmarge 24 px. |
| Letter | sansletter 17 px, gewicht 600, regelhoogte 24 px, spatiëring −0,2 px, `#21170F`. |
| Pijl | Het teken "→" is een lijnicoon van 20 × 20 px (zelfde iconenset, lijndikte 1,7), 10 px van de tekst; tekst en pijl staan als één groep gecentreerd. |
| Hover (alleen muis) | `brightness(1.025)`, 1 px omhoog. |
| Ingedrukt | `brightness(.97)`, 1 px omlaag, kleinere schaduw. Overgangen 150 ms. |
| Focus (toetsenbord) | omlijning 2 px `rgba(212,165,116,.85)` op 3 px afstand. |
| Uitgeschakeld | minder verzadiging, 60 % dekking, geen beweging. |
| Minder beweging | geen overgang en geen verschuiving. |

Alle waarden staan als tokens in `:root` (`--cta-*`, `--radius-cta`, `--fs-cta`), in beide thema's gelijk. De typeschaal krijgt daarvoor een achtste stap: 17 px voor de primaire knop (de iOS-maat voor knoppen); de typografietest kent die stap. `--primary` is in het donkere thema dezelfde kleur, maar verschilt in het lichte; daarom eigen tokens. Bestaande globale tokens zijn niet veranderd.

**Varianten en uitzonderingen.**

- **Kaartknop op Home.** De kaartvormige primaire knop op Home zonder volgende kop ("Nieuw brouwsel starten") draagt hetzelfde koper, maar houdt de kaartletter (titel vet, uitleg gewoon). Achtergrond, rand, schaduw en overgang van `.home-cta` overschreven die van `.btn-primary`; die staan er nu expliciet.
- **"Hervat".** De pil op de timer krijgt hetzelfde koper. De lopende pauzeknop blijft de gedraaide knop; Home en Reset blijven brons.
- **Kleine knop.** De kleine variant ("+ Nieuwe boon", 44 px) houdt dezelfde hoek, zodat de familie één hoekradius heeft.
- **Smallere zijmarges.** "Naar de timer · 3:30" naast "Aanpassen" heeft 16 px zijmarge en de adviesknop ("Gebruik V60 met deze keuzes") 10 px. Zo passen beide op 375 px weer op één regel, zoals voorheen. "Gebruik Chemex met deze keuzes" breekt op 375 px over twee regels, net als vóór deze wijziging.
- **"Proeven & loggen".** Die knop werd met `display:block` getoond; nu `flex`, zodat tekst en pijl als één groep gecentreerd staan.

**Gemeten** (Chromium; iPhone 390 × 844 op 2× en 3×, iPhone SE 375 × 667; licht en donker):

- Knoptekst `#21170F` tegen elk afzonderlijk pixel van het gerenderde koper in de tekstzone: minstens 6,9 : 1 in rust en 6,4 : 1 ingedrukt; gemiddeld 8,0 : 1. Gemeten op Zet opnieuw, Naar de timer, Hervat en de kaartknop.
- "Zet opnieuw": 316 × 64 px, hoek 17 px, afstand tekst–pijl 10 px, groep op 0,0 px van het midden.
- Op 375 px staat elke zichtbare primaire knop op één regel. Geen knop loopt buiten zijn kaart of het scherm.

**Testresultaten:** het blok "Primaire knop: mat champagnekoper" in `tests/kernflow.smoke.test.mjs` controleert:
- geen textuur en geen pseudo-lagen;
- het exacte verloop, de kleuren, de maat, de letter, de rand en de schaduw;
- de ingedrukte staat;
- de focusomlijning met het toetsenbord;
- de kaartknop op Home;
- de pauzeknop en "Hervat";
- de secundaire rand, de zachte blokrand en "minder beweging".

Aangepast:
- de VA-20-test herkent gevulde knoppen aan `--cta-base`;
- "Proeven & loggen" heeft een pijlicoon in plaats van het teken.

De rekenkern is ongewijzigd.

# Primaire knop in geborsteld champagnekoper (foto, uitsnede F2)

Het matte champagnekoper (V1.0, hierboven) was Jelle te vlak. Twee pogingen om het geborstelde karakter in CSS na te maken vielen af:
- V2.0, een herhalend verloop van 3 px op 2 % dekking, was niet wat hij bedoelde.
- Zijn eigen snippet (lichtbanen over de breedte, `filter`) leverde de volgende varianten op. Letterlijk zat de donkerste baan achter de tekst (3,6 : 1). De bewerkte versies (B–D) waren ook niet wat hij zocht.

Hij wees zijn foto van een plaat geborsteld champagnekoper aan als "de finesse die ik zoek". Die foto is nu de achtergrond van de hele primaire knopfamilie (`.btn-primary`).

**Keuze F2 uit drie uitsneden** (gemeten op "Zet opnieuw", tekstcontrast tegen de donkerste haarlijn / gemiddeld):

| Uitsnede | Contrast | |
|---|---|---|
| F1, de hele plaat | 3,5 / 6,1 | te donker boven en onder |
| **F2, het middelste deel (≈ 60 %)** | **4,5 / 6,7** | **gekozen** |
| F3, alleen de lichte band (≈ 40 %) | 5,0 / 7,0 | |

**Wat er staat:**

- **Bestand:** `photos/koper-geborsteld.webp`, 924 × 320 px, 31 kB. Het is de plaat zonder de zwarte randen, het middelste deel (1/1,65), in de hoogte verkleind. De knop drukt het beeld in de hoogte toch samen, en de haarlijnen lopen verticaal, dus ze blijven scherp. 320 px is genoeg voor de hoogste knop (de kaartknop, 105 px) op 3×.
- **Offline:** het bestand staat in `PHOTOS` in `sw.js`, net als de andere foto's, dus het is ook offline beschikbaar.
- **Achtergrond:** `background: var(--cta-photo) center / 100% 100% no-repeat, var(--cta-gradient)` op `.btn-primary`, "Hervat" en de kaartknop.
  - Het zachte verloop (#DDB58D → #D6AA7E → #D0A071) is de terugval zolang de foto laadt.
  - `background-color` blijft #D4A574.
- **Rand en schaduw:** uit V2.0. Rand 1 px `rgba(105,63,34,.18)`, bovenrand `rgba(255,242,222,.35)`. Eén compacte schaduw `0 2px 6px rgba(0,0,0,.12)`, ingedrukt `0 1px 4px rgba(0,0,0,.1)`. Geen inset-licht en geen donkere onderrand meer.
- **Ongewijzigd uit V1.0:** vorm, maat, letter en pijl. De staten (hover, ingedrukt, focus, uitgeschakeld, minder beweging) ook.
- **Kaartknop op Home** ("Nieuw brouwsel starten" zonder bonen):
  - Hij is 105 px hoog, daarom toont hij het lichte middendeel van de foto (`100% 150%`).
  - De uitleg staat op volle sterkte: gedempt tot 82 % haalde hij op de foto maar 4,1 : 1, nu 4,8 : 1.
  - Zijn hoek is nu ook 17 px: `.home-cta` zette 14 px, waardoor de familie twee hoeken had.
- **Tokens:** `--cta-photo`, `--cta-gradient`, `--cta-border(-top)`, `--cta-shadow(-press)`. Opgeruimd: de V1-tokens voor inset-licht, diepte en omgevingsschaduw, en de tijdelijke voorvertoningstokens (`--cta2-*`) en -regel.

**Gemeten** (Chromium, iPhone 390 × 844 op 3×, licht en donker gelijk; tekstcontrast tegen de donkerste haarlijn / gemiddeld):

| Knop | Contrast |
|---|---|
| Zet opnieuw, Start de klok, Proeven & loggen, Zet deze boon, + Nieuwe boon | 4,5 / 6,7 |
| Naar de timer, Hervat | 4,7 / 6,7 |
| Kaartknop: titel | 5,0 / 7,0 |
| Kaartknop: uitleg | 4,8 / 7,0 |

Op 375 px staat elke primaire knop op één regel. Geen knop loopt buiten zijn kaart of het scherm.

**Herkomst van de foto:** aangeleverd door Jelle. Komt hij van internet, dan moet het gebruiksrecht nog worden nagegaan.

**Testresultaten:** het blok "Primaire knop: geborsteld champagnekoper" in `tests/kernflow.smoke.test.mjs` controleert:
- de foto met het verloop als terugval, de maat, de letter, de rand en de schaduw;
- de ingedrukte staat;
- dat de foto laadt en in de offline-lijst staat;
- de focusomlijning;
- de kaartknop (middendeel en uitleg op volle sterkte);
- "Hervat", de secundaire rand, de zachte blokrand en "minder beweging".

De offline-test controleert dat de foto na installatie in de cache staat. De rekenkern is ongewijzigd.

**Aanvulling: de Zet-knop in de tabbalk.** De verhoogde, ronde middenknop van de tabbalk (telefoon) had nog de vlakke `--primary`-vulling met een koperen gloed. Hij draagt nu hetzelfde geborstelde champagnekoper:
- **Foto:** op dezelfde schaal als een knop van normale breedte (316 px), zodat de haarlijnen even fijn zijn.
- **Rand en icoon:** de rand van `.btn-primary`, en het kopje in `#21170F`. Het kopje haalt minstens 4,8 : 1; de norm voor een icoon is 3 : 1.
- **Schaduw:** een neutrale schaduw voor de hoogte (`--cta-fab-lift`) in plaats van de koperen gloed.
- **Ongewijzigd:** de ring van de actieve staat. Op desktop blijft het een gewoon menu-item in de zijbalk.

Getest in het blok "Primaire knop: geborsteld champagnekoper".

## Responsiveness ronde 1: liggend zetten, lage schermen en lange namen

**Aanleiding.** Een responsiveness-audit met vijf specialisten (layout, mobiel en iOS, toegankelijkheid, tablet en desktop, rendering) liet zien dat de app op gewone telefoons staand en vanaf 1100 px goed werkt. Op lage en liggende schermen viel juist weg wat je tijdens het zetten nodig hebt. Ronde 1 pakt de punten aan met het meeste effect. Alles is CSS, plus twee kleine JS-aanpassingen; recepten, advies en de rekenkern zijn ongewijzigd.

**Timerscherm**
- **R1 · Telefoon liggend** (`@media (orientation:landscape) and (max-height:500px)`): de wijzerplaat staat links en de instructie en bediening rechts, in beide standen van de aanrechtmodus.
  - De wijzerplaat schaalt met de hoogte (`min(240px, 100svh − 136px)`).
  - De bediening (Home, Pauze, Reset) staat hier vóór "Volledig schema", zodat Pauze zonder scrollen in beeld is. De tabvolgorde loopt nog via het schema; dat is het enige verschil met de DOM-volgorde.
  - Het raster vervangt hier ook het ≥900-raster van de aanrechtmodus, dat op een liggende iPhone Pro Max (932 × 430) te groot was.
- **R2 · Aanrechtmodus alleen op een echte tablet:** de standaard is nu `(min-width:700px) and (min-height:600px)` (`COUNTER_MODE_QUERY`). Een liggende telefoon is ook ≥ 700 px breed; draaien zette de modus daarom vanzelf aan en maakte de instructie 76 px groot. Een eigen keuze (aan/uit) blijft gelden.
- **R3 · Laag scherm staand** (`max-height:700px`, smaller dan 700 px):
  - De wijzerplaat schaalt mee: `clamp(160px, 31svh, 240px)`, en de tijd `clamp(36px, 6,8svh, 48px)`.
  - Onder 600 px hoog is de wijzerplaat `clamp(150px, 27svh, 240px)`, zijn de marges strakker en vervalt de ondertitel "Filterkoffie".
  - `svh` is de hoogte mét de Safari-werkbalken, met `vh` als terugval.
- **De koptekst van de timer** is hoogstens twee regels (`line-clamp`), zodat een lange boonnaam de wijzerplaat niet omlaag duwt.

**Smalle schermen en lange namen**
- **R6 · Recepttabel:** de toelichting onder een tijd ("in 30 s (~6 g/s)") mag afbreken. Onder 375 px zijn de celmarges smaller. Op 320 px is de tabel nu precies even breed als de kolom; eerst werd de pagina 351 px breed.
- **R7 · Lange woorden:**
  - Titels en namen die je zelf invoert, breken binnen een woord af als het woord niet past (`overflow-wrap:anywhere`).
  - Het bonenraster vanaf 900 px gebruikt `minmax(0,1fr)`.
  - Een boonnaam van meer dan 40 tekens krijgt op het boondetail (smaller dan 500 px) een eigen regel in de volle breedte, op 20 px (`data-long-name`, gezet in `renderBeanDetail`).
  - In het logboek wordt de boonnaam zelf afgekapt (hoogstens 40 % van de regel), zodat score en advies erachter zichtbaar blijven.
- **R8 · Kleine overlopers:**
  - De zeven proefstippen krimpen tot 32 px breed (44 px hoog), zodat ze op 320 px passen.
  - Onder 375 px neemt "Aanpassen" alleen de breedte van zijn label. "Naar de timer · 3:30" staat zo vanaf 360 px op één regel; daaronder blijven het twee regels.
  - De badge "Tier 3-5" mag naar een eigen regel.
  - De drie statistiektegels gebruiken onder 375 px de leesletter.

**Focus, ongedaan maken en rust**
- **R10 · Focus en scrollen:** `scroll-padding-bottom` op `html` houdt focus via het toetsenbord en `scrollIntoView` vrij van de vaste tabbalk (104 px plus de safe area) en, op het receptscherm, van de sticky knoppenrij (112 px).
- **R13 · Ongedaan maken:** de knop in de undo-balk is 44 px hoog. Een negatieve marge houdt balk en tekst op dezelfde plek. De balk gebruikt nu het token `--safe-b`.
- **R21 · Timerscherm tot rust:**
  - De ring verspringt elke seconde in 0,25 s (zoals een secondewijzer) in plaats van doorlopend 0,9 s te animeren.
  - De stip van "Scherm blijft aan" pulseert drie keer zodra het scherm aan gehouden wordt en staat daarna stil; eerst pulseerde hij eindeloos, ook onzichtbaar.

**Gemeten na ronde 1** (Chromium, met de meetscripts van de audit):

| Meting | Voor | Na |
|---|---|---|
| Timerscherm liggend (844 × 390, 667 × 375, 740 × 360, 932 × 430): instructie en Pauze/Start zonder scrollen | nee | ja |
| iPhone SE staand (375 × 667, Safari 375 × 553) en 320 × 568: Start de klok en Pauze in beeld | nee | ja |
| Pagina breder dan het scherm, breedtesweep 320–1920 (1.034 schermen) | 5 | 0 |
| Pagina breder dan het scherm, stresstest met lange namen (235 schermen) | 65 | 0 |
| Volledig verborgen toetsenbordfocus (390 × 844 / 375 × 667 / 844 × 390) | 19 / 34 / 60 | 0 / 0 / 0 |
| "Ongedaan maken", tikvlak | 130 × 19 px | 142 × 44 px |
| Timerscherm op een 4× vertraagde telefoon, na de puls: frames per seconde | 50 | 14 |

**Bewust niet in deze ronde:**
- Pauze tijdens het doorlopen staat op lage schermen nog onder de vouw; dan is "Bed droog" de hoofdknop en die staat wel in beeld.
- Op de iPhone SE van de eerste generatie liggend (568 × 320) valt "Start de klok" nog net weg.
- Onder 360 px blijft "Naar de timer · 3:30" twee regels.

**Testresultaten:** het blok "Responsiveness ronde 1" in `tests/kernflow.smoke.test.mjs` controleert liggend zetten, draaien, de iPhone SE (drie hoogtes), recept en lange namen op 320 px, en scroll-padding, de undo-knop en de rust op het timerscherm. Alle 946 tests slagen. De rekenkern is ongewijzigd.

## Responsiveness ronde 2: tablet en desktop

**Aanleiding.** Ronde 2 uit de responsiveness-audit: het timerscherm op iPad en laptop, de Zet-knop in de zijbalk, de koperfoto op brede schermen, en het gebruik van de ruimte op tablet en desktop. Jelle koos voor de koperfoto "scherper, zelfde look" en voor de Zet-knop "koperen icoonchip". Recepten, advies en de rekenkern zijn ongewijzigd.

**Timerscherm op iPad en laptop**
- **R4 · Aanrechtmodus vanaf 900 px liggend:**
  - Het geheel staat verticaal in het midden van het scherm (`min-height` + `align-content:center`). Eerst stond alles bovenaan en bleef 52–71 % van het scherm leeg.
  - De wijzerplaat is begrensd op de schermhoogte: `min(38vw, 440px, 100svh − 190px)`.
  - De tijd schaalt mee met de wijzerplaat via een container query: `clamp(48px, 17cqi, 96px)`. Dat geeft 75 px op een liggende iPad of laptop (eerst 48 px) en 64 px staand, zoals voorheen.
  - Op een groot scherm is het raster hoogstens 1440 px breed.
- **R4 · iPad Split View:** de aanrechtmodus staat nu ook standaard aan bij ≥ 500 px breed en ≥ 900 px hoog (507–694 × 1024). De aanrechtmaten (wijzerplaat 380 px) gelden daar ook.
- **R4 · Staand:** in de aanrechtmodus is de kolom 720 px, zodat "Giet tot 210 g" op één regel past.
- **R5 · Lage laptop:**
  - De wijzerplaat staat bovenaan zijn kolom, en een open schema scrolt in een eigen vak (hoogstens 34 % van de schermhoogte). De wijzerplaat zakt daardoor niet meer uit beeld (eerst 692 px op een scherm van 600 px).
  - Onder 600 px hoog gebruikt de laptop het liggende telefoonraster van ronde 1.
  - Met de aanrechtmodus uit is de wijzerplaat op een laptop tot 700 px hoog 220 px.

**Koper**
- **R18 · Zet in de zijbalk:** het kopje staat op een rond koperen vlak van 30 px. Het heeft dezelfde foto (316 px-schaal), rand en icoonkleur (`#21170F`, 4,8 : 1) als de Zet-knop op de telefoon. De regel zelf blijft een menu-item, met de bestaande actieve staat.
- **R23 · Koperfoto op brede schermen:**
  - **Probleem:** vanaf 700 px werd de foto tot 720 px uitgerekt. De haarlijnen werden twee keer zo grof als op de telefoon en op retina 1,55× opgeschaald.
  - **Waarom geen echte 2×-uitsnede:** de aangeleverde foto is zelf maar 924 px breed, dus een uitsnede met meer detail bestaat niet.
  - **Oplossing:** de F2-uitsnede plus haar spiegelbeeld vormen een tegel van 1848 × 320 px (`photos/koper-geborsteld-breed.webp`, 55 kB). Die herhaalt naadloos, want elke naad is een spiegelnaad.
  - **Gebruik:** vanaf 700 px ligt de tegel op telefoonschaal, 672 px per tegel (`--cta-photo-wide`, `672px 100% repeat-x`; de kaartknop `672px 150%`). De haarlijnen zijn daardoor even fijn als op de telefoon en ook op 2× scherp. De spiegelas valt achter de knoptekst en is niet te zien.
  - **Telefoons:** die houden de uitgerekte foto; de look daar is ongewijzigd.
  - **Offline:** de tegel staat in `PHOTOS` in `sw.js`.
  - **Contrast** (per pixel in de tekstzone, 2×): het donkerste haarlijnpixel geeft 3,8–4,5 : 1, gemiddeld 6,4–6,8 : 1. Dat is gelijk aan de oude, uitgerekte foto op dezelfde schermen (3,8–4,7 : 1, gemiddeld 6,4–6,8 : 1), dus deze ronde maakt het niet slechter. Op de iPhone (3×) blijft het minimum 4,5 : 1.

**Ruimte op tablet en desktop**
- **R19 · Recept:** al vanaf 900 px in twee kolommen (recept links, Start en schema rechts). Eerst gebeurde dat vanaf 1100 px; tussen 900 en 1099 px was het één kolom van 984 px met regels tot 177 tekens. De sticky knoppenrij en de scroll-padding van ronde 1 gelden nu tot 899 px.
- **R20 · Eén rechterrand per scherm:** vanaf 900 px is een scherm met één kolom als geheel 720 px breed. Dat geldt voor boondetail, nieuwe boon, instellingen, advies, triage, proefkaart en logboek; de proefkaart staat in taakmodus gecentreerd. De 720 px-grens voor knoppen geldt alleen nog direct op het scherm, niet in een kaart: "Zet deze kop opnieuw" vult nu zijn kaart.
- **R20 · Rasters:**
  - De bonenlijst staat vanaf 700 px in zoveel kolommen als er passen (`auto-fill, minmax(320px, 1fr)`): twee op een staande iPad (eerst één kaart van 720 px), drie op een groot scherm.
  - Het logboek blijft bewust één lijst, met compacte regels.
  - De statistiek gebruikt `auto-fit`, dus geen lege vierde kolom meer.
  - Is het raster van de roastkaarten smaller dan 800 px, dan is er iets minder binnenruimte en een naam van 17 px, zodat "Light-medium" en "Medium-dark" op één regel passen.
- **R20 · Regellengte:** hints, statistiekuitleg, disclaimers en versheidsregels zijn vanaf 700 px hoogstens 68 tekens breed.
- **R20 · Groot scherm:** vanaf 1600 px is de app 1280 px breed in plaats van 1080 px.
- **R20 · Geen scroll van 6 px:** de zijbalk is de schermhoogte min de padding van `.app`. Eerst scrolde elke pagina vanaf 900 px 6 px.

## Responsiveness ronde 3: afwerking

**Aanleiding.** Ronde 3 uit de responsiveness-audit: de afwerkpunten. Ook deze ronde verandert niets aan recepten, advies of de rekenkern.

**Tabbalk en focus**
- **R9 · Tabbalk:** vier gelijke kolommen rond de Zet-knop (grid), zodat Zet precies in het midden staat. Met `space-around` stond hij 11–18 px links. Een label dat breder is dan zijn kolom ("Instellingen" op 320 px) loopt naar rechts uit (`align-items: safe center`), niet tegen "Logboek". Onder 360 px is er geen letterafstand.
- **R11/R12 · Focusringen:** binnen een uitklapblok (`<summary>`), een receptrij, de bonenstrip en de bonenkiezer staat de ring nu binnen het element (`outline-offset:-3px`). Daar knipte overflow hem eerst (deels) weg.
  - **Bewust niet:** vanaf 900 px staat "Start" visueel bovenaan de rechterkolom maar komt hij in de tabvolgorde na het schema. De knoppenrij in de DOM verplaatsen zou de sticky knoppenrij op de telefoon breken, die op die volgorde leunt.
- **R16 · Tikvlakken:** het kruisje van de installatiehint is 44 × 44 px (was 19 × 20). De −/+ in het watervenster krimpen niet meer naast de schuif.

**Dialoogvensters en indrukken**
- **R14 · Pagina erachter:** zolang een dialoog open is, scrolt de pagina erachter niet mee (`html:has(.modal-overlay:not([hidden])){overflow:hidden}` plus `overscroll-behavior:contain`).
- **R14 · Bonenkiezer en watervraag:** hun knoppenrij (Annuleren, Later) blijft onderaan het vak in beeld terwijl de lijst scrolt. Op een liggende telefoon stonden ze eerst onder de rand van het vak. Een te hoog vak start bovenaan (`align-items: safe center`).
- **R15 · Indrukfeedback:** tekstlinks kleuren koper bij aantikken. Stop, bonenkaarten, de bonenkiezer, Verwijderen, de proefstippen, de aanrechtschakelaar, uitklapkoppen en de watertegel worden even lichter (`opacity:.72`). De eigen tikmarkering van iOS staat uit, dus zonder dit gaven 24 soorten bedieningselementen geen enkele reactie.

**Tekstvergroting**
- **R17 · Knoppen en tegels:**
  - De primaire knoppen hebben een regelhoogte zonder eenheid: `calc(24 / 17)` en `calc(20 / 14)`. Dat is bij normale grootte precies 24 en 20 px, maar groeit mee met grotere tekst, zodat afgebroken regels niet meer overlappen.
  - Statistieklabels breken af in plaats van in de buurtegel te lopen.
  - De labelkolom van de scancontrole groeit mee.
  - Een lange waarde op het boondetail gaat naar een eigen regel in plaats van weggeknipt te worden.
- **R17 · Timerscherm:** "Scherm blijft aan" kort in (…) voordat het onder "× Stop" kan schuiven, en de ruimte erboven groeit mee met de letter.
- **Gemeten** met het tekstvergrotingsscript van de audit (×2 en ×1,5 tekst, tekstafstand op 320 px, 9 schermen):

  | Meting | Voor | Na |
  |---|---|---|
  | Overlap | 13 | 8 |
  | Weggeknipt | 1 | 0 |
  | Overloop van een vak | 25 | 16 |

- **Wat overblijft:**
  - De tabbalklabels bij 2× tekst: vijf labels passen dan niet naast elkaar.
  - De recepttabel bij 2× tekst: de getallen breken bewust niet af.
  - De −/+ van de portie bij 2× tekst: 3 px overloop.

**Logboek en rendering**
- **R22 · Logboek:**
  - De koppen onder "Eerdere koppen" worden pas opgebouwd als je dat blok opent. Eerst bouwde elk bezoek alle koppen op, ook de ingeklapte.
  - Een tik op een hartje werkt alleen de hartjes van die kop en de lijst Favorieten bij. Eerst werd het hele logboek opnieuw opgebouwd en klapte elke open kop dicht.
  - De datums gebruiken drie gedeelde `Intl.DateTimeFormat`-objecten in plaats van een nieuwe formatter per aanroep (drie per kop).
  - De testhelper `expandLogEntries` klapt "Eerdere koppen" eerst open.
- **R24 · Rendering:**
  - **Audio:** de AudioContext wordt niet meer bij "Naar de timer" aangemaakt (dat kostte 33–362 ms vóór het timerscherm verscheen), maar bij "Start de klok" en "Doorgaan". Beide zijn echte tikken, dus het ontgrendelen op iOS werkt net zo; in de klaarstand klinkt nog niets.
  - **Tabbalk:** geen `backdrop-filter` meer. Die was op de 94 % dekkende balk onzichtbaar, en gaf op de transparante zijbalk een vaag kader.
  - **Offline-cache:** `sw.js` haalt de foto's bij installatie met `cache:'reload'`, zodat een opnieuw bewerkte foto met dezelfde naam meekomt.
- **Bewust niet:**
  - Kleinere varianten (`srcset`) voor de methode- en zetfoto's: die zouden op elk toestel extra bestanden in de offline-cache zetten, voor alleen een snellere decode.
  - `svh`/`lvh` in plaats van `dvh` voor de schermhoogte: het effect (relayout bij het bewegen van de Safari-werkbalk) is alleen op een echte iPhone te beoordelen.

**Gemeten na ronde 3** (Chromium, 360 × 740 op 3×, vertraagde CPU, mediaan van 3 runs; de tijd tot de volgende verf, INP):

| Interactie | 4× voor | 4× na | 6× voor | 6× na |
|---|---|---|---|---|
| Logboek openen, 150 koppen | 560 ms | 112 ms | 416 ms | 304 ms |
| Logboek openen, 300 koppen | 712 ms | 208 ms | 928 ms | 224 ms |
| "Naar de timer" (timerscherm openen) | 464 ms | 88 ms | 280 ms | 192 ms |

**Breedtesweep:**
- 1.034 schermen van 320 tot 1920 px en 329 liggende schermen: geen pagina breder dan het scherm.
- Overloop van een vak daalt van 254 naar 228. De tabbalklabels op 320 px passen beter; alleen op 340 px loopt "Instellingen" nu bewust buiten zijn kolom, binnen het scherm.

**Testresultaten:** in `tests/kernflow.smoke.test.mjs` controleren het blok "Responsiveness ronde 3" en een extra test in "Sprint 6: logboek per boon" het volgende:
- de tabbalk;
- de bonenkiezer liggend;
- het kruisje en de regelhoogte;
- "Eerdere koppen" en het hartje.

Alle 955 tests slagen. De rekenkern is ongewijzigd.

## Analyse 10/10: K1 t/m K7 (fouten en vertrouwen)

**Aanleiding.** De analyse "waar zit nog echte winst" (17 okt 2026) vond zeven kleine, geverifieerde fouten. Deze ronde verandert niets aan recepten, advies of de rekenkern (de engine-bundel is ongewijzigd).

- **K1 · Boondetail › Recepten:** de kaart stond zonder binnenruimte (de logboekkaart heeft die sinds VA-12 alleen op de uitklapregel). Hij heeft nu een eigen kaart (`.bean-recipe-card`) en de knop "Zet dit recept opnieuw". Die zet methode, water, sterkte en maalstand van de laatste kop met die methode klaar, via dezelfde route als "Zet je beste kop opnieuw". Op het receptscherm staat dan "Je laatste kop met de V60 (…)", niet "Je beste kop".
- **K2 · "Brouwsel bezig" op Home:**
  - De tijd loopt nu elke seconde mee; eerst bleef hij staan op het moment dat je Home opende.
  - Een koperen stip vervangt de emoji (VA-22).
  - Zolang er een brouwsel loopt, verdwijnt "Je volgende kop" en is "Nieuw brouwsel starten" geen gevulde knop meer.
- **K3 · Gegevens bij storingen:**
  - Een onleesbare of verkeerd gevormde bonenlijst wordt apart bewaard (`brewconsole_beans_corrupt_<tijd>`, zoals het logboek al deed) voordat de voorbeeldbonen hem kunnen overschrijven. Een verkeerd gevormde lijst gaf eerst een crash en een halve Home.
  - Bovenaan verschijnt een melding met "Back-up maken". Dat gebeurt bij:
    - een onleesbare bonenlijst of een onleesbaar logboek;
    - opslag die niet beschikbaar is;
    - opslaan dat mislukt;
    - een onverwachte fout.
  - Elke soort melding verschijnt één keer per sessie. Eerst stond dit alleen in de console.
- **K4 · Installeren:**
  - Het manifest is een eigen bestand (`manifest.webmanifest`); een data:-URL kan geen `start_url` hebben (Chrome: "start-url-not-valid").
  - Iconen van 192 en 512 px (ook maskable) en een iPhone-icoon van 180 px staan in `icons/` en in de offline-cache (`SHELL_FILES` in `sw.js`). Chrome meldt nu geen installatiefout meer.
  - De iconen zijn vergroot uit het bestaande icoon van 160 px; een nieuw beeldmerk is K21.
  - De HTML is ±94 kB kleiner.
  - **Let op bij publiceren:** `manifest.webmanifest` en de map `icons/` moeten naast `index.html` staan.
- **K5 · Schermlezer:** de sorteerkeuze bij Bonen en de waterschuif hebben een naam.
- **K6 · Desktop › Bonen:** "+ Nieuwe boon" en "Waarom smaakt dit anders?" staan vanaf 900 px naast elkaar, samen precies zo breed als de bonenlijst; elk blijft onder 720 px (VA-35). De lege lijst blijft zoals hij was.
- **K7 · Taal en proefkaart:**
  - De knop heet "Kop opslaan" (was "Loggen opslaan").
  - Waar het veld "Roast" heet, zeggen de foutmelding en de scancontrole nu ook "roast" (was "branding").
  - "Wat miste je?" telt als "Extra vraag", zodat de voortgang niet meer van "van 6" naar "van 7" springt.
  - Zolang de nadere vraag "Eerst nog: gezet zoals gepland?" openstaat, verdwijnt hetzelfde blok bovenaan.

**Testresultaten:** het blok "Analyse 10/10: K1–K7" in `tests/kernflow.smoke.test.mjs` plus een extra controle in de R-16-test. Twee bestaande tests zijn bijgewerkt:
- de scancontrole zegt nu "roast";
- de R-04-voortgang zegt nu "Extra vraag".

Alle 961 tests slagen.

## Analyse 10/10: K16 t/m K20 (beeld en rust)

**Aanleiding.** Ronde C uit de analyse "waar zit nog echte winst". Deze ronde verandert niets aan recepten, advies of de rekenkern (de engine-bundel staat op dezelfde hash). Alles wat getoond wordt, komt uit bestaande gegevens.

- **K16 · Receptscherm:**
  - Ratio en brouwtijd hebben dezelfde opbouw als de andere tegels (label, getal, uitleg), alleen kleiner. Eerst stond het label links en het getal rechts: drie verschillende opbouwen in één raster.
  - De vaste hulptekst "± 50 ml per tik, of tik het getal" is weg; de −/+ en het getal wijzen zichzelf.
  - De maaltegel toont "startgebied: klik 15–17". De bijstelregel ("zuur en snel door? fijner · bitter en traag? grover") staat nu bovenaan onder "Meer over deze maalstand".
- **K17 · Bonen:**
  - Toevoegen staat in de kop als "+ Boon" (eerst alleen een camera-icoon; de knop met tekst kwam pas onder de lijst).
  - De actie op elke kaart is een koperen tekstknop rechtsonder ("Zet opnieuw · V60 →") in plaats van een volle omrande knop. Het tikvlak blijft 44 px hoog.
- **K18 · Boondetail:**
  - Het drinkvenster is een balk van branden tot dag 42: rust en venster in koper, met een streep voor vandaag.
  - De voorraad is een balk (wat er nog in de zak zit).
  - Onder Historie staat het verloop per kop: hoe lekker (1–5) met de maalstand eronder, oud → nieuw, hoogstens 12 koppen, vanaf twee beoordeelde koppen.
  - De bestaande tekst blijft, inclusief "vuistregel, geen meting". Het verloop toont alleen wat gelogd is en zegt niets over oorzaak.
- **K19 · Home:** in de linkerkolom staat "Zo staat het", één kaart met feitenrijen:
  - je laatste beoordeelde kop;
  - welke bonen in hun drinkvenster zitten of nog rusten;
  - welke bijna op zijn (3 koppen of minder);
  - hoeveel koppen en geteste stappen de app heeft.
  Zonder gegevens is het blok er niet (leeg-eerst).
- **K20 · Licht thema:**
  - Kaarten zijn bijna wit papier (`--surface: #F8F4EC`) op de crème achtergrond, in plaats van beige op beige. Donkere tekst haalt daardoor alleen meer contrast; de axe-scan blijft schoon.
  - Het timerscherm houdt in beide thema's het donkere palet via `--night-*`-tokens. Eerst kreeg het in het lichte thema een crème wijzerplaat en lichte knoppen op de donkere foto.

**Testresultaten:**
- Nieuw blok "Analyse 10/10: K16–K20" in `tests/kernflow.smoke.test.mjs`.
- De BC-12-test is bijgewerkt: de bijstelregel staat nu achter "Meer over deze maalstand".
- Alle 966 tests slagen.

## Analyse 10/10: K22–K25, K13, K8–K10 (techniek, keuze en zetmoment)

**Aanleiding.** De rest van de analyse, na de besluiten van Jelle:
- de app is alleen voor hem, dus geen molenkeuze en geen introductie (K15 vervalt);
- de proefkaart houdt zijn vragen (K14 geparkeerd);
- gesproken aanwijzingen uitproberen;
- het icoon blijft zoals het is (K21 geparkeerd);
- de bouwstap mag (K23).

Deze ronde verandert niets aan recepten, advies of de rekenkern (de engine-bundel staat op dezelfde hash).

- **K22 · Opstarten:**
  - `sw.js` serveert het opstarten nu eerst uit de cache. Daarvoor wachtte hij tot 3 s op het netwerk, wat je op trage keukenwifi merkte.
  - Tegelijk haalt de worker de nieuwste versie op. Is die anders, dan bewaart hij hem en meldt hij `brewconsole-update-ready`; de app toont dan "Er is een nieuwe versie" met "Vernieuwen".
  - Tijdens een brouwsel verschijnt die melding nooit. Er is nog steeds geen `skipWaiting()`.
  - Een app die later opstart, vraagt zelf of er iets klaarstaat (`brewconsole-ask-update`).
  - `CACHE_VERSION` gaat naar 4, omdat de strategie verandert.
- **K23 · Bouwstap:**
  - `npm run build` maakt `dist/` (niet in git): `index.html` zonder commentaar, plus `sw.js`, het manifest, de iconen en de foto's.
  - Er komen geen pakketten bij. Een kleine lexer herkent strings, template literals en reguliere expressies, zodat bijvoorbeeld `https://` blijft staan.
  - De rekenkern blijft byte voor byte gelijk. Elk script gaat na het strippen door de parser van Node.
  - Resultaat: 931 → ±700 kB, gecomprimeerd 284 → 185 kB (−35 %).
  - `npm run qa:dist` draait de gedragstests op de gebouwde versie (`BREWCONSOLE_APP_HTML`); `tests/build.test.mjs` controleert de lexer, de rekenkern en dat de gebouwde app laadt.
  - **Publiceren:** `npm run build`, dan de map `dist/` publiceren in plaats van de hoofdmap.
- **K24 · Back-up en Over:**
  - Op een telefoon gaat de back-up via het deelmenu (Bestanden, iCloud Drive, mail). Annuleren telt niet als back-up. Op een computer blijft het een download.
  - "Over" noemt nu vier dingen: wat er met je gegevens gebeurt (alles op het toestel, alleen het scannen haalt eenmalig Tesseract.js), de receptbronnen, de molen en de versie.
- **K25 · Kleine extra's:**
  - De spatiebalk pauzeert en hervat op de timer, maar niet als de focus in een veld of op een knop staat.
  - Er is een linkvoorbeeld (`description`, `og:*`).
  - Er is een printversie: zwart op wit, zonder balken en knoppenrijen.
  - Bij "Hoe vind ik dit?" (water) staan links naar Vitens, Evides, Brabant Water, Oasen, WML, WMD en Waterbedrijf Groningen om op postcode te zoeken. De keuze uit R-12 om voor die bedrijven geen gemiddelde te tonen, blijft.
- **K13 · Smaakkeuze:**
  - De drie smaakdoelen dragen het scherm. De gietstijlen (Hoffmann, Rao, April…) staan achter één tik ("Of kies een gietstijl · 5"); is er al een gekozen, dan staat het blok open.
  - Een gelijkspel wordt per smaakdoel gegroepeerd: "Helder & fris: het gewone recept, Rao of Hoffmann" in plaats van drie keer "Helder & fris".
- **K8 · Gesproken aanwijzingen (proef, standaard uit):**
  - Aan te zetten onder Instellingen › Zetten, met "Test de stem".
  - De stem van het toestel zegt:
    - de eerste giet bij "Start de klok" (iOS laat spraak pas toe na een tik);
    - "Zo meteen: tot X gram" bij de voorwaarschuwing;
    - "Giet tot X gram" bij elke nieuwe giet;
    - "Laten doorlopen" na de laatste.
  - Het belletje en de puls blijven.
- **K9 · Live balk:** zolang er een brouwsel loopt, staat bovenaan op elk scherm (behalve de timer en Home, dat zijn eigen banner heeft) een balk met de tijd en de volgende stap. Een tik brengt je terug naar de timer.
- **K10 · Klaar:** het klaar-moment zet de gemeten tijd naast het schema ("Bed droog na 3:20 · 0:10 sneller dan het schema (3:30)"). Dat is alleen een feit; binnen 5 s staat er "zoals het schema".

**Testresultaten:**
- Nieuwe blokken "Analyse 10/10: K8–K10, K13, K24, K25" en `tests/build.test.mjs`.
- De SW-test voor een nieuwe deploy is herschreven voor K22.
- De BC-23-test en drie tests die een gietstijl kiezen, openen eerst het uitklapblok (K13).
- De gelijkspeltest volgt de nieuwe zin.

## Zettijd en hoeveelheid: optie B voor Kasuya (keuze Jelle, okt 2026)

**Aanleiding:** de app gaf bij Kasuya altijd 3:30, of je nu 250 of 400 ml zette. Een groter bed loopt trager door (Darcy: beddiepte is de lengteterm; Gagné, Rao, Barista Hustle). Daardoor viel een gewone grote zet steeds "buiten de normale tijd" en "later dan de schatting". Het onderzoek en de opties A–F staan in het gesprek van 27–28 okt; Jelle koos B, met Kasuya's eigen 20 g als uitgangspunt en alleen voor de Kasuya-recepten.

**Wat er is gebouwd:**
- **Verwacht einde:** bij Kasuya (klassiek, vol & rond, zoet, heel fruitig) wordt het einde boven 20 g `3:30 × (dosis/20)^0,4`, afgerond op 5 s. Bij 22 g (±380–415 ml) is dat 3:40; tot ±350 ml blijft het 3:30.
- **Waarom 0,4:** dat ligt tussen de kegeltheorie (1/3) en gepubliceerde recepten waarin de maling is bijgesteld (±0,2–0,5). Het is een voorzichtige middenwaarde, geen gemeten getal.
- **Alleen omhoog:** de giet-klok ligt vast (laatste giet op 3:00). Een kleiner bed kan dus niet eerder klaar zijn dan die giet plus zijn eigen korte doorloop; dat scheelt hooguit een paar seconden.
- **Ongewijzigd:** de giet-momenten en grammen blijven gelijk, net als de maalstand en het advies. Alleen de "Klaar"-stap en `totalTime` schuiven op.
- **Wat meeschuift:** de timer ("van 3:40", "verwacht klaar rond"), het klaar-moment (K10), de vergelijking op het Klaar-scherm (±15 s) en de normale tijd van het toestel (`diagnosticBandFor()`, bij 22 g 2:05–3:40, met "bij 22,0 g" erbij).
- **Uitzonderingen:** niet bij de concentraat-methode, omdat er dan minder water door het bed gaat dan bij de referentie (20 g / 300 ml). Ook niet bij andere technieken; daarover beslist Jelle apart.
- **Zichtbaar:** de brouwtijd-tegel zegt het erbij: "+0:10: bij 22,0 g loopt het bed trager door (Kasuya: 3:30 bij 20 g)".
- **Verhouding tot D-4:** dit vervangt voor Kasuya's verwachte einde de eerdere lijn "richting onderbouwd, getal niet" (`onderzoek_D2_D4.md` §3). De hints van D4-2 en de oordeelregel van D4-1 blijven.

**Testresultaten:**
- Nieuw blok "Optie B" in `tests/brewconsole.pure-logic.test.mjs` (factor, grenzen, giet-momenten, concentraat-methode, andere technieken, normale tijd).
- Nieuwe schermtest in `tests/kernflow.smoke.test.mjs`: 400 ml geeft 3:40 in de tegel en de timer, bed droog op 3:37 geeft "zoals het schema", en de normale tijd is 2:05–3:40 bij 22,0 g.
- De gouden recepten (300 ml) veranderen niet.

## Gieten op doorlopen bij Kasuya (keuze Jelle, okt 2026)

**Aanleiding:** Kasuya giet pas als het water van de vorige keer erdoor is; de 45 s in het schema is een richtpunt. Op de vaste klok kan een kleine zet niet eerder klaar zijn en een grote loopt steeds achter. Jelle wilde de Erdoor-tik als proef, zo mooi en goed mogelijk.

**Wat er is gebouwd:**
- **Instelling:** Instellingen › Zetten › "Gieten op doorlopen bij Kasuya (proef)", standaard uit (`brewconsole_drain_pour`). Geldt voor Gebalanceerd, Rond & vol en Helder & fris. Per brouwsel vast vanaf de start (`plan.drainMode`), ook na herladen.
- **Welke gieten:** vanaf de derde giet (`rec.drainGates`). De wachttijd na de bloom blijft op de klok, zoals Jelle aangaf.
- **Op de timer:** na elke giet die op Erdoor wacht, verschijnt een grote knop **Erdoor · volgende giet** (zelfde vorm als Bed droog, ook in de teltafelmodus).
  - Vóór de kloktijd: "Wacht · 0:18", met "Volgende: giet tot 180 g · rond 1:30, of zodra het erdoor is". Eerder tikken mag.
  - Na de kloktijd zonder tik: "Wacht tot het erdoor is", "+0:12 na de klok", één zacht seintje en (met stem aan) "Is het water erdoor? Tik dan Erdoor." De knop pulseert zacht (niet bij minder beweging).
  - Een tik start meteen de volgende giet (belletje, stem "Giet tot … gram"); de rest van het schema, de streepjes op de ring en het verwachte einde schuiven mee.
  - "Ongedaan maken" (8 s) zet een per ongeluk getikte Erdoor terug.
  - De eerste drie keer staat er uitleg onder de knop.
- **Elders:** het schema toont "na Erdoor (±1:30)" voor gieten die nog wachten; de live balk zegt "tot 180 g zodra het erdoor is"; de klaar-check en de brouwtijd-tegel noemen het.
- **Na afloop:** het Klaar-scherm meet bed droog tegen de verwachting na je laatste Erdoor, en zet per giet de gemeten doorlooptijd naast de klok ("Erdoor getikt: na giet 2 in 0:41, na giet 3 in 0:38 … — de klok rekent 0:45 per giet"). Elke tik staat als gebeurtenis `drained` in het record (terugdraaien: `drained_undo`), zodat de app later jouw eigen doorlooptijd per hoeveelheid kan leren (optie F).
- **Veiligheid:** een vergeten brouwsel stopt nog steeds na 15 min; bij wachten telt dat vanaf de gemiste kloktijd.
- **Ongewijzigd:** recepten, grammen, maling, advies en de rekenkern (zelfde hash).

**Testresultaten:**
- Nieuw blok "Gieten op doorlopen (Kasuya)" in `tests/brewconsole.pure-logic.test.mjs`: gates, schema zonder tik, vroege en late tik, wachten, tikken uit gebeurtenissen met terugdraaien, doorlooptijden, verwachte eindtijd.
- Nieuwe schermtest in `tests/kernflow.smoke.test.mjs`: standaard uit, aanzetten, Erdoor, ongedaan maken, wachten na de klok, herladen met herstel, samenvatting en record.

## Audit Fase B: V1, V2, V3, V5, V6, V7, V8, V9, V10, V11 (keuze Jelle, okt 2026)

**Aanleiding:** het auditrapport `onderzoek_audit_engine_recepten.md`. Jelle koos deze tien punten, met de opdracht om bij twijfel eerst verder te onderzoeken. De rekenkern is ongewijzigd (hash 1b13e449…).

### V6 · Omschrijving van Perger
"in 2,5 min klaar" klopte niet met het schema (1:40). Nu: "bloom en één lange giet". Een test controleert dat de omschrijving geen tijd noemt.

### V7 · Herkomst van de rekenkern
- `docs/rekenkern.md` legt vast:
  - wat de bundel is;
  - dat de TypeScript-bron niet in deze repository staat;
  - de volledige sha256;
  - hoe je hem ooit verantwoord wijzigt.
- `tests/engine-integrity.test.mjs` faalt bij elke onbedoelde wijziging.
- Open: als je het oorspronkelijke TypeScript-project hebt, hoort de bron onder `engine/`.

### V11 · Wisselvallige R-02-test
- De test liep zelden vast ("Zet opnieuw" na herladen); los en bij zes parallelle runs nooit. De oorzaak is niet gevonden.
- Wat er nu gebeurt: de test wacht eerst op Home. Mislukt het toch, dan meldt hij wat er na het herladen in de opslag stond: aantal koppen, `lastBrew` per boon, opgeslagen records en of de kaart verborgen was.
- Er is geen test overgeslagen.

### V1 · Sterkte per smaak en techniek (MODEL_POLICY 4.0)
**Probleem:** de twee TDS/EY-vensters gaven 1:17,4 tegen 1:17,6. Daardoor zetten "Rond & vol" en "Helder & fris" even sterk. Sterkte (TDS) is in het onderzoek van UC Davis de grootste smaakdrijver.

**Wat er nu is:** `PROFILE_RATIO`, met eigen verhoudingen op de V60.

| Smaak of techniek | Verhouding | Herkomst |
|---|---|---|
| Rond & vol | 1:15 | Kasuya 20 g / 300 ml |
| Gebalanceerd | 1:16 | eigen stap |
| Helder & fris | 1:17 | eigen stap |
| Hoffmann (ook op de Chemex) | 1:16,7 | 30 g / 500 g |
| April | 1:15 | 20 g / 300 g |
| Rao | 1:16,5 | 20 g / 330 ml |

**Onderzoek bij twijfel:**
- De gepubliceerde recepten zetten allemaal sterker dan de oude ±1:17,4.
- Dat zoet en fruitig bij lagere TDS horen en bitter en vol bij hogere, komt uit Frost e.a. 2020 en Guinard e.a. 2023 (volgens samenvattingen).
- De stappen 1:16 en 1:17 zijn eigen keuzes in die richting en staan zo gelabeld.

**Regels:**
- Profielen zonder eigen bron (Basisrecept, Bloemig, Sirooprig, Perger) en de Chemex-recepten behalve Hoffmann houden het venster.
- De dosis blijft binnen 15–22 g. Op de grens zegt de verhoudingstegel dat de verhouding daardoor afwijkt; elders staat de herkomst eronder ("volgens Kasuya, 20 g op 300 ml" of "eigen stap, tussen 1:15 en 1:17").
- De sterktestappen (±8 %/±4 %) werken erbovenop.
- `MODEL_POLICY.version` gaat naar 4.0, dus oude koppen houden hun versie.
- De gouden recepten zijn opnieuw gegenereerd. Alleen de acht bedoelde profielen veranderen: zeven op de V60 en Hoffmann op de Chemex.
- **Toetsen:** proef E1 (blind, A/B) uit het rapport.

### V3 · Rao volgens zijn eigen recept
**Onderzoek:**
- Twee onafhankelijke samenvattingen van het Hario-interview geven dezelfde structuur: bloom van 60 ml (3× de dosis) met stevig draaien; na 40 s gieten tot 200 ml en zacht draaien; gieten tot 330 ml zodra ±70 % is doorgelopen, met een zachte draai; klaar op 4:00–4:30.
- Een Home-Barista-citaat van Rao's blog bevestigt de bloom van 3:1.
- De volledige tekst was niet bereikbaar (hario.co.uk en scottrao.com zijn geblokkeerd in deze sessie).

**Gebouwd:**
- Een eigen tak in `buildPourSchedule` (`RAO_*`): bloom 3× de dosis (maximaal 25 % van het water), giet 1 op 0:40 tot 60 %, giet 2 rond 1:45 tot 100 %, klaar op 4:15. Het moment 1:45 is een eigen schatting, en dat staat erbij.
- De draai-instructies staan bij elke giet.
- De naam is "Rao". Rao is geen tweeling meer van Bloemig, want het oude schema was het algemene schema.
- Rao maalt fijn. De notitie zegt "loopt het veel sneller dan 4:00 en smaakt het dun, een klik fijner". De start-klik zelf is niet veranderd: dat is een apart receptbesluit.

### V5 · Hoffmann op de Chemex
**Onderzoek:** geen eigen Chemex-schema van Hoffmann gevonden; alleen een derde partij noemt "aangepast van zijn V60-recept, ±4:15".

**Gebouwd:** de naam is nu "Hoffmann (V60-techniek)". De notitie zegt dat het zijn V60-techniek is en dat het dikkere filter trager doorloopt. Het schema is ongewijzigd.

### V2 · Zuur en sterkte (diag-2026.4)
**Onderzoek:** zuurheid stijgt met de sterkte (titreerbare zuurgraad ∝ TDS) en daalt met de extractie: het zuurst bij hoge TDS en lage extractie (Batali e.a. 2021; SCA-samenvatting). Fijner malen verhoogt in een filter allebei.

**Gebouwd:**
- Bij "scherp zuur" met een goede sterkte, zonder "leeg", blijft de stap één klik fijner (de klassieke regel, zekerheid "mogelijk").
- Er komt een tip bij: "Blijft hij zuur na deze stap, probeer dan iets minder koffie."
- Te sterk + zuur gaf al minder koffie.

**Toetsen:** V8 telt per soort stap hoe vaak het beter of slechter werd.

### V9 · Eigen doorloop-exponent
- `personalDoseTimeExponent()`: kleinste kwadraten op ln(bed droog) tegen ln(dosis).
- Alleen Kasuya-koppen zonder bypass, met een Bed droog-tik.
- Minstens 8 koppen, over minstens 15 % dosisbereik, begrensd op 0–1.
- Zodra die er zijn, vervangt het eigen getal de 0,4 bij het verwachte einde (optie B). De tegel zegt dat erbij.

### V10 · Gemeten vasthouden
- Instellingen › Zetten › "Gebruik mijn gemeten vasthouden" (standaard uit).
- Met ≥ 5 bruikbare metingen (`measuredRetention`) vervangt jouw getal de aanname 2,0 g/g.
- Alleen voor recepten uit het venster (niet bij een eigen verhouding: die is het gegoten water) en niet bij bypass.
- De verhoudingstegel zegt het erbij ("met jouw gemeten vasthouden (2,25 g/g, n=…)").

### V8 · Jouw metingen
In Statistiek staat een nieuw blok, alleen-lezen:
- bed droog per techniek en per 50 ml (mediaan en spreiding, met het verwachte einde);
- per giet de Erdoor-tijd tegenover de klok;
- geteste stappen per soort (fijner, grover, meer of minder koffie: beter, gelijk of slechter);
- de status van de eigen doorloop-exponent.

### Testresultaten
- **Nieuwe blokken:**
  - "Audit: sterkte per smaak en techniek (V1)";
  - "Rao volgens zijn eigen recept (V3)";
  - "Hoffmann op de Chemex (V5) en Perger (V6)";
  - "eigen doorloop-exponent (V9)";
  - "metingen op een rij (V8)";
  - "zuur en sterkte (V2)";
  - `tests/engine-integrity.test.mjs` (V7).
- **Bijgewerkt, bewust en met reden in de test:**
  - de venster-tests gebruiken nu de profielen zonder eigen verhouding;
  - de tweelingtests (Rao is geen tweeling meer);
  - A-4 (Rao nu met bron);
  - de sterktestap-tests met de nieuwe doses;
  - `MODEL_POLICY` naar 4.0 en `diag-2026.4`;
  - de UI-tekst over wat een profiel stuurt;
  - de gouden recepten.

## Engine 2 (e2-2026.1): persoonlijke sterkte, tijdmodel en hendeltabel (keuze Jelle, okt 2026)

**Waarom:** het onderzoek in `onderzoek_audit_engine_recepten.md` en het ontwerp (Engine 2) laten vier dingen zien.
1. Sterkte (TDS) is de hoofdas van smaak (R01, R03, UC Davis-dataset).
2. Een los kop-oordeel is een zwak signaal. Een stap op elk antwoord zet het recept bijna elke tweede kop om.
3. De voorkeur is persoonlijk.
4. Je eigen doorloop wijkt structureel af van het schema.

Jelle koos ervoor Engine 2 te bouwen en te gebruiken: "Engine 2 is belangrijker dan de bestaande app, deze kan aangepast worden".

**Wat het doet** (volledig: `docs/engine2.md`):
- **Sterkte:** Engine 2 zet je sterkte uit al je geproefde koppen samen, met een rooster-posterior. Hoe scherp je proeft, leert hij zelf.
- **Bijsturen:** de sterkte verandert pas bij voldoende bewijs: drempel 0,70 zolang je zoekt, 0,85 in rust.
- **Verwacht einde:** dat volgt je eigen Bed droog, zodra er 3 koppen zijn.
- **Advies na het proeven:** dat komt uit een hendeltabel uit de data:
  - bitter en zoetheid gemist → eerst lichter, niet anders malen;
  - scherp zuur bij een goede sterkte → fijner én iets minder koffie;
  - droog → controle.

**Aansluiting op de app:**
- **Standaard aan.** Uit te zetten in Instellingen → Rekenkern; dan werkt alles als voorheen.
- **Bestaande engine:** levert de techniek. Zijn recept zonder Engine 2-argument is ongewijzigd, dus de gouden recepten blijven gelijk en de rekenkern-hash ook.
- **Onder Engine 2:**
  - de sterkte per zak ("Zet opnieuw") en klaargezette dosisstappen van de oude engine gelden niet; maalstappen wel;
  - het Engine 2-paneel vervangt het oude advies, dat ter vergelijking zichtbaar blijft.
- **Record:** elke kop bewaart `plan.inputs.e2`, zodat het recept na herladen exact terug te rekenen is.

**Getoetst:**
- `tests/engine2.test.mjs`:
  - de massabalans en de omgekeerde formule;
  - de antwoordkansen;
  - de beslisregel: drempel, rust, eerste koppen, half meetellen, deterministisch;
  - het tijdmodel;
  - het recept: dosis, grens, eindtijd, handmatige afwijking;
  - de hendeltabel;
  - de schakelaar.
- Een proefrit op de eigen back-up (alleen lokaal, niet in de repo) gaf:
  - doel 1:18,9 (band 1:17,8–1:21,7);
  - 2 wijzigingen in 9 koppen, tegen 6 bij de oude engine;
  - verwacht einde 4:20 in plaats van 3:30.

## Engine 2 · e2-2026.2: blinde paren, per zak, verdunnen, maling (keuze Jelle, okt 2026)

Jelle: "bouw de volgende stappen van Engine 2". Details staan in `docs/engine2.md` §7.

- **Blinde paren:**
  - Elke A/B-proef met twee doses telt nu mee in de sterkte. Ook de oudere "helder"-proeven.
  - Het model is Thurstone met asymmetrisch nut; te sterk kost meer.
  - Zolang Engine 2 onzeker is (meer dan ±10 %), stelt hij zelf een kalibratiepaar voor: ±15 %, later ±8 %. Dat vervangt onder Engine 2 de "helder"-proef.
- **Rust:**
  - Engine 2 komt pas in rust als het doel ook het midden van de schatting is.
  - Wijkt de schatting later af, dan zoekt hij weer.
  - Dit volgde uit een test: na één paar kon hij anders in rust blijven naast de schatting.
- **Per zak:** een kleine afwijking, alleen bij duidelijk bewijs (3+ koppen, 70 %). Bij Jelle's eigen data: geen afwijking voor Halo of Kenya.
- **Onder de dosisgrens:** Engine 2 zet op de grens en vult na het zetten aan met heet water. Er komt een eigen tegel; de hoeveelheid gaat het record in.
- **Maling:**
  - Engine 2 leert wat één klik met je doorloop doet.
  - Is dat bekend, dan zegt hij hoeveel klikken je naar de schematijd brengen. Anders stelt hij een kleine proef voor.
  - Bij Jelle's data is het effect nog onbekend: 2 standen, te weinig koppen.
- **Toetsing:**
  - `tests/engine2.test.mjs`: 18 nieuwe tests, 50 in totaal;
  - `tests/engine2.smoke.test.mjs`: 2 nieuwe browsertests, 6 in totaal.
- **Jouw recept:** blijft zonder paren gelijk (1:18,9 bij 350 ml).

## Engine 2 · e2-2026.3: gemeten TDS, tips als proef, meetlat (keuze Jelle, okt 2026)

Jelle: "bouw de volgende stappen van Engine 2". Details staan in `docs/engine2.md` §8.

- **Gemeten TDS:**
  - een optioneel refractometerveld onder "Meer meten" (0,4–2,5 %, anders niet opgeslagen);
  - een gemeten kop telt met de gemeten TDS;
  - vanaf 3 metingen per brewer rekent Engine 2 met je eigen extractie, en leert hij wat één klik met de extractie doet.
- **Karakter:** de scherp-zuur-tip rekent met je gemeten extractie per klik, als die bekend is. Het blijft een tip.
- **Tips als proef:**
  - "Probeer bij je volgende kop" zet één proef klaar (sterkte, en bij scherp zuur ook de maling);
  - het receptscherm stelt hem één keer in, met "Toch niet";
  - Start neemt hem mee in het record (`plan.inputs.e2.trial`);
  - de uitkomst is "Vergeleken met je vorige kop".
- **Meetlat** in Statistieken: wijzigingen Engine 2 tegen de oude engine, goede koppen, zekerheid, proefuitkomsten, gemeten extractie.
- **Home:** een Engine 2-regel op "Je volgende kop".
- **Niet gedaan:** automatisch leren van proefuitkomsten. Daar zijn eerst uitkomsten voor nodig.
- **Toetsing:**
  - `tests/engine2.test.mjs`: 11 nieuwe tests, 61 in totaal;
  - `tests/engine2.smoke.test.mjs`: 3 nieuwe browsertests, 9 in totaal;
  - `tests/kernflow.smoke.test.mjs`: 1 nieuwe (TDS opslaan);
  - volledige suite 1075/1075. De rekenkern-hash is ongewijzigd.
- **Jouw data:** geen TDS-metingen, dus hetzelfde recept (15,8 g op 300 ml, 18,5 g op 350 ml). De meetlat over je laatste 9 koppen: Engine 2 veranderde 2×, de oude engine stelde 6× een stap voor; sterkte goed bij 4 van de 9.

## Engine 2 · e2-2026.4: leren van proeven, doorloop per zak, processignaal (keuze Jelle, okt 2026)

Jelle: "bouw de volgende stappen van Engine 2". Details staan in `docs/engine2.md` §9.

- **Leren van proeven:** een tip die bij jou 2× beter uitviel, staat voorop. Een tip die 2× slechter uitviel (en vaker slechter dan beter), zet Engine 2 niet meer klaar. De telling staat er altijd bij. Het recept verandert hier nooit door.
- **Doorloop per zak:** alleen het niveau, gekrompen naar de brewerwaarde (gewicht 3 koppen). Een andere maalstand schuift het verwachte einde mee, zodra het klikeffect bekend is.
- **Processignaal:** Bed droog meer dan 20 % (en 3× de spreiding) naast je eigen verwachte einde geeft een controle (verstopping of kanaalvorming). Niet tegen het schema: dan zou het bij Jelle elke kop afgaan.
- **Meetlat:** wijzigingen per 10 koppen (doel ≤ 2), "lekker" over de laatste 10, en koppen tot de eerste lekkere per zak.
- **Bewust niet:** de waardering als signaal voor de sterkte. In de dataset scheelt die ±0,3 punt tegen een ruis van 1,56.
- **Toetsing:**
  - `tests/engine2.test.mjs`: 7 nieuwe tests, 68 in totaal;
  - `tests/engine2.smoke.test.mjs`: 2 nieuwe browsertests, 11 in totaal.
- **Jouw data:** dosis gelijk (15,8 g op 300 ml). Halo loopt iets sneller door, dus het verwachte einde wordt 4:15 in plaats van 4:20. Lekker bij 6 van je laatste 9 koppen; een nieuwe zak had mediaan 2,5 koppen nodig tot de eerste lekkere.

## Engine 2 · e2-2026.5: snelheid, invarianten, verloop, herhaalbaarheid (keuze Jelle, okt 2026)

Jelle: "bouw de volgende stappen van Engine 2". Details staan in `docs/engine2.md` §10.

- **Snelheid:**
  - de beslisregel kostte 126 ms bij 50 koppen en 1,6 s bij 1.000, bij elke tik op het receptscherm;
  - nu worden de uitkomsten onthouden en gaat het stapsgewijs: 1–5 ms;
  - exact dezelfde uitkomst als alles opnieuw afspelen (getoetst op de eigen back-up en op vaste voorbeelden);
  - de eerste berekening na het openen van de app blijft een volledige run.
- **Invarianten-sweep:** een nieuw testbestand met 11 eigenschappen over willekeurige reeksen.
- **Gevonden en opgelost:** een stap tegen het net gegeven antwoord in (2,3 % van de stappen bij willekeurige antwoorden, 0 bij Jelle). Engine 2 stapt nu nooit tegen het laatste antwoord in.
- **Verloop:** een grafiek in de meetlat met je doel (trap), de band, en je koppen met het antwoord als vorm.
- **Herhaalbaarheid:** hoe vaak je bij dezelfde sterkte hetzelfde antwoordt. Bij Jelle 6 van de 10.
- **Toetsing:**
  - `tests/engine2.test.mjs`: 4 nieuwe tests, 72 in totaal;
  - `tests/engine2.invariants.test.mjs`: 11 nieuwe;
  - `tests/engine2.smoke.test.mjs`: 1 nieuwe browsertest, 12 in totaal.
- **Jouw recept:** gelijk (15,8 g op 300 ml, 18,5 g op 350 ml).


## Zakherkenning: alle gevonden fouten hersteld (keuze Jelle, nov 2026)

Jelle leverde 8 voorbeeldzakken en webshopschermen aan (Coffee Roasting Man ×3, Blommers ×2, Zwarte Roes ×2, Wonder Beans) en koos "fix all". De zakken zijn de toetsset in `tests/bean-scan-zakken.test.mjs`. De analyse en het ontwerp voor de herbouw staan in het verslag (punt 3).

- **Eerst velden, dan woorden** (`parseBeanText`, nieuw en zonder DOM, zodat het te testen is):
  - smaak komt alleen nog uit regels die smaak kunnen zijn;
  - regels met een ander veld (Process, Variety, Region, Origin …) tellen niet mee;
  - is er een notitieveld (Notes/Taste/Smaak), dan tellen beschrijvende zinnen ook niet mee;
  - een afgebroken notitieregel ("Apple | Tangerine |" + "Green Tea") hoort er nog bij.
- **Proceswoorden zijn geen smaak meer:**
  - double/lactic/anaerobic fermented, lactic bacteria en sugarcane decaf zijn weg;
  - een kale "fermented" als smaak blijft wel.
  - "Roasted red apple" geeft alleen appel, geen geroosterd. "Roasted hazelnut" blijft geroosterd.
- **Semi-washed** wordt niet meer stilletjes washed. Het woord zat erin, en dat ging in tegen de eigen ontwerpregel. De controlekaart vraagt het nu.
- **Experimenteel** herkent nu ook:
  - experimental washed/natural/honey en experimental;
  - double/triple fermented;
  - lactic (fermented/fermentation);
  - thermal shock en inoculated.
- **Cafeïnevrij:**
  - herkend: decaf, cafeïnevrij, Swiss Water, ethyl acetate;
  - een eigen keuzeknop naast experimenteel;
  - opgeslagen als `bean.decaf` en zichtbaar in de bonenlijst;
  - de knop 'Experimenteel / dubbele fermentatie' heet nu 'Experimenteel proces' (de volle tekst staat in het schermlezerlabel), zodat beide knoppen op één regel passen en het formulier binnen 4 schermhoogtes blijft (VA-24);
  - stuurt het recept niet.
- **Gedeeld hoofdwoord:** "gedroogd & tropisch fruit" en "milk and dark chocolate" worden uitgeschreven.
- **Smaakwoorden:**
  - nieuw: magnolia (bloemig), green tea (nieuwe tag Groene thee), lime leaf en herbal (kruidig, niet limoen), spices;
  - wat geen tag heeft (red fruit, fruity, aloe vera) wordt niet geraden, maar komt als eigen notitie in het notitieveld.
- **Variëteit:** Aji Bourbon en Bourbon Aji worden 'Aji Bourbon' (Overig), niet meer rode Bourbon.
- **Regio:**
  - tikfouttolerantie alleen bij namen van 5+ letters (lime gaf eerder Limu);
  - zonder bekende regio telt de waarde van het regioveld ("REGION ACEVEDO -FINCA LAS BRISAS" → Acevedo).
- **Finca, hacienda, sitio, fazenda** worden ook zonder label herkend, met de OCR-ruis achteraan eraf.
- **Naam en brander:**
  - de naam was bij 6 van de 8 fout (land, brander of OCR-ruis);
  - nu telt een veld "Name";
  - een brander wordt herkend aan een slogan eronder ("… COFFEE"), een los woord in hoofdletters boven een landregel, of een webadres (www.blommers.coffee);
  - een losse landregel krijgt de lotnaam of de finca erbij;
  - algemene zakteksten, beschrijvende zinnen, smaakrijen en kopregels van het etiket zijn nooit de naam.
- **Webshop:**
  - "espresso prep" (een maalkeuze) telt niet als beoogd gebruik;
  - noemt de zak espresso én filter, dan is het omni;
  - meerdere zakmaten ("250g, 1KG") geven geen zakgrootte.
- **Hoogte:** een bereik achter een label zonder eenheid ("ELEVATION 1580 - 1680") geeft het gemiddelde.
- **Foto-voorbewerking**, gemeten met Tesseract 5.1.1 (eng+nld) op 6 aangeleverde afbeeldingen. Telling: kernwoorden gelezen van de 45:

  | Voorbewerking | Gelezen |
  |---|---|
  | Oud: zwart-wit met één drempel (Otsu) | 28 |
  | Kleur | 32 |
  | Grijs met contraststrekking (1e–99e percentiel) | 33 |
  | Grijs met contraststrekking én een tweede pas op kleur | 35 |

  - De app doet nu twee passen: grijs eerst, dan kleur.
  - In de browser kost dat 2–5 s per foto (headless Chromium).
- **Herstelde opmerking:** Aroma Nativo is Luis Marcelino uit Pitalito, Huila (Colombia), niet Honduras. Het stond alleen in een opmerking.
- **Toetsing:** `tests/bean-scan-zakken.test.mjs`, 18 tests (8 zakken, 9 losse regels, 1 voorbewerking). Alle bestaande tests blijven groen.
- **Nog steeds zwak:** echte zakfoto's met een etiket in kolommen of kleine letters (Blommers, de rechterkolom van Wonder Beans). Dat zit in de OCR zelf. Voor de herbouw is gekozen voor een combinatie van QR-code, betere voorbewerking en een AI-lezer (met toestemming).

## Engine 3: voorbereiding klaar (keuze Jelle, nov 2026)

Jelle: "Analyseer alles tot in de puntjes, bereid alles voor om de nieuwe engine te bouwen", zonder directe rekening met de frontend. Alles staat in `docs/engine3/` en `engine3/`. De huidige app is niet veranderd.

- **Toolchain:**
  - TypeScript 7 strict (alleen wisbare syntax, zodat Node 22 de bestanden direct draait);
  - esbuild voor de bouw;
  - node:test en fast-check voor de tests;
  - `npm run e3:check` draait in CI, als eigen stap na de QA-suite.
- **Contract (concept 0.1):** `learn(logboek) → toestand` en `plan(toestand, vraag) → advies`, puur. Er zijn 12 vaste regels, waaronder de besluiten over Kasuya en dat sterkte persoonlijk is.
- **Datamodel:** een logboek met 10 soorten gebeurtenissen, waar alleen aan wordt toegevoegd.
  - Samenvoegen kan in elke volgorde (getoetst met fast-check).
  - Een gebeurtenis intrekken en een zetsel verwijderen kunnen ook.
- **Migratie** van backupVersion 3:
  - deterministisch, zonder verzinnen en zonder weggooien (`legacy`);
  - op Jelles back-up: 105 gebeurtenissen, 0 fouten, 12 van de 12 proeven over.
- **Technieken en regeltabel als data:**
  - de 8 technieken met bronklasse en de exacte getallen uit de bronnen; waar een tijd ontbreekt, staat een gemarkeerde plaatshouder;
  - de regeltabel volgt het verslag;
  - het smaakwiel wordt uit de app gegenereerd, en een test bewaakt dat het gelijk blijft.
- **Meetopstelling:** een 'virtuele Jelle' met een voorkeur van 1,17 % TDS (uit Engine 2) en 6 werelden.
  - Nulmeting, 200 herhalingen: Engine 2 scoort 46 % 'precies goed' tegen 52 % voor het orakel. Het vaste recept haalt 24 %.
  - Sterkte is dus bijna verzadigd; de winst moet uit molen, tijd, techniek en smaak komen.
- **Toestelcheck:** `toestelcheck.html` in de root test persist, IndexedDB, AES-GCM/PBKDF2, WebAssembly, BarcodeDetector, bestanden delen en Worker/OffscreenCanvas. Nog te draaien op de iPhone.
- **Open punten** (`docs/engine3/07-open-punten.md`):
  - Wendelboe past niet bij zijn rol;
  - de temperatuur bij Hoffmann en Wendelboe ontbreekt;
  - Osmotic Flow heeft geen schema;
  - meetplan voor eigen data.

### Engine 3 · besluiten van 5 nov 2026

- **Wendelboe:** houdt de rol voor bloemige en theeachtige koffies, met zijn eigen recept (bloom roeren, doorlopend in rondjes). Geen 'lage agitatie'-variant; 'Serene pulse' en 'Nordic light' vervallen.
- **Temperatuur:**
  - Hoffmann: net van de kook (100 °C op de ketel; Hario USA 'the hotter, the better'). Donker 88 °C (klasse C).
  - Wendelboe: 96 °C als aanname (klasse C). Zijn eigen gids noemt geen getal; zijn café zet AeroPress met 96 °C. Bij donkere branding Philocoffea (88/83 °C).
- **Toestelcheck op de iPhone** (iOS 18.7, Safari 27.0.1, ook vanaf het beginscherm): alles werkt behalve `persist` (niet toegekend) en `BarcodeDetector` (niet aanwezig).
  - De back-up blijft dus nodig.
  - Engine 3 neemt een eigen QR-decoder mee.
- **Meetplan voor eigen data:** later.

### Engine 3 · synchronisatie in het bouwplan (5 nov 2026)

- **Besluit:** de synchronisatie wordt bouwstap 0, vóór de rekenlogica. iOS geeft de app geen blijvende opslag, en rechtstreeks aan iCloud koppelen kan niet zonder betaald Apple-ontwikkelaarsaccount.
- **Opzet:** een eigen, gratis Cloudflare Worker die alleen versleutelde blokken bewaart (AES-GCM, sleutel uit een wachtwoordzin via PBKDF2). De iCloud Drive-back-up via het deelmenu blijft de reserve.
- **Ontwerp:** `docs/engine3/08-synchronisatie.md`.

### Engine 3 · bouwplan en stap 0a–0c (5 nov 2026)

- **Bouwplan:** `docs/engine3/09-bouwplan.md`, met poorten per stap (0 synchronisatie, 1 logboek→toestand, 2 recept, 3 sterkte, 4 tijd en molen, 5 techniekkeuze, 6 zakherkenning, 7 smaakprofiel, 8 samenstellen).
- **Synchronisatie gebouwd** in `engine3/sync/`: versleutelde, onveranderlijke blokken (PBKDF2 600.000 rondes, AES-GCM, blok-id als gebonden gegeven), server als `Request → Response` met geheugen- en Cloudflare-KV-opslag, en een client met push, pull en opruimen. De engine zelf blijft zuiver; de synchronisatie staat ernaast.
- **Getoetst:** 19 nieuwe tests (totaal 43), onder meer: verkeerde zin, gewijzigd of verwisseld blok worden geweigerd; twee toestellen komen in willekeurige volgorde op hetzelfde logboek uit; een gewiste app herstelt zonder conflict; de server bewaart geen leesbare tekst.
- **Nog te doen door Jelle (stap 0d):** Cloudflare-account en uitrollen, zie `docs/engine3/08`.

### Engine 3 · stap 1 klaar (5 nov 2026)

- **`learnFacts()`** (`engine3/src/state.ts`, uitleg in `docs/engine3/10-toestand.md`): het effectieve logboek wordt per zak en per zetsel omgezet in feiten (werkelijk gebruikte waarden, tijden, 'erdoor' per giet, status, oordeel). Nog zonder model.
- **Getoetst:** 10 nieuwe tests (totaal 54), onder meer dezelfde toestand bij elke volgorde en dubbeling. Op Jelles back-up: 105 gebeurtenissen, 5 zakken, 20 zetsels, 9 met sterkte, 0 met 'erdoor'-tik.

### Engine 3 · stap 2 klaar (5 nov 2026)

- **`buildRecipe()`** (`engine3/src/recipe.ts`, uitleg in `docs/engine3/11-recept.md`): techniek, dosis, water en branding in, gietschema met temperatuur, verwacht einde en meldingen uit.
- **Besluiten verwerkt:** Hario-momenten bij elke hoeveelheid, Kasuya 40/60 met instelbare eerste verdeling (50+70, 40+80, 80+40), Kasuya-temperatuur per branding (93/88/83 °C, onbekend 92 °C), Hoffmann net van de kook, Wendelboe 96 °C als aanname.
- **Gegevens:** `ReferencePour` heeft nu `waitForDrain` (Kasuya vanaf de tweede giet; ook de laatste gieten van Gagné en Rao).
- **Getoetst:** 12 nieuwe tests (totaal 66), onder meer het exacte brongetal per techniek bij de referentiehoeveelheid en een eigenschapstest over 120–800 g.

### Engine 3 · stap 3 klaar (5 nov 2026)

- **`strengthPlan()`** (`engine3/src/strength.ts`, uitleg in `docs/engine3/12-sterkte.md`): de sterktemodule, voorlopig dezelfde rekenkunde als Engine 2 (e2-2026.5), gelezen uit het logboek. De nulmeting laat weinig ruimte zien (46 van 52 %); verbeteren kan later met de meetopstelling als scheidsrechter.
- **Poort gehaald:** in alle zes werelden zijn alle vijf maatstaven gelijk aan Engine 2 (200 herhalingen). Een test eist bovendien dezelfde dosis bij elke kop. 'Tegen het oordeel in' blijft 0 %.
- **Kleine wijzigingen:** `FactState.trials` bewaart nu het moment van elke proef, en `CupFacts` heeft `dilutionG`.
- **Getoetst:** 14 nieuwe tests (totaal 80), onder meer een eigenschapstest dat de dosis nooit tegen het oordeel in gaat.

### Engine 3 · stap 4 klaar (5 nov 2026)

- **`grindPlan()`** (`engine3/src/grind.ts`, uitleg in `docs/engine3/13-tijd-en-molen.md`): Bayesiaanse regressie van ln(doorloop na de laatste giet) op techniek, klik, hoeveelheid en zak, met de natuurkundige verwachting (−11 % per klik) als prior. Geeft het verwachte einde met band, de kans dat het in de band valt, en zo nodig een klikadvies (hooguit 4 klikken, binnen klik 8–25).
- **Molen:** BrewTuner en Beean bevestigen de C3S Pro, maar noemen geen micron per klik; andere bronnen geven 83 en 20 micron. Daarom rekent de engine niet met microns; het effect van een klik leert hij uit jouw zetsels (`engine3/src/data/grinder.ts`).
- **Meetopstelling:** acht werelden, in alle werelden minstens 97 % op tijd (vaste klik 16: 15–99 %), met een gemiddelde klikstap onder 0,1.
- **Eén afwijking van Engine 2 in stap 3:** de afwijking per zak gaat nooit tegen het laatste antwoord in. Daardoor 0 % in plaats van 0,05–0,23 % stappen tegen het oordeel in, tegen maximaal 0,24 punt 'precies goed'.
- **Nog niet getoetst op eigen tikken:** de back-up bevat geen 'erdoor'-tikken en maar twee naburige klikstanden (16 en 17); het meetplan in 07 moet het klikeffect zichtbaar maken.

### Engine 3 · stap 5 klaar (5 nov 2026)

- **`chooseTechnique()`** (`engine3/src/technique.ts`, uitleg in `docs/engine3/14-techniekkeuze.md`): volgorde zelf gekozen → jouw gewonnen proef → vergelijkbare zakken → regeltabel → Kasuya. Een afwijking van Kasuya is altijd een paar-proef met Kasuya als controle; alleen Chemex → Hoffmann is een direct besluit. `trialProposalFor()` maakt de twee recepten.
- **Bewaking:** pas na 2 geproefde Kasuya-koppen van de zak, nooit twee proeven tegelijk, een afkoelperiode van twee koppen, geen herhaling van een variant die al is geprobeerd, en nooit Osmotic Flow (geen schema).
- **Vergelijkbare zakken:** zelfde proces, brandingklasse en minstens één gedeelde smaakcategorie; twee netto gewonnen proeven maken een techniek de standaard.
- **Meetopstelling** (`engine3/eval/technique-sim.ts`): nergens meer spijt dan altijd Kasuya, minder dan twee proeven per zak; bij 80 % juiste regels daalt de spijt van 0,74 naar 0,37.
- **Frontend moet:** de proef kunnen aanbieden, blind laten kiezen en vastleggen als `pair.trial` met `kind: 'technique'`, en 'ongelijk doorlopen' meegeven als `feedback`.

### Engine 3 · stap 8 klaar (5 nov 2026)

- **`createEngine()`** (`engine3/src/engine.ts`, uitleg in `docs/engine3/15-samenstellen.md`): `learn()` en `plan()` zetten techniek, water uit de kopgrootte, sterkte, recept, molen en proef achter elkaar en leggen per module uit waarom. Contract `e3-contract-1.0`: `PlanRequest` kreeg het optionele veld `feedback`. Doel (helder, gebalanceerd, rond) zet bij Kasuya de eerste giet.
- **Dosisgrenzen:** V60 15–22 g (uit de oude app, geschat), Chemex geen grens; daarbuiten wordt begrensd met een waarschuwing.
- **Molen:** zonder gelogde doorlooptijden voor een techniek zet het advies hooguit 1 klik verschil, daarna 2, 3, 4 (de natuurkundige verwachting is een beginpunt, geen bewijs). Meetopstelling opnieuw gedraaid: minstens 97 % op tijd in alle werelden.
- **Poort:** op jouw koppen (lokaal) gelijk aan Engine 2: 3 goede kant, 1 verkeerde, 5 geen richting. De vijf vaste regels uit het contract zijn eigenschapstests op `plan()`. `npm run e3:check` bouwt de bundel en draait er een rooktest op.
- **Niet gedaan:** een schakelaar in de oude app. De frontend wordt later opnieuw gebouwd rond `createEngine()`.

### Engine 3 · stap 6 klaar (5 nov 2026)

- **Tekst:** `parseBeanText` (en alles eromheen: naam, brander, zakgrootte, branddatum, smaaknotities, hoogte, boerderij) is overgezet naar strikte TypeScript (`engine3/src/bean/text.ts`). De woordenlijsten worden uit de app gegenereerd (`gen-bean-scan-data.mjs`). Een differentiële test eist dezelfde uitkomst als de app, op alle app-testteksten (inclusief de 8 voorbeeldzakken) en 600 willekeurige etiketten.
- **Boonvelden:** `scanBeanText()` maakt er velden van volgens het datamodel: proces in drie assen, hoogte als bereik (de app middelde), notities in drie lijsten, bron per veld. Niets geraden; fuzzy treffers en webshoptekst worden gemarkeerd.
- **QR:** jsQR 1.4.0 (Apache-2.0) in een aparte bundel (`engine3/qr`, de iPhone heeft geen `BarcodeDetector`) en `readQrPayload()` voor webadres, JSON, sleutel-waarde en tekst. Geen eigen decoder: een beproefd pakket is betrouwbaarder.
- **AI:** `POST /scan` op de Worker, alleen met toestemming per scan en een API-sleutel als geheim; vast model, limiet van 30 per dag, geen foto bewaard, antwoord is een voorstel dat eerst `validateAiScan()` doorloopt.
- **Aangepaste poort:** de meting '35 van 45 trefwoorden' op de foto's is niet te herhalen zonder die foto's; vervangen door de differentiële toets met de app.
- **Nieuwe devDependencies:** `jsqr` (in de QR-bundel), `qrcode` en `@types/qrcode` (alleen tests), alle drie exact vastgezet.

### Engine 3 · stap 7 klaar (5 nov 2026)

- **`tasteProfile()` en `beanFit()`** (`engine3/src/profile.ts`, uitleg in `docs/engine3/17-smaakprofiel.md`): gevoeligheid per smaakcategorie uit de blinde keuzevakjes (treffers en valse alarmen tegenover de notities van de zak), herkende notities en een woordenschat, waardering per categorie, proces en brandingklasse (kleine aantallen bijgetrokken), tendensen, en hoe goed een zak bij je smaak past.
- **Stuurt het recept niet:** een test eist hetzelfde `plan()`-advies met en zonder keuzevakjes, herkende notities, waardering en notitie.
- **Contract:** `tasting` kreeg het optionele veld `cataAsked` (is de keuzevraag gesteld), zodat 'niets aangevinkt' te onderscheiden is van 'niet gevraagd'. Bestaande gebeurtenissen blijven geldig; de frontend schrijft het zodra de vraag getoond is.
- **Alle stappen van het bouwplan zijn nu af** (0 t/m 8). Open blijft: stap 0d (uitrollen van de Worker), eigen metingen voor het klikeffect, en de frontend.

### Hulppagina's in de gebouwde map (5 nov 2026)

- **Probleem:** een gesleepte map naar Netlify wordt gebouwd (`npm run build` → `dist/`), en `dist/` bevatte alleen de app. `tokengenerator.html` en `toestelcheck.html` ontbraken daardoor. Daarnaast liet de service worker élke navigatie op dit adres de app-shell tonen, dus op een toestel waar de app al staat zou elke losse pagina toch de app tonen (aangetoond in een echte browser: `/tokengenerator.html` gaf 'Brew Console 2.0').
- **Herstel:** `scripts/build.mjs` kopieert beide pagina's naar `dist/`; `sw.js` serveert de app-shell alleen voor de hoofdmap en `index.html`, andere pagina's gaan naar het netwerk. Tests: `tests/sw-navigation.test.mjs` (nieuw) en de bouwtest eist de bestanden. In een echte browser met actieve worker tonen `/tokengenerator.html` en `/toestelcheck.html` nu hun eigen pagina.

### Besluit: geen AI-foto-herkenning voorlopig (5 nov 2026)

- Besluit Jelle: de AI-foto-herkenning (`POST /scan`, Anthropic-API) is het enige onderdeel dat geld kost; dat doen we niet, of in ieder geval nog niet.
- Gevolg: geen `ANTHROPIC_API_KEY` op de Worker; `/scan` geeft dan 404. Synchronisatie (gratis Cloudflare-plan), tekst, OCR, QR en het smaakprofiel blijven gratis werken. Code en tests blijven staan.

### Frontend · plan en F0 klaar (5 nov 2026)

- **Besluit Jelle:** de hele frontend wordt opnieuw opgebouwd rond `createEngine()`; layout en kleuren van de oude app hoeven niet behouden te blijven. Plan, schermen en stappen F0–F7: `docs/engine3/18-frontend.md`.
- **Naast de oude app:** de nieuwe app staat in `app3/` en wordt gebouwd naar `dist/app3/` (bereikbaar op `/app3/`). `npm run build` bouwt nu beide. De oude app verandert niet; omschakelen is stap F7.
- **Techniek:** TypeScript strict, Preact 10.29.8 (exact vastgezet) met esbuild, eigen CSS-tokens (licht/donker), IndexedDB voor het logboek. Geen router- of staatbibliotheek.
- **F0:** `app3/src/core/` (zonder DOM: `storage.ts`, `store.ts`, `router.ts`, `ids.ts`) met 5 kerntests; `app3/src/ui/` met schil, tabbalk (Zetten · Zakken · Logboek · Meer) en lege schermen; Playwright-schermtests (start, opslag overleeft herladen, 320 px zonder horizontale scroll). `npm run app3:check` draait in CI.
- **Store-regel:** eerst opslaan, dan het geheugen bijwerken; mislukt opslaan laat het logboek ongewijzigd. Ongeldige gebeurtenissen worden geweigerd (`validateEvent`).
- **Inspiratie:** Beanconqueror en Timer.Coffee bekeken; Filtru, BeanBench en Coffee Book waren niet op te halen en zijn dus niet beoordeeld (zie 18).

### Frontend · F1 klaar: Zakken (5 nov 2026)

- **Kern** (`app3/src/core/beans.ts`, 5 tests): lijst uit `FactState`, formulier als zuivere functies (`scanText`, `editForm`, `validateForm`, `beanUpsert`, `beanArchive`). Elk veld houdt zijn herkomst; een aangepast veld wordt bron 'user', een onaangeraakt veld houdt zijn bron. Proces en notities behouden hun detail (gisting, tags) zolang het veld niet is aangepast.
- **Scherm:** zakkenlijst (naam, brander, land, branding, dagen sinds branding, aantal koppen), toevoegen via plakken en/of QR-foto, controlekaart met herkomst per veld en waarschuwingen (gelijkenis, niet-eenduidig proces, webshop), bewerken, archiveren. De QR-lezer (jsQR) wordt pas geladen bij gebruik (codesplitsing).
- **Poort:** een geplakte tekst geeft dezelfde velden als `scanBeanText`; elk veld toont zijn herkomst. Playwright: plakken → opslaan → herladen, foutmelding zonder naam, QR-PNG (gemaakt met `qrcode`) wordt gelezen, bewerken en archiveren.
- **Bekend:** foto-OCR is er niet in de browser (staat niet in het plan; AI-foto is uit). Tekst plakken en QR zijn de routes.

### Frontend · F2 en F3 klaar: Zetten, recept en timer (5 nov 2026)

- **Zetten** (`core/brew.ts`, scherm `Zetten.tsx`): zak, kopgrootte (100–700 g), doel, methode, techniek en 'over de vorige kop' (de drie `FeedbackSignal`'s) → `plan()`. Het scherm toont dosis, water, temperatuur, klik, verwacht einde, het gietschema (met `*` voor 'wacht op doorlopen'), de redenen, de onzekerheid (banden) en waarschuwingen van de engine, plus een voorgestelde proef. Er wordt niets bijgerekend: een test eist dat `planBrew()` exact `plan()` teruggeeft. Een fout van de engine (`RecipeError`) of een kopgrootte buiten bereik wordt een melding, geen crash. De laatste keuzes (zak, kop, doel, methode, techniek) worden per toestel onthouden; de klachten niet.
- **Timer** (`core/timer.ts`, scherm `Timer.tsx`): de klok wordt **altijd afgeleid** uit de `brew.timer`-gebeurtenissen en de tijd van nu (anker = laatste start/pauze/verder), nooit uit een lopende teller. Daardoor houdt de klok de tijd bij vergrendelen, herladen of op een tweede toestel. Fases per giet: komt nog, wacht op doorlopen (`waitForDrain`, tot 'Erdoor' getikt is) of aan de beurt. 'Alles doorgelopen — klaar' schrijft erdoor, bed droog en klaar als drie gebeurtenissen met oplopende tijd (1 ms verschil) zodat de volgorde vastligt. Pauze, verder, 'Erdoor' ongedaan maken en stoppen (met bevestiging; een afgebroken zetsel telt niet mee). Wake lock en een korte trilling bij een nieuwe giet waar de browser dat toestaat; de tabbalk verdwijnt tijdens het zetsel.
- **Poort F3:** `learn()` geeft na het tikken dezelfde `endSec`, `bedDrySec`, `drainedAtSec` en `startedAtSec` als getikt (test). Playwright met nagebootste klok doorloopt zak → advies → timer → klaar, en laadt midden in het zetsel opnieuw met de juiste klok.
- **Bekend:** de engine rekent `lastDrainSec` vanaf de geplande tijd van de laatste giet (niet de werkelijke start). Bij Kasuya, waar giet 2 t/m 5 op doorlopen wachten, kan dat het eindtijdsmodel iets optrekken; dat is een engine-vraag voor de eigen metingen, geen scherm-vraag.

### Frontend · F4 klaar: Proeven (5 nov 2026)

- **Vragenlijst** (`core/tasting.ts`, scherm `Proeven.tsx`): één vraag per stap met voortgang. Volgorde met reden: sterkte, zuur en afdronk → **blinde** keuze van de negen smaakgroepen → pas daarna de notities van de zak (herkennen: ja/een beetje/nee) → waardering en notitie → doel (alleen met een doel), 'wat miste je' (alleen als het doel niet gehaald is) en 'ten opzichte van de vorige kop' (alleen met een vorige geproefde kop van dezelfde zak) → werkelijke waarden.
- **Contract:** `tasting` krijgt altijd `cataAsked: true` (ook bij een lege keuze), `minutesAfter` uit het 'klaar'-moment en `late` vanaf 120 min. Werkelijke waarden worden alleen als `brew.actuals` geschreven als er iets is ingevuld; niet ingevulde velden nemen het plan over. Waarden buiten het redelijke bereik blokkeren het opslaan met een melding.
- **Bewerken:** opnieuw proeven laadt de eerdere antwoorden; de laatste gebeurtenis wint (zoals de engine voorschrijft).
- **Poort:** een oordeel 'iets slap' verschijnt in het volgende advies als 'sterker' (Playwright, gehele stroom zak → timer → proeven → nieuw advies); `learn()` en `tasteProfile()` verwerken de uitvoer (kerntests).
- **Nog niet:** het vastleggen van een proef (`pair.trial`: welke van de twee was beter) — dat vraagt dat een voorgestelde proef als twee koppen gezet kan worden. Dat komt als F4b.

### Frontend · F4b klaar: proeven A tegen B (5 nov 2026)

- Stelt de engine een proef voor (`Advice.trial`), dan toont Zetten twee knoppen: kop 1 (controle) en kop 2 (variant). Elk zet een `brew.plan` met het recept en het `trialId` uit het voorstel, ongewijzigd. 'Zet gewoon dit recept' blijft mogelijk.
- Na het proeven van de tweede kop vraagt het scherm welke beter was (kop 1, kop 2, geen verschil) en schrijft een `pair.trial` (`kind: 'technique'`, dosis, techniek en klik van beide kanten). Daarna ziet de engine de uitkomst en stelt dezelfde proef niet opnieuw voor (kerntest met een bloemige zak: 2 Kasuya-koppen → voorstel → 2 proefkoppen → keuze → geen nieuw voorstel met hetzelfde id).
- **Bug onderweg:** een zak-id bevat zelf `:`; het proef-id (`tech:<zak>:<variant>:<n>`) moet van achteren gelezen worden. Vastgelegd in `core/trials.ts` en de test.
- **Niet getest in de browser:** de proefkaart zelf (er zijn daarvoor twee volledige zetsels met proeven nodig); de kernlogica is wel getest.

### Frontend · F5 klaar: Logboek en inzicht (5 nov 2026)

- **Logboek** (`core/insights.ts`, `Logboek.tsx`): koppen nieuwste eerst met zak, techniek, dosis, klik, tijd en waardering; 'nog te proeven' bij een klaar zetsel zonder proeverij. Detail met recept, werkelijke tijden (erdoor per giet), proeverij en verwijderen (`brew.delete`, met bevestiging; de kop verdwijnt uit de toestand en dus uit het advies).
- **Meer → Smaakprofiel:** gevoeligheid per smaakgroep (treffers en valse alarmen met de status uit `tasteProfile()`), herkende notities en woordenschat, waardering per groep/proces/branding (alleen betrouwbare groepen), met de zin dat het profiel het recept niet stuurt. Bij te weinig data staat er 'nog te weinig zakken om iets te zeggen', geen gok.
- **Meer → Molen:** effect per klik uit `fitGrind`/`perClickEffect`, of dat uit eigen metingen komt of de startwaarde is, en het aantal bruikbare metingen; met de aanwijzing hoe je meer metingen krijgt.
- **Regel:** geen getal op deze schermen wordt in de frontend berekend wat de engine ook geeft.
- **Nog niet:** verloopgrafieken en de pasvorm van een zak (`beanFit`) in het zakdetail; beide kunnen later zonder de engine aan te raken.

### Frontend · F6 klaar: Gegevens en synchronisatie (5 nov 2026)

- **Gegevens** (`core/backup.ts`, `Gegevens.tsx`): back-up als één bestand (`brewconsole-log`, deelblad op iPhone, anders download), terugzetten met voorbeeld (wat zit erin, hoeveel nieuw, hoeveel al aanwezig, waarschuwingen) voor zowel een eigen back-up als die van de oude app (`migrateBackupV3`, dezelfde tellingen als de migratietest), en alles wissen na het typen van WISSEN. Herinnering als de laatste back-up 14 dagen of ouder is, of ontbreekt.
- **Synchronisatie** (`core/sync.ts`, `Sync.tsx`): adres, token en wachtwoordzin → zout ophalen of maken → sleutel afleiden → eerste synchronisatie. Bewaard worden adres, token, voortgang en de **afgeleide, niet-uitleesbare sleutel** (IndexedDB); de wachtwoordzin niet. Foutmeldingen in gewone taal: geen verbinding (alles blijft bewaard), token geweigerd, verkeerde wachtwoordzin (blokken niet te openen). Het adres moet `https://` zijn (localhost mag voor ontwikkeling).
- **Poort F6:** import van de eigen back-up geeft de verwachte tellingen; twee toestellen komen via de echte servercode (in-process) op hetzelfde logboek uit, ook als elk de helft had; verkeerde wachtwoordzin en verkeerd token worden herkend en laten het logboek ongemoeid; offline laat het logboek ongemoeid.
- **Nog niet getest:** een echte rondgang naar de Cloudflare-Worker (dat is stap 0d van het bouwplan en ligt bij Jelle: token en `TOKEN_HASHES`); automatisch synchroniseren op de achtergrond (nu handmatig via de knop); rollende automatische back-up.

### Frontend · F7 grotendeels klaar: afwerking (5 nov 2026)

- **PWA:** eigen service worker voor `/app3/` (scope los van de oude app; de oude houdt zijn worker). Versie = hash van alle bestanden, vooraf in de cache, navigaties binnen de scope krijgen de app uit de cache, een nieuwe versie wacht op een tik op 'Vernieuwen' (niet tijdens een zetsel; alleen herladen bij vervanging van een bestaande worker, niet bij de eerste installatie). Manifest en iconen horen bij de app. Test: na de eerste keer start de app offline en de gegevens staan er nog.
- **Toegankelijkheid:** axe-core 4.10.3 (exact vastgezet, alleen tests) op alle hoofdschermen in licht en donker, WCAG 2 A/AA en 2.1 A/AA: geen overtredingen (inclusief kleurcontrast).
- **CI:** de `app3:check`-stap draait na de bestaande stappen; de tijdslimiet van de job is van 15 naar 25 minuten gegaan, omdat de installatie van Playwright eerder (PR #43) al bijna 14 minuten kostte.
- **Niet gedaan, bewust:** `/` naar de nieuwe app laten wijzen. Dat vraagt een besluit van Jelle (blijft de oude app bestaan?), zie 18. De nieuwe app is bereikbaar op `/app3/`.

### Publicatie via Netlify en GitHub (5 nov 2026)

- `netlify.toml` (repo-root): bouwcommando `npm run build`, publicatiemap `dist` (oude app op `/`, nieuwe app op `/app3/`), Node 22, geen Playwright-browser, en `no-cache` voor beide service workers en `app3/index.html` zodat een nieuwe versie niet blijft hangen.
- De koppeling Netlify ↔ GitHub zelf wordt in het Netlify-dashboard gelegd (Add new site → Import from Git); dat kan niet vanuit de repo.

### Frontend · instellingen voor water en molen (6 nov 2026)

- **Water** (`core/settings.ts`, `Instellingen.tsx`): hardheid (mg/L CaCO3), alkaliniteit (CaCO3 of HCO3, ×0,82 omgerekend), verdunning kraan:demi (1:0, 2:1, 1:1; demiwater telt als 0) en de snelkeuzes uit de oude app (R-12: Dunea, Waternet, PWN Andijk met hun bron, plus de SCA-richtwaarde 68/40). Het scherm toont wat er na verdunning in de kop zit en zet dat tegen de SCA-richtwaarden (hardheid 50–175, alkaliniteit 40–70 mg/L). Onmogelijke waarden (buiten 0–600) blokkeren het opslaan.
- **Water stuurt het recept niet** — zelfde besluit als in de oude app (er is geen gevalideerde omrekening naar temperatuur of maling). Een test eist hetzelfde `plan()`-advies met en zonder water-, molen- en voorkeursinstellingen.
- **Molen:** 'nulpunt zojuist gecontroleerd' (`zeroCheckedAt`), met uitleg en hoeveel dagen geleden. Het modelnummer staat vast (Timemore C3S Pro).
- **Voorkeuren:** `brightLighter` aan zet na een A-tegen-B-keuze de vraag 'welke was helderder?' erbij (`pair.trial.brighter`). Standaard uit. **Niet in een browser getest** (dat vraagt twee volledige proefkoppen); de aan/uit-schakelaar zelf wel.
- Alles zijn `setting`-gebeurtenissen: de laatste wint, en ze gaan mee met back-up en synchronisatie.

### Frontend · verloopgrafieken en pasvorm van een zak (6 nov 2026)

- **Pasvorm** (`core/trends.ts` → `fitView`, zakdetail): 'Past bij je smaak' uit `beanFit()`: verwacht verschil met je gemiddelde waardering, plus de kenmerken (smaakgroep, proces, branding) waarop dat rust, elk met aantal waarderingen en verschil. Onder de drempel (3 waarderingen per kenmerk) staat er 'nog te weinig om iets te zeggen', geen gok. De tekst zegt dat het alleen toont en het recept niet verandert.
- **Verloop** (`core/trends.ts` → `trendPoints`/`seriesOf`, `TrendChart.tsx`): vier kleine grafieken op één as per grafiek: koffie per kop, klaar na (min:sec), sterkte-oordeel (−2…+2, nullijn 'goed') en waardering (1–5). Alleen afgeronde koppen; afgebroken koppen en koppen zonder oordeel tellen in die reeks niet mee. In het zakdetail per zak, in het Logboek (ingeklapt) voor alle koppen. Geen getal wordt zelf gemodelleerd.
- **Opmaak** volgens de dataviz-regels: één reeks per grafiek, dus één kleur (het accent) en geen legenda; lijn 2 px, markeringen met 2 px ring in de vlakkleur, haarlijnen, alleen het laatste punt direct gelabeld; ronde ticks (stappen 1/2/5, bij seconden 10/15/30/60); tekst in tekstkleur, nooit in de datakleur. Hover én toetsenbordfocus geven dezelfde tooltip (kopnummer, datum, waarde, toelichting); elke grafiek heeft een tabelweergave. Met één kop staat er alleen een punt en de tekst 'Na twee koppen verschijnt hier een lijn'.
- **Bekeken in beeld** (licht en donker, 390 px): ticks, labels en tooltip botsen niet; het eindlabel van het sterkte-oordeel is een korte '0' (de woorden staan in tooltip en tabel).
- **Gevonden door de toegankelijkheidstest:** het 'door jou'-badge had te weinig kleurcontrast in het lichte thema (accent op accent-vlak); nu in gewone tekstkleur. Dit zat al in het zakformulier; de eerdere test kwam dat veld niet tegen.
- **Tests:** 2 kerntests (reeksen, pasvorm met drie hoge en drie lage waarderingen), 3 schermtests (met een via de kern gebouwd logboek dat via Meer → Gegevens wordt ingelezen) en axe op zakdetail en logboek in licht en donker. Totaal 65 app3-tests.

### Frontend · ronde 1 en 1b: Zetten en Timer (6 nov 2026)

- **Zetten:** op de telefoon klapt het formulier in tot één samenvattingsregel zodra het eerder gebruikt is (de eerste keer staat het open), met 'Wijzig'; de **startknop zit vast** boven de tabbalk. Op een laptop staan formulier en recept naast elkaar. Tests meten de plaats van de knop (binnen het scherm, niet onder de tabbalk) en de kolomindeling.
- **Timer:** één stap tegelijk met een ring (aftelling tot de volgende giet of het verwachte einde), de opdracht en een regel 'Hierna …'. Wachten op doorlopen toont 'wacht' zonder aftelling. `stepGuide()` in `core/timer.ts` is puur en getest. De ring is `aria-hidden`; alleen de tekst ernaast is een statusmelding.
- **Toegankelijkheid:** axe vond te weinig contrast voor `--text-3` in het lichte thema (nu `#665a4d`) en voor gedane stappen met doorzichtigheid (nu kleur). Axe draait nu ook op de timer in licht en donker.
- **Testaanpassing:** de oude timertests zochten `.now`; ze controleren nu `.stepcard`. Een timingprobleem in een van de nieuwe tests (te snel lezen na een invoer) is robuust gemaakt; twee volledige runs achter elkaar slagen (70 tests).
- Uitgebreid in `docs/engine3/18-frontend.md`.

### Frontend · ronde 3: ontwerpcombinatie (6 nov 2026)

- **Thema's:** licht = Organic Light (crème, rustig groen), donker = Quiet Luxury (warm bruin, goud); keuze licht / donker / volg toestel in Voorkeuren (`core/prefs.ts`, `data-theme` op `<html>`, vroeg script tegen flits). Koppen in Fraunces (eigen bestand, OFL, licentie meegeleverd) met een schakelaar naar alles-schreefloos; cijfers en lopende tekst altijd schreefloos.
- **Zetten en Timer** in Minimal Pro-stijl: vier grote getallen in twee kolommen, tweeregelige startknop ('klaar rond …'), ring-timer met stapkaart.
- **Foto per zak** (`core/photos.ts`, `ui/photo-encode.ts`): optioneel, lange zijde 1080 px, WebP (JPEG als terugval), kwaliteitstrap tot ≲150 kB; opgeslagen in een eigen IndexedDB-database (`brewconsole-app3-photos`), dus **niet** in het logboek, niet in synchronisatieblokken en (nog) niet in de back-up. Dat staat ook bij het veld. Zonder foto: een getekende zak in kleuren die bij de naam passen.
- **Zakken:** kaartstapel (nieuwste zak groot, met sterren/koppen) plus lijst met miniaturen. **Zakdetail** is redactioneel (foto, bovenregel proces · branding, naam, smaaktags, feitenraster, pasvorm, verloop, koppen) met een vaste knop 'Zet deze zak' die de zak op het zetscherm kiest. Het formulier staat nu op `#/zakken/:id/bewerken`.
- **Tests:** 82 app3-tests groen (nieuw: photos-kern, foto-UI in licht en donker met axe, thema, prefs). De zetten-layouttest had een race (herladen vóór het opslaan van de keuze) en wacht nu op de opslag.

### Frontend · ronde 2 (6 nov 2026)

- **Zoeken** (`core/ronde2.ts` → `matches`): alle woorden moeten voorkomen, zonder hoofdletters en accenten. Zoekveld in Zakken (vanaf 4 zakken) en Logboek (vanaf 6 koppen).
- **Maandweergave:** het logboek groepeert per kalendermaand met aantal koppen.
- **Favorieten:** ster in het zakdetail; favorieten staan bovenaan en de eerste is de grote kaart. Alleen op dit toestel (`brewconsole.favs`), niet in het logboek of de sync: het is een voorkeur, geen brouwfeit.
- **Rustdagen:** zakdetail toont 'Nog jong / Bijna op dreef / Op dreef / Nog goed / Oud' met een korte uitleg. Vuistregel voor filterkoffie, geen harde grens en geen invloed op het advies.
- **Twee koppen vergelijken:** in het kopdetail kies je een andere afgeronde kop van dezelfde zak; een tabel markeert wat anders is (techniek, dosis, water, klik, temperatuur, tijd, sterkte, waardering).
- **Synchronisatiestatus** zichtbaar in het Meer-menu (verbonden / laatst gesynchroniseerd).
- **Niet gedaan:** kwartsterren. De engine kent waarderingen als 1–5 (contract), dus dat vraagt een contractwijziging; eerst jouw beslissing. 'Opnieuw kopen' is niet gebouwd omdat er geen winkeladres per zak wordt bewaard.
- **Tests:** 89 app3-tests groen (nieuw: ronde2-kern en ronde2-UI met axe in licht en donker).

### Overstap `/` → app3 (6 nov 2026)

- **Besluit:** app3 staat op `/`, de oude app op `/oud/`. `npm run build`: `build.mjs dist/oud` + `build-app3.mjs dist --root`; `qa:dist` wijst naar `dist/oud/index.html`. Netlify: `/app3/*` → `/` (301), no-cache voor beide workers en index-pagina's.
- **Service worker:** app3-worker laat `/oud/` met rust en geeft de app-schil alleen aan `/` en `/index.html`, zodat `tokengenerator.html` en `toestelcheck.html` (nu ook op `/`) hun eigen pagina tonen. De voorgecachete lijst bevat `oud/` en die hulppagina's niet.
- **Controle:** upgradepad nagespeeld in Chromium (oude site met actieve worker → nieuwe site): na één herlaadbeurt app3, geen foutmelding, `/oud/` en `/tokengenerator.html` werken. app3: 89 tests; volledige QA-suite: 1120 tests groen.
- **Let op voor de gebruiker:** gegevens uit de oude app moeten via back-up en inlezen mee (Meer → Over wijst ernaar).

### Kwartsterren (6 nov 2026) · contract e3-contract-1.1

- **Besluit:** waardering is 1–5 sterren in stappen van een kwart (17 waarden). Uitbreiding, geen breuk: hele sterren uit oudere logboeken en back-ups blijven geldig, en een toestel met de nieuwe app kan nog steeds met oude blokken samenvoegen.
- **Engine:** `Liking` is nu `number`; `engine3/src/liking.ts` (`isLiking`, `normaliseLiking`, `nudgeLiking`, `LIKING_*`), `validateEvent` weigert alles buiten 1–5 in kwarten (0, 0,75, 5,25, 3,3, tekst). Het profiel rekent al met gemiddelden en verschillen, dus geen verandering in rekenregels. Rooktest en versiecheck op 1.1.
- **App:** snel blijft snel: eerst één tik op een hele ster, daarna verschijnen −¼ en +¼ met de waarde ('4,25 van 5') als statusmelding. In lijsten en detail staat een rij sterren met een gedeeltelijk gevulde laatste ster (`Stars.tsx`, voor schermlezers 'x van 5'); verloopgrafiek, vergelijken en koppenlijst gebruiken dezelfde opmaak (`formatLiking`, Nederlandse komma).
- **Tests:** engine 171 (nieuw: validatie van kwarten, afronden/begrenzen/bijstellen), app3 91 (nieuw: kwartsterren-flow in licht en donker met axe).

### Opnieuw kopen (6 nov 2026) · contract e3-contract-1.2

- **Besluit:** het winkeladres hoort bij de zak en reist dus mee in logboek, back-up en synchronisatie. `BeanFields.shopUrl` is een optioneel veld (geen breuk: bestaande zakken en code blijven werken). `engine3/src/shopurl.ts`: alleen `http(s)`, hoogstens 500 tekens; `normaliseShopUrl('brander.nl/zak')` → `https://brander.nl/zak`; `javascript:`, `data:` en `ftp:` worden geweigerd, ook in `validateEvent` (bij binnenkomst via sync of import).
- **Formulier:** veld 'Waar koop je hem'; een QR-code met een webadres vult het veld (bron 'QR'). Leeg laten wist een eerder adres.
- **Voorraad:** `stockView()`: zakgrootte min de dosis van alle afgeronde koppen; 'ongeveer N koppen' met de laatste dosis; minder dan twee koppen = 'Bijna op'. Een schatting, geen weegschaal.
- **Zakdetail:** 'Voorraad nog ± x g'; knop 'Opnieuw kopen' opent het adres in een nieuw tabblad (`noopener noreferrer`), opvallend (primair) bij 'Bijna op'; bijna op zonder adres geeft een hint naar Bewerken.
- **Tests:** engine 172 (winkeladres), app3 94 (formulier, voorraad, scherm met formulierfout en wissen).

### Velden leegmaken (6 nov 2026)

- **Probleem:** een zak bewerken en een veld leegmaken liet de oude waarde staan, omdat opslaan nieuwe velden over de oude heen legt en een leeg veld niet werd meegestuurd.
- **Herstel:** `validateForm` stuurt nu voor elk veld van het formulier een expliciete leegwaarde mee (tekstvelden, branding, datum, zakgrootte en winkeladres `null`; proces 'onbekend'; notities leeg), met bron 'jij'. Alleen de velden in het formulier; wat de formulier niet toont (producent, hoogte, oogstjaar …) blijft zoals het was. De naam blijft verplicht.
- **Test:** zak met alle velden → leegmaken → opnieuw lezen: alles leeg, land en naam blijven. app3: 95 tests groen.

### Foto's in de back-up (6 nov 2026)

- **Besluit:** de back-up wordt versie 2 met een extra lijst `photos` (`{ beanId, type, data }`, base64). Oudere back-ups (versie 1, zonder het veld) lezen gewoon in; een versie-1-lezer negeert het extra veld. Foto's blijven **buiten** het logboek en **buiten** de synchronisatie (grootte; blokken blijven onder ±900 kB).
- **Maken:** per zak met een foto wordt de foto (al ≲150 kB) meegenomen; de melding noemt het aantal. **Terugzetten:** alleen foto's van bekende zakken (uit de back-up of al aanwezig), type webp/jpeg/png, geldige base64, hoogstens 400 kB per foto en 300 foto's; wat niet past wordt overgeslagen met een melding. Een foto die al op dit toestel staat blijft staan.
- **Alles wissen** wist nu ook de foto's (voorheen bleven ze achter).
- **Teksten:** bij het fotoveld staat nu 'staat in je back-up; niet in de synchronisatie' (dit vervangt de eerdere vermelding 'niet in de back-up').
- **Tests:** app3 97 (kern: base64 heen en terug, filter op onbekende zak/type/kapotte data/te groot/dubbel, versie 1; scherm: maken → wissen → terugzetten).

### Herstel na de schermencontrole (6 nov 2026)

Uit de screenshots van alle schermen (licht en donker, telefoon en laptop):
1. **Voorkeuren:** de keuzerondjes erfden de regel voor invoervelden (volle breedte) en stonden blauw met woorden die midden in het woord braken. Nu 22 px, accentkleur, tekst vult de rest, geen afbreken; geen rand om de groep.
2. **Smaakprofiel:** de tabel met vier kolommen is een lijst geworden (naam, beeld, treffers en valse alarmen in gewone zinnen). Groepen waar nog te weinig voor is staan als één regel onderaan.
3. **Kopdetail:** 'Advies van engine3 e3-2026.1' staat nu als kleine regel onderaan ('Advies gemaakt door …', versie blijft op één regel).
4. **Vaste knop** ('Start zetsel', 'Zet deze zak'): effen achtergrond in plaats van een doorzichtige laag met blur. Dat was ook in strijd met de eigen eis 'geen glas over tekst'.
Tests: `herstel.ui.test.mjs` (rondjes en regels, lijst en notitie, effen achtergrond), samen 101 app3-tests.

### Ontwerpronde 5–8 (7 nov 2026)

5. **Waardering:** één rij met vijf sterren (elk ≥ 56 px hoog, één tik; nogmaals tikken wist), met −¼/+¼ en de waarde eronder zodra er een ster gekozen is (`.starpick`).
6. **Gegevens:** de regel bovenaan zegt 'Op dit toestel: 1 zak en 8 koppen' in plaats van een aantal gebeurtenissen.
7. **Laptop (≥ 1100 px):** Zakken en Logboek tonen de lijst links (vast, scrolt zelf) en het gekozen detail rechts, de gekozen rij is gemarkeerd (`aria-current`); 'Terug' verdwijnt. Op een telefoon of smal venster blijft het één scherm per keer. Boven het detail staat de lijstkop als `h2`, zodat er één `h1` per pagina is.
8. **Lege schermen:** één onderdeel (`EmptyState`): pictogram, korte kop, uitleg en één actie; zoeken zonder resultaat is dezelfde vorm in compacte versie.
Tests: `ronde4.ui.test.mjs` (naast elkaar op laptop, één per keer op telefoon, lege schermen met axe, gegevenstekst, sterrenrij); tests voor het proeven gebruiken nu de sterknoppen. 106 app3-tests.

### Eerste start (7 nov 2026)

- **Welkomstkaart** op Zetten zolang er nog niets is vastgelegd (geen gebeurtenissen) en je hem niet hebt weggeklikt: korte uitleg in drie stappen (zak toevoegen, kop zetten, proeven en waarderen), de grote knop 'Voeg je eerste zak toe', 'Zonder zak beginnen' (onthoudt dat in `brewconsole.welkom`) en een kaart 'Kom je van de vorige versie?' met de knop naar `/oud/` en de uitleg over back-up en inlezen. Eronder: alles blijft op je toestel.
- **Gedrag:** zodra er één gebeurtenis is (een zak of een inlezing) verdwijnt de kaart voorgoed; wegklikken werkt ook zonder gegevens en komt niet terug. Zonder werkende opslag komt de kaart bij elke start terug, maar blokkeert niets.
- **Niet gedaan:** de oude app wordt niet automatisch herkend. Oude en nieuwe app delen een herkomst maar bewaren hun gegevens op een eigen plek, en een betrouwbare controle daarop is er niet; daarom staat de kaart altijd klaar met uitleg.
- **Tests:** kern (`welkom.test.ts`), scherm (`welkom.ui.test.mjs`, licht en donker met axe) en één bestaande test die nu eerst doorklikt. 111 app3-tests.

### Geluid en trillen in de timer (7 nov 2026)

- **Signalen** (`core/cues.ts`, puur): `tick` in de laatste drie seconden voor een volgende giet (één per seconde), `pour` als een giet begint, `hold` als je 'Erdoor' moet tikken (Kasuya), `done` als het zetsel klaar is. Starten en hervatten geven zelf geen signaal (dat is jouw tik), en na pauze volgt er niets tot de klok loopt. Onderscheid tussen de signalen zit in het patroon (aantal tonen), niet alleen in toonhoogte.
- **Geluid** (`ui/cues.ts`): korte sinustonen via Web Audio, zacht voor een tik. De AudioContext start na een tik op Start, Verder of het eerste tik op het scherm (nodig na herladen midden in een zetsel). **Trillen**: pour 200 ms, hold 120-80-120, done 300-100-300; tikken trillen niet. Trillen bestaat niet op een iPhone (Safari); dat staat bij de instelling.
- **Voorkeuren** (Meer → Voorkeuren → Timer): geluid en trillen apart, standaard allebei **aan** (een timer die zwijgt is zelden de verwachting; uitzetten is één tik), opgeslagen per toestel (`brewconsole.cueSound`, `brewconsole.cueVibrate`), met een testknop. Het scherm bleef al aan tijdens een zetsel (wake lock).
- **Vervangen:** de oude vaste trilling bij elke faseverandering is nu dit signaalsysteem en volgt de voorkeur.
- **Tests:** kern (overgangen, tikken niet te vroeg/vaak, voorkeuren), scherm met een nagebootste AudioContext en `navigator.vibrate` (tikken, giet-signaal, trillen alleen bij de giet, alles uit = stil) en de instellingen met axe in licht en donker. `window.__cueLog` is een testhaak die alleen vult als een test hem aanmaakt. 118 app3-tests.

### Uitleg boven de grafieken (7 nov 2026)

- **Eén zin onder elke grafiektitel** (`explainSeries()` in `core/trends.ts`, puur): koffie per kop ('Steeds ongeveer 22 g' of 'Van 19,1 g naar 22 g'), klaar na (laatste kop, gemiddelde, en of de laatste drie koppen sneller of langzamer waren dan de eerdere), sterkte-oordeel (de laatste drie koppen: ongeveer goed, te slap of te sterk, met het gemiddelde) en waardering (gemiddelde, en of de laatste drie koppen lekkerder of minder lekker waren).
- **Voorzichtig:** alleen wat uit de punten zelf volgt; met één kop geen zin; een vergelijking pas als er minstens twee koppen vóór de laatste drie zijn; verschillen kleiner dan 10 seconden (tijd) of 0,5 punt (waardering) heten 'ongeveer gelijk'. Er wordt niets verklaard of voorspeld.
- **Tests:** zinnen met grensgevallen (kern), vier zinnen op het zakdetail en geen zinnen bij één kop (scherm, axe in licht en donker). 119 app3-tests.

### Zakken sorteren en filteren (7 nov 2026)

- **Sorteren** (`core/zakkenlijst.ts`, puur): favorieten eerst en dan nieuwste (standaard), naam A–Z, vers gebrand eerst, hoogst gewaardeerd, meest gezet. Altijd volledig bepaald: bij gelijke waarde beslist de naam; een zak zonder brandingsdatum of waardering komt achteraan.
- **Filteren:** Favorieten, Bijna op (minder dan twee koppen over volgens `stockView`) en Vers (hoogstens 21 dagen na branding). Meerdere filters tegelijk betekent: ze moeten allemaal kloppen. Zoeken werkt eroverheen.
- **Scherm:** de bediening verschijnt vanaf 4 zakken (zoals het zoekveld), de keuze wordt per toestel onthouden (`brewconsole.zakkenlijst`), een regel 'N van M zakken' met 'Wis sorteren en filters' laat zien dat de lijst beperkt is, en zonder uitkomst staat er een lege toestand met dezelfde wisknop. De grote kaart bovenaan hoort bij de standaardvolgorde zonder filters en zonder zoekopdracht.
- **Tests:** kern (alle sorteringen, grenzen van 'vers', onthouden met rommel in de opslag) en scherm (sorteren, filteren, herladen, wissen, favorieten, axe in licht en donker). 129 app3-tests.

### Overige lege toestanden (7 nov 2026)

- Alle plekken waar nu 'nog niets' staat gebruiken `EmptyState`: het **smaakprofiel** zonder een geproefde kop is één volledige lege toestand (pictogram, uitleg, knop 'Zet een kop'); 'Nog geen herkende notities' en 'Nog geen waarderingen' in het profiel, 'Nog geen afgeronde koppen' en 'Nog geen koppen met deze zak' in het zakdetail en 'Nog niet geproefd' in het kopdetail zijn de compacte vorm met een zin die zegt wat ervoor nodig is.
- Hulptekst onder koppen (uitleg van een scherm) en statusmeldingen ('Geen verschillen in wat hier staat') blijven gewone tekst; alleen echte lege toestanden zijn omgezet.
- Tests: `leeg.ui.test.mjs` (profiel leeg, compacte toestanden met koppen, zak zonder koppen; axe in licht en donker). 131 app3-tests.

### Oude app opgeruimd (7 nov 2026)

- **Besluit (Jelle):** alleen van de site halen; broncode en oude tests blijven als archief omdat Engine 3 er twee vergelijkingstests en generatiescripts aan heeft. Jelle bevestigde dat zijn gegevens al zijn overgezet.
- **Gedaan:** `npm run build` bouwt alleen app3; `/oud/` is een melding met een opruim-worker (nagespeeld in een echte browser); links naar `/oud/` uit de app weg; `qa:dist` bouwt naar `dist-oud/` (genegeerd door git); Netlify-headers en comment bijgewerkt. Test: `app3/test/oud.test.mjs` (melding, geen oude bestanden, opruim-worker wist caches en haalt zichzelf weg).
- **Terugdraaien:** de laatste gepubliceerde versie met de oude app op `/oud/` is `6e916d1`. Een tag kon vanuit deze omgeving niet worden gepusht.

### Panelronde 1: punt 1–3 (8 nov 2026)

Uit een beoordeling van de schermen door vier rollen (interactie, visueel, toegankelijkheid, koffie):

- **Zetten:** zolang je niet bewust 'Geen zak' koos (`noBean` in `brewconsole.zetten`), staat de nieuwste zak vooraf gekozen.
- **Zakdetail:** bij een neutrale pasvorm (geen uitkomst of < 0,15 punt) geen grote kop, één zin en de tabel ingeklapt onder 'Waarop dit is gebaseerd'. 'Terug' staat op de foto in plaats van tussen de inhoud.
- **Timer voor de start:** geen ring met 'start' meer (die deed hetzelfde als de knop); de startknop zit onderaan het scherm.
- Test: `panel1.ui.test.mjs`. 135 app3-tests.

### Panelronde 2: punt 4 en 5 (8 nov 2026)

- **Logboek:** met één zak kopt de datum de rij (zaknaam is dan ruis) en staat de rest eronder; met meerdere zakken blijft de zaknaam vooraan. Elke rij heeft een pijltje (`.item.go`) als tikaanwijzing.
- **Zakken:** de grote kaart verschijnt pas bij drie of meer zakken (en niet bij zoeken, sorteren of filteren); met één of twee zakken zou hij dezelfde zak als de lijst tonen.
- Tests aangepast (`foto`, `logboek`, `ronde2`) en uitgebreid (`panel1`). 136 app3-tests.

### Panelronde 3: punt 6 en 7 (8 nov 2026)

- **Meer** staat in drie groepen met een kopje: Jouw koffie (smaakprofiel, molen, water), Gedrag (voorkeuren) en Gegevens en app (gegevens, synchronisatie, over); elke rij heeft het pijltje. De naam 'Voorkeuren' bleek niet te botsen met een 'Instellingen'-titel (alleen de bestandsnaam heet zo); wel beschrijft de ondertitel nu ook de timer.
- **Laptop:** de tekening van een zak vult het hele fotovlak (de rand naast de tekening heeft de achtergrondkleur van de zak). De waarschuwing 'dosis buiten het bereik van de brewer' verschijnt niet meer als de afwijking kleiner is dan 1 g (`visibleWarnings` in `core/brew.ts`; de engine blijft ongemoeid).
- **Bewust niet aangepast:** de vaste startbalk op de laptop. Hij dekt alleen inhoud af tijdens het scrollen en staat aan het eind van de pagina vrij.
- **Kasuya-meldingen (daarna opgelost):** uitleg bij een recept (zoals 'giet pas als het bed bijna droog is' en 'einde nog niet uit eigen zetsels geleerd') staat nu als rustige lijst onder het schema (`splitWarnings` in `core/brew.ts`, `ul.notes`); alleen echte aandachtspunten (zoals een giet zonder water, of een dosis ruim buiten het bereik) blijven een amberkleurige waarschuwing.
- Tests: `warnings.test.ts`, `panel1.ui.test.mjs`. 141 app3-tests.

### Foto's synchroniseren (9 nov 2026)

- **Besluit (Jelle):** foto's gaan mee met de synchronisatie, en verwijderen ook.
- **Gebouwd:** eigen versleutelde foto-blokken op eigen routes (`/photos`, KV-voorvoegsel `p:`), zodat de logboekblokken en oudere apps niets merken. Nieuwste wijziging wint; verwijderen is een grafsteen. Ontwerp in `docs/engine3/08-synchronisatie.md` ('Foto's').
- **App:** `core/photosync.ts` (markeringen per zak, omhulsel om de fotoruimte, synchronisatie), `Sync.tsx` toont een regel 'Foto's: x verstuurd, y opgehaald, z verwijderd'.
- **Uitrol:** de Worker moet eerst de nieuwe versie draaien (automatisch na de merge via Cloudflare), daarna de app op beide toestellen bijwerken.
- Tests: 5 nieuwe servertests, 10 kerntests, 1 browsertest met twee toestellen. 151 app3-tests.

### Ronde 5: uit het verbeterplan 2.1 (9 nov 2026)

Jelle liet een extern UX/UI-verbeterplan ('Brew Console 2.1') beoordelen; wat al gebouwd was, bleef; het volgende is gebouwd (punt 1 t/m 6 van de beoordeling). Niet overgenomen: water als vijfde tab, 'Zakken' hernoemen naar 'Bonen', een wizard met vier stappen en concept opslaan, timerknoppen met alleen een pictogram (en 'Erdoor' weglaten), de groene startknop en de beeldtaal uit de gegenereerde mockups.

- **Receptscherm:** 'Waarom dit recept?' is een inklapbaar blok; de onzekerheid staat in gewone taal ('Verwacht klaar tussen 3:15 en 3:41.') met de marges van dosis en sterkte onder 'Hoe zeker is dit recept?'. Waarschuwingen en de rustige uitleg uit ronde 3 blijven zoals ze waren.
- **Zak bij het recept:** de foto van de gekozen zak (of de getekende zak) staat klein naast de zaknaam boven het recept.
- **Timer:** 'Giet 2 van 5' met een rij stippen (klaar, nu, nog te doen) en het doelgewicht als grote regel ('tot 117 g', '+68 g · in spiraal'). `stepGuide` levert daarvoor `progress` en `target`; de bestaande teksten en 'Erdoor' blijven.
- **Zakkenlijst:** elke rij heeft dezelfde twee regels: herkomst (brander · land, of 'Herkomst onbekend') en branding · dagen na branding · voorraad · koppen ('Branddatum onbekend' en 'Nog niet gezet' waar iets ontbreekt); 'Bijna op' als tekstlabel. `rowLines` in `core/beans.ts`.
- **Zakformulier:** naam, brander, land, branddatum en zakgrootte staan altijd open; 'Meer over de herkomst en het proces' en 'Smaaknotities en winkel' zijn dicht zolang ze leeg zijn, gaan open zodra een herkenning ze vult (of er een fout is) en gaan daarna nooit onder je vingers dicht. Het hulptekstje bij de foto zegt nu dat ze meegaat met de synchronisatie.
- **Logboek:** onder elke geproefde kop een korte regel: je eigen notitie (afgekapt op 60 tekens), anders de herkende notities met sterkte, zuur en afdronk (`tasteLine` in `core/insights.ts`).
- Tests: `ronde5.test.ts`, `ronde5.ui.test.mjs` (licht en donker, axe), uitbreiding van `timer.test.ts`; `proeven.ui.test.mjs` opent het uitleg-blok eerst. 158 app3-tests.

### Gietaanwijzingen op de timer (9 nov 2026)

- **Aanleiding (Jelle):** bij Hoffmann Ultimate stonden 'swirl' en 'roeren' in het recept, maar tijdens het zetten kwamen ze niet terug. Gevraagd: controleren of dat bij andere recepten ook zo is, en ook of rustig of krachtig en wel of niet in een spiraal gegoten moet worden.
- **Gecontroleerd:** alle bronnen met een webadres opnieuw gelezen (zie `docs/engine3/05-technieken.md`, 'Gietaanwijzingen'). Belangrijkste bevindingen: Kasuya en Hoffmann noemen **geen** gietpatroon (de app toonde 'in spiraal' als feit); Hedrick's hoofdgiet is een spiraal met energie dicht bij het midden (niet 'in het midden'); Wendelboe's cirkelbeweging staat alleen bij de hoofdgiet; veel aanwijzingen (kuiltje, tempo, hoe lang roeren, uitlopen) stonden alleen in notities.
- **Data:** `ReferencePour` kreeg optioneel `styleGiven: false`, `tip` en `after`; de referentie kreeg `prep` en `finish`. Het recept en het contract van de engine zijn niet veranderd (de app zoekt de aanwijzingen op bij techniek en giet; een eigen of oud recept valt terug op wat het zelf zegt).
- **Timer:** per giet het doelgewicht, het patroon (alleen als de bron er een noemt) en de tip; een blok 'Daarna: swirl de V60 / roer / Rao-spin' met de uitleg zolang die giet loopt; voor de start 'Voor je begint'; bij de laatste giet 'Na de laatste giet'. In het schema staat per giet kort wat er daarna gebeurt.
- **Receptscherm:** 'Voor je begint' en 'Na de laatste giet' onder het schema, en een inklapbaar blok 'Aanwijzingen per giet'.
- Tests: engine3 `data.test.ts` (+1), `gieten.test.ts` (kern, 8), `gieten.ui.test.mjs` (Hoffmann van recept tot laatste giet, licht en donker, axe). 168 app3-tests, 176 engine3-tests.

### Chemex-ondersteuning (9 nov 2026) · contract e3-contract-1.3

- **Besluit (Jelle):** een 6-kops Chemex; keuze tussen één kop en meerdere mensen; eerst de recepten uit `onderzoek_chemex.md`, leren van eigen koppen volgt later.
- **Engine:** zes Chemex-recepten als data met bron (`chemex-techniques.ts`), `methods` op de techniekdefinitie, `fitsMethod`; portieregels (`minCupG`) vervangen `chemex.base` (Hoffmann); techniekkeuze houdt de brewer in de gaten; dosisgrens 15–57 g; waarschuwing boven 800 g water; geen V60-melding bij een Chemex-recept; beginklik (aanvankelijk 24, op 9 nov 2026 gecorrigeerd naar 15, zie hieronder) en een eigen doorloopbeginpunt voor de Chemex.
- **App:** 'Brewer' als keuzeknoppen bovenaan het zetscherm (de Methode-keuze onder 'Meer opties' is vervallen), 'Portie' (1 kop / 2 koppen / Hele kan) bij de Chemex, techniekenlijst per brewer (V60-technieken op de Chemex in een eigen groep), plaatshouders als rustige uitleg.
- **Niet gedaan:** bonen-specifieke Chemex-keuze en proeven tussen Chemex-recepten (te weinig eigen koppen); Blue Bottle/Onyx/Barefoot zijn via Prima Coffee, niet via de eigen pagina's van de roasters.
- Tests: engine3 `data.test.ts` (+2), `engine.test.ts`, `technique.test.ts`, `recipe.test.ts`; app3 `chemex.ui.test.mjs` (licht en donker, axe). 179 engine3-tests, 170 app3-tests.

- **Sterktevoorkeur per brewer (9 nov 2026, keuze Jelle):** `strengthPlan` filtert de waarnemingen op de gevraagde brewer; V60- en Chemex-koppen beïnvloeden elkaars dosisadvies niet. Test in `strength.test.ts`; 180 engine3-tests.

- **Chemex-proeven (9 nov 2026):** op de Chemex is het recept van de portieregel de controle van een proef (twee geproefde koppen eerst), de tweede keuze uit de regel de variant; de winnaar geldt voor die zak op de Chemex. `chooseTechnique` neemt voor een gewonnen proef alleen winnaars die bij de brewer passen. Test in `technique.test.ts`; 181 engine3-tests.

- **Chemex Howell, één kop (9 nov 2026, keuze Jelle):** recept van George Howell voor één kop in een 6-kops (25–28 g op 390 g, 3 gietbeurten) is het voorstel voor '1 kop' (340 g); portieknoppen '1 kop' (340 g) en '2 koppen' (680 g); regels ≤ 400 / 401–550 / ≥ 551 g. Geen maalbijsturing op de Chemex zonder eigen doorlooptijden. 181 engine3-tests, 170 app3-tests.

- **Chemex-beginklik 15 in plaats van 24 (9 nov 2026, keuze Jelle, op grond van zijn logboek):** de 24 kwam ongecorrigeerd uit BrewTuner (relatief aan hun V60 van 18; Jelle zet de V60 op 15 tot 17). Jelles eerste Chemex-zetsels (Hoffmann-V60-recept, 21–23 g op 400 g, klik 14) liepen door in 3:24 en 3:41 (staart 129 en 147 s, tegen 46 tot 69 s bij zijn V60 op klik 15) en smaakten vlak/hol, dus niet te grof. Beginpunt 15, venster 11–22, het doorloopmodel verwijst naar 15. Zodra er een Chemex-kop is, geldt de klik van de laatste Chemex-kop. 181 engine3-tests.

- **Aangeleverde Chemex-transcripten verwerkt (9 nov 2026, keuze Jelle) · contract e3-contract-1.4:** Blue Bottle op de echte momenten en klasse A, Onyx op de bron-totalen, Stumptown-tips, nieuwe recepten Hedrick (40/650) en Ox Coffee (22/360), luchtopening-tip bij elk Chemex-recept, meldingen voor een dunne (< 22 g) of diepe (> 50 g) laag, alkaliniteit-uitleg op de waterpagina. Regels: ≤ 400 g Howell → Ox → Pull & Pour; ≥ 551 g Barefoot → Stumptown → Hedrick → Blue Bottle → Onyx. 181 engine3-tests, 170 app3-tests.

- **Chemex-maling per dosis (9 nov 2026, keuze Jelle):** (1) Hedrick krijgt een eigen beginklik 22 (converters: 21 en 23 klikken voor 900 µm), (2) de beginklik voor andere Chemex-recepten schaalt met de dosis: 15 bij 22 g, 9 klikken grover per verdubbeling, venster 11–30, en een eerder Chemex-zetsel wordt met de dosisverhouding meegeschaald, (3) converterwaarden en de 83-tegen-20-µm-redenering staan in `grinder.ts` en `docs/engine3/05-technieken.md`. Het doorloopmodel gebruikt de klik per recept als referentie. 183 engine3-tests, 170 app3-tests.

### Responsive getest op Jelles toestellen (9 nov 2026)

- **Getest** (Chromium-emulatie van schermgrootte, pixeldichtheid en aanraking; geen WebKit/Safari beschikbaar in de testomgeving): iPhone 11 Pro Max (staand 414 × 896, Safari-venster 414 × 715, liggend 896 × 414), iPad Pro 12,9 inch 2e generatie (staand 1024 × 1366, liggend 1366 × 1024, split view 678 × 1024), MacBook Air M2 (1470 × 956, 1470 × 800, smal venster 900 × 700) en extra: iPhone SE, 320 breed, Pixel 7, iPad mini, 1920 en 2560. Per formaat 17 schermen (zetten V60 en Chemex, zakken, zakformulier, zakdetail, logboek, meer en subpagina's, timer klaar en lopend).
- **Uitkomst:** nergens horizontaal scrollen of inhoud buiten beeld; tabbalk onderaan (< 900 px) of links (≥ 900 px); twee kolommen op iPad en MacBook. Gevonden en opgelost: (1) uitklappers zonder kaart ('Meer opties', 'Verloop van alle koppen', 'Tabel') waren 23 tot 32 px hoog, nu minstens 48 px; (2) assen-labels in de grafieken waren 10 px, nu 12 px; (3) de timer en het proevenscherm stonden op iPad en MacBook links met een lege rechterkant, nu in het midden; (4) wisselen naar de Chemex liet de kop op 250 g staan en gaf direct een melding 'dunne laag', nu begint het bij 1 kop (340 g).
- **Test:** `app3/test/responsive.ui.test.mjs` (10 formaten): geen overloop, tikdoelen minstens 44 × 44, timer gecentreerd vanaf 900 px.
- **Niet getest:** echte Safari (safe-area-inzetstukken van de notch en de homebalk, dynamische adresbalk), donkere modus op elk formaat (axe-tests dekken licht en donker op één formaat).

- **Timer in twee kolommen (9 nov 2026, keuze Jelle):** (1) op brede schermen (≥ 900 × 600: iPad Pro, MacBook) links een grote klok (tot 8 rem), de huidige giet met een ring van 200 px, doelgewicht in 3,4 rem en de knoppen eronder; rechts de voorbereiding en het hele schema; (2) liggend op een telefoon (hoogte ≤ 560 px) ook twee kolommen: links klok en huidige giet met de **tip** (die was in liggend verborgen), rechts de voorbereiding en de knoppen; (3) staand en smal blijft zoals het was (de blokken `tnow`, `tplan` en `tctl` staan met `display: contents` in de oude volgorde). De timer heeft daarvoor drie blokken in `Timer.tsx`. Verder: de zij-inzetstukken van de notch (`env(safe-area-inset-left/right)`) in de hoofdkolom en de tabbalk. De responsive-test controleert nu ook de kolommen, dat de hoofdknop in beeld blijft en dat de tip zichtbaar is. 180 app3-tests.

## Ronde 6 · fase A: ontwerp (keuze Jelle, nov 2026)

- **Palet**: licht thema is nu ivoor, espresso en messing (primaire knop espresso, accent messing `#80540e`, ster `#a9741a`); donker blijft "Quiet Luxury" met goud. Reden: het donkere thema en het app-icoon waren al bruin en goud, groen was de uitzondering. Contrast gemeten; axe (WCAG A/AA) slaagt licht en donker.
- **Zonder foto**: een typografisch etiket (tint per zaknaam uit zes donkere aardetinten, ivoren tekst, messing lijn, monogram in lijsten, groot etiket met brander, naam en meta in het detail).
- **Zakken**: geen paarse kop meer; zoekveld en één Filter-knop op één rij; kaartenraster op brede schermen.
- **Logboek**: rijen met datumblok, titel, brewer-badge (CHEMEX/V60), cijfers in één regel; "Over dit advies" staat ingeklapt.
- **Timer**: gedane stappen krijgen een vinkje in plaats van doorhalen, stappen op één regel, genummerde voorbereiding.
- **Desktop**: gecentreerde inhoud, compacte zijbalk met woordmerk.
- **Regel: afgebroken zetsels tellen niet mee.** `FactState.abandoned` bewaart ze apart; ze komen niet in `cups`, `cupOrder` of de zak, en beïnvloeden dus geen klik, proef, laatste kop of voorraad. Ze verschijnen niet in het logboek.

## Ronde 6 · fase B: typografie en schermen (keuze Jelle, nov 2026)

- **Typeschaal**: vijf maten (`--fs-xs/s/m/l/xl` = 12, 14, 16, 20, 28 px) en een ruimteschaal (`--sp-1…6`). Alle lettergroottes in `base.css` zijn naar de schaal gebracht (alleen de grote timercijfers blijven eigen waarden).
- **Cijfers in de serif** (recept, timerdoel, datum); labels onder de cijfers in kapitalen met letterruimte.
- **Zetten**: één receptkaart met kop, getallen, giettabel, voorbereiding en Start-knop; de knop is lager en blijft plakken op de telefoon.
- **Proeven**: sterkte als schaal van vijf in één rij, smaakgroepen in twee kolommen, op de laatste stap een samenvatting.
- **Welkom**: lijnillustratie (kop met stoom, rustige beweging, uit bij "verminder beweging") en woordmerk.
- **Smaakprofiel**: balkje per smaakgroep (herkend) en gestapeld balkje per notitie (ja, een beetje, nee); de tekst blijft erbij.
- **Molen** krijgt geen balkje: er is geen vaste schaal voor "genoeg metingen", en die verzin ik niet.

## Ronde 6 · fase C: afwerking (keuze Jelle, nov 2026)

- **Foto eerst**: heeft een zak een foto, dan wordt hij op brede schermen (vanaf 900 px) een kaart met de foto bovenaan. Op de telefoon blijft het een compacte rij met een miniatuur, zodat de lijst kort blijft. Het zakdetail had al een grote foto of etiket.
- **Iconen**: filter-icoon in de Filter-knop, naast de bestaande tabiconen en de kop met stoom.
- **Beweging**: alleen zachte overgangen op schaduw, indrukken (schaal .98) en balkjes (breedte). Bewust geen fade van pagina's en geen kleurovergangen: axe mat contrast midden in zo'n overgang en keurde het af. "Verminder beweging" zet alles uit.
- **Tweede lichte variant (punt 12)** is vervallen: het lichte thema is in fase A al ivoor, espresso en messing geworden in plaats van groen.

## Ronde 7: opmerkingen na gebruik op de iPad (keuze Jelle, nov 2026)

- **Vinkjes onder Meer opties**: in Safari kregen de keuzevakjes de volle breedte van het veld (`.field input { width: 100% }`), waardoor de tekst als een smalle kolom letters ernaast stond. Vinkjes en keuzerondjes hebben nu een vaste maat; er is een test op de breedte.
- **Timer zonder uitgang**: vóór de start staat bovenaan "Annuleren, terug naar Zetten" (het geplande zetsel telt als afgebroken en doet niet mee); na afloop staat naast Proeven ook "Later proeven, naar Zetten".
- **Doel bij Chemex**: het doel stuurt in de engine alleen de eerste giet van Kasuya 4:6 (V60); voor de Chemex-technieken bestaat in de bronnen geen regel die het doel vertaalt, en die verzin ik niet. Het scherm zegt dat nu onder Doel, in plaats van stil niets te doen. Wil Jelle toch een doel voor Chemex, dan kiest het doel mogelijk een techniek (bron nodig).
- **Zakkenlijst op brede schermen**: elke zak is een kaart met een grote etikettegel (of foto) bovenaan, de tekst eronder.

## Ronde 7b: opruimklussen (keuze Jelle, nov 2026)

- **Logboekdetail**: dezelfde taal als de rest: de vier hoofdgetallen (koffie, water, klik, klaar na) in de serif, de brewer-badge met techniek eronder, de overige gegevens klein. Schema en proefkaart ongewijzigd.
- **Waterpagina**: één korte zin bovenaan; de uitleg (geen gevalideerde omrekening, wat Gagné zegt) staat ingeklapt onder "Waarom verandert dit niets?".
- Het doel bij Chemex blijft zonder effect tot er een bron is die een doel aan een Chemex-techniek koppelt (Jelle heeft die nog niet).

## Audit 10 nov · ronde 1 (keuze Jelle: kop begrenzen, optie a)

- **Kopgrenzen per brewer** (`CUP_LIMITS`, engine-data): V60 200–280 g, Chemex 200–700 g. Afgeleid uit de dosisgrenzen (V60 15–22 g, Chemex 15–57 g) bij de referentieverhoudingen, zodat de dosis binnen het bereik nooit afgekapt hoeft te worden. Eerder kon de V60 tot 700 g, met 22 g koffie op 702 g water (1:32).
- **Open zetsel terugvinden**: Zetten en het logboekdetail wijzen naar een gepland of lopend zetsel (jonger dan 12 uur).
- **Kopveld**: getypte tekst blijft staan, komma mag, nooit NaN.

## Audit 10 nov · ronde 2 (ontwerp)

- Zakdetail zonder foto: het etiket draagt naam, brander en proces; de kop blijft alleen voor schermlezers.
- Uitklapkaarten met een eigen pijltje; Opslaan breed in het zakformulier.
- Zachte melding bij een zaknaam die al bestaat; opslaan blijft mogelijk (twee zakken van dezelfde boon kan bewust zijn).
- "(algemeen)" alleen bij weergave weggelaten; de opgeslagen tags blijven zoals het smaakwiel ze noemt.
- Etiketten in donker: messing rand en lichtere tint.

## Osmotic Flow verwijderd (keuze Jelle, 10 nov 2026)

De V60-techniek Osmotic Flow had geen gietschema in een bron (alleen een titel en samenvatting, klasse C) en was in de app niet te kiezen. Ze is uit de data, het type en de keuzeregel voor fruitige naturals gehaald (die stelt nu alleen Kasuya 4:6 voor). Er bestaan geen zetsels met Osmotic Flow, want de engine weigerde die altijd.

## Keuzehulp voor de Chemex (wens Jelle, 10 nov 2026)

Bij de Chemex staat onder Doel een knop "Welk recept past?". Die opent een venster met de negen recepten, van kleine naar grote portie. Per recept staat erin: portie, koffie en water, wat de bron over de smaak zegt (alleen de Prima-proef, n = 1, anders "geen bron") en een verwachting uit verhouding en zetwijze, duidelijk als verwachting benoemd. Met één tik kies je het recept. De teksten staan als `taste` in de engine-data (`chemex-techniques.ts`). De app kiest hiermee niet zelf; het doel blijft alleen Kasuya 4:6 sturen.

## Timer · richting "Ritueel" (keuze Jelle uit vier schetsen, 10 nov 2026)

- De timer is altijd donker (zetmodus): groen-espresso met goud, ook als de rest van de app licht is. Eén stap tegelijk.
- Een grote dunne ring loopt rond tot het einde van de stap. In het midden staat het gewicht waar je naartoe giet, daaronder de aftelling. Bij wachten staat het volgende doel erin en ademt de ring met een stippellijn. Aan het eind sluit de ring groen met een vinkje.
- Bovenin de voortgang (stippen, "Giet 2 van 5") en de techniek, in kapitalen met letterruimte. Daaronder de stapnaam in de serif, het doel en de tip, en de totaaltijd met het verwachte einde.
- Knoppen als pil: de hoofdactie goud, Pauze en Stop als spookknoppen.
- Het gietschema staat op de telefoon ingeklapt tijdens het zetten. Vóór de start staat het open, met Start vast onderin. Op breed en liggend staat het altijd open in de rechterkolom.
- Beweging: een nieuwe stap schuift omhoog in beeld. De ring pulseert in de laatste 5 seconden voor een giet, ademt bij wachten, en het vinkje tekent zich. Alles gaat via transform en lijnen, zonder fades, zodat contrast meetbaar blijft. Met "verminder beweging" staat het uit.

## Ronde 8 · de rest van de app in de sfeer van de timer (10 nov 2026)

- **Knoppen als pil**, overal, zoals in de timer en de voorbeelden van Jelle. Kaarten houden hun afgeronde hoeken.
- **Receptgetallen als tegels (2 × 2)** op Zetten en in het logboekdetail, met labels in kapitalen.
- **Tabbalk**: het actieve tabblad krijgt een messing pil achter het icoon, die zacht opspringt.
- **Keuzehulp op de telefoon als paneel** dat van onderen inschuift, met een greep bovenaan.
- **Beweging**:
  - Bij een ander scherm schuift het nieuwe scherm zacht omhoog (View Transitions; alleen de schermafdruk beweegt, de echte pagina niet).
  - Een gewijzigd receptgetal komt van onderen in beeld.
  - Filter en formulier schuiven in.
  - Met "verminder beweging" staat alles uit. Safari kent View Transitions vanaf versie 18; oudere versies wisselen gewoon zonder overgang.

## Bovenkant valt weg op de iPhone (melding Jelle, 10 nov 2026)

- **Oorzaak 1, scrollpositie:** bij een schermwissel hield de app de scrollpositie van het vorige scherm vast. Wie op Zetten naar beneden scrolde om te starten, kwam in de timer binnen met "Annuleren" boven de rand. Nu begint elk ander scherm bovenaan (vóór het tekenen, zodat je het niet ziet verspringen).
- **Oorzaak 2, veilige zone:** met `viewport-fit=cover` loopt de pagina onder de statusbalk en de notch door. `.main` (en de zijbalk en de plakkende kolommen op brede schermen) houden nu `env(safe-area-inset-top)` vrij.
- **Liggende telefoon:** de Start-knop in de klaar-stand viel onder de rand. Dat kwam pas aan het licht toen de scrollpositie werd hersteld. Hij staat nu vast onderin, met een kleinere ring.
- **Test:** `veiligezone.ui.test.mjs` controleert dat de titels en "Annuleren" onder een statusbalk van 47 px staan.

## Proeven in de zetmodus (keuze Jelle, 10 nov 2026)

Proeven volgt direct op de timer en heeft nu dezelfde sfeer: altijd donker groen-espresso met goud. De techniek staat bovenaan in kapitalen, de vragen in de serif, en een dunne gouden voortgangslijn loopt zacht mee. Keuzes zijn donkere kaarten met een gouden rand als ze gekozen zijn, en de sterren zijn goud. De hoofdknop is een gouden pil, Terug een omlijnde pil. "Opgeslagen" krijgt dezelfde groene ring met vinkje als het einde van de timer. Een nieuwe stap schuift omhoog in beeld en het vinkje tekent zich. Met "verminder beweging" staat het uit.

## "Erdoor" heet nu "Doorgelopen" (keuze Jelle, 10 nov 2026)

De timerknop die het moment noteert waarop het water door het bed is (de meting waar de molen van leert), en de volgende giet vrijgeeft, heet nu "Doorgelopen". Dat sluit aan op de laatste knop "Alles doorgelopen — klaar". Ook aangepast: "Doorgelopen ongedaan maken", de uitleg bij wachten ("Tik 'Doorgelopen' zodra het bed bijna droog is"), de tekst bij de molen en de signalen, en in het logboekschema "doorgelopen 3:18".

## Zakdetail: groot beeld en tegels (keuze Jelle, 10 nov 2026)

- **Bovenaan een groot beeld.** Op de telefoon loopt het over de volle breedte, op brede schermen is het een afgeronde kaart. Het is het etiket of de foto van de zak, met een kleine zoom bij binnenkomst (uit bij "verminder beweging").
- **Knoppen op het beeld:** Terug links, Favoriet en Bewerken rechts, als effen pillen.
- **Met een foto:** proces, naam en brander staan over de foto, op een donkere verloopband. Zonder foto staat dat al op het etiket.
- **Vier tegels:** dagen na branding, koppen, voorraad ("Bijna op" in oranje als het zover is) en rust. Op brede schermen staan ze op één rij. Daaronder de rustuitleg, smaaktags, herkomst en het verloop zoals voorheen.

## Etiket voor zakken zonder foto (10 nov 2026)

- Een zak zonder foto krijgt een etiket zoals een speciaalbrander het zou drukken: het donkere vlak (vaste tint per naam) met **hoogtelijnen**. Die lijnen zijn een getekende 'heuvel' die vastligt per naam (`labelContours`), dus dezelfde zak ziet er altijd hetzelfde uit. Ze zijn alleen decoratie en bevatten geen gegevens.
- Klein (lijst, receptscherm): het monogram in een messing zegel. Op een breed raster staat het land onder het zegel.
- Groot (zakdetail): brander, naam, land · proces en een **brandingsschaal** van vijf boontjes (licht = 1 … donker = 5) met de graad in tekst. Kleur is dus nooit het enige signaal.
- Het etiket blijft `aria-hidden`: naam en gegevens staan ook als tekst op het scherm (kop voor schermlezers, tegels, feiten).

## Logboek in de stijl van het zakdetail (10 nov 2026)

- **Lijst:** het datumblok is een klein etiket in de tint van de zak (met hoogtelijnen). Koppen van dezelfde zak herken je aan de kleur; de datum blijft het eerste wat je leest.
- **Detail:** een donkere kop zoals het zakdetail: datum en tijd, de zaknaam groot, brewer · techniek · temperatuur en de waardering in sterren met "x van 5" (of "Nog te proeven"). Daaronder de getallen als tegels (koffie, water, molen, klaar na; TDS als je die meet).
- **Gieten** als tijdlijn: tijd, stip, "+g → totaal"; een doorgelopen gietbeurt heeft een gevulde stip en de tijd erbij.
- **Geproefd** als tegels (sterkte, zuur, afdronk, doel, tegenover vorige); een eigen notitie als citaat.
- "Verloop van alle koppen" is een rustige regel in plaats van een groot leeg vak.

## Meer in de stijl van het zakdetail (10 nov 2026)

- **Meer** opent met een etiket (espresso met hoogtelijnen) met je koffie in drie getallen: koppen, gemiddelde waardering en zakken. Zonder koppen valt het weg.
- De regels staan per groep in één kaart met scheidingslijnen en een rond icoon (smaakprofiel, molen, water, voorkeuren, gegevens, synchronisatie, over).
- **Smaakprofiel:** tegels bovenaan (geproefd, gemiddeld, blinde smaakkeuze, laat geproefd); herkende notities in één kaart; waardering per groep als rijen met een verschil-pil (groen erboven, oker eronder, ±0 neutraal). Proces en branding staan nu in het Nederlands (Natuurlijk, Gewassen, Licht, Medium) en "(algemeen)" valt weg.
- **Molen** en **Over:** de getallen als tegels; bij de molen een label "Startwaarde" of "Uit jouw metingen".
- Water, Voorkeuren, Gegevens en Synchronisatie zijn formulieren; die blijven zoals ze zijn.

## Eén thema: groen-espresso met goud (10 nov 2026, na de proefronde op iPhone)

- Jelle koos "groen overal": de zetmodus (donkergroen met goud) uit de timer en Proeven is nu het thema van de hele app, in licht én donker. Het ivoren lichte thema en het bruine donkere thema zijn vervallen.
- Eén palet in `tokens.css` (`color-scheme: dark`), een groen verloop als achtergrond van de pagina, statusbalk en app-kleur (`theme-color`, manifest) gelijk aan de ondergrond.
- De keuze Licht/Donker/Volg toestel in Meer → Voorkeuren is weg; alleen het lettertype blijft. Een oude themakeuze in de opslag doet niets meer.
- Zakdetail met foto: naam en brander staan onder de foto, niet erover. Over een zakfoto met eigen tekst was de titel onleesbaar.
- Etiketten zonder foto zijn iets minder opgelicht (filter 1,18) zodat de hoogtelijnen rustig blijven op het groen.

## Water, Voorkeuren, Gegevens en Synchronisatie in dezelfde stijl (11 nov 2026)

- Elk onderdeel is een kaart met een rond icoon en een kop (`Panel`); geen losse labels meer op de achtergrond.
- **Voorkeuren:** aan/uit-keuzes zijn schakelaars (echte checkboxen met `role="switch"`, dus toetsenbord en schermlezer werken gewoon); het lettertype kies je met twee tegels met een voorbeeld ("Aa").
- **Water:** snel invullen en je eigen waarden in twee kaarten; "In je kop" als twee tegels met een pil (onder / binnen / boven de SCA-richtwaarde).
- **Gegevens:** bovenaan tegels (zakken, koppen, dagen sinds je back-up); "Alles wissen" als kaart met een rode rand en rood icoon, zodat hij niet met de rest verward wordt.
- **Synchronisatie:** een statustegel met stip (Verbonden / Niet verbonden) en de laatste keer.
- Gedrag en tekst zijn gelijk gebleven; alleen de opmaak is veranderd.

## Nalooprondes na de proefronde (11 nov 2026): punten A en B6

- **"Proef: Proef:"** op Zetten: de kop en de engine-tekst begonnen allebei met "Proef:". Nu staat het woord één keer, vet.
- **Tegels op het zakdetail** stonden scheef: een oude regel `.stock` (marge) trof ook de voorraadtegel en schoof hem 4 px omlaag. De test gebruikt nu een zak mét zakgrootte, anders zag hij de fout niet.
- **Uitgeschakelde knoppen:** effen vlak met gedempte tekst in plaats van half-doorzichtig goud (dat werd olijfbruin op het groen).
- **Smaakprofiel:** "0 van 0 aangevinkt zonder dat de zak het noemt" valt weg als er niets is om tegen af te zetten.
- **Banner op Zetten:** "Er staat een zetsel klaar: X (klaargezet om 00:40)" en "Er loopt nog een zetsel: X (gestart om 00:40)", zodat de tijd niet voor een tijdsduur wordt aangezien.
- **Gietschema op Zetten:** de kolom "Hoe" verdwijnt als geen enkele giet iets te zeggen heeft (bij de V60 was hij leeg).

## Nalooprondes, vervolg: punten B7 t/m B9 (11 nov 2026)

- **B7 · één tijdlijn voor het gietschema.** Zetten (het recept), de timer en het Logboek gebruiken nu hetzelfde onderdeel (`PourTimeline`): tijd, stip op een lijn, "+gram → totaal" en eventueel hoe (swirl, roeren). De tabel op Zetten is vervallen. In de timer is de huidige giet gemarkeerd (gevulde stip met ring), de volgende heeft een gestippelde stip, een wachtende giet een stippellijn en een afgeronde giet een gevulde stip. De staat staat ook als verborgen tekst erbij ("Nu:", "Klaar:", "Wacht:", "Straks:"), dus kleur is nooit het enige signaal. In het Logboek staat per giet wanneer hij doorliep.
- **B8 · timer op de iPad.** Breed en hoog (iPad, MacBook): het schema staat bovenaan de rechterkolom, groter, en de losse regel "Daarna giet 2 om 0:45" is weg (de volgende giet staat al in de tijdlijn). De voorbereiding en "na de laatste giet" staan eronder.
- **B9 · zakkenlijst.** Elke rij heeft drie vaste regels: herkomst, branding met leeftijd, en voorraad met koppen (met "Bijna op" als label op die laatste regel). Er is geen regel meer die halverwege afbreekt ("6 / koppen").

## Opstartscherm, statusbalk, compact logboek en smaakprofiel (11 nov 2026)

### Opstartscherm
- iOS toont bij het openen van de app een eigen opstartplaatje (`apple-touch-startup-image`), maar alleen bij een **exacte** overeenkomst van schermbreedte, -hoogte, pixeldichtheid en stand. Zonder match blijft het scherm leeg. Daarom zijn er 22 plaatjes: 8 iPhone-maten (staand) en 7 iPad-maten (staand en liggend), met de maten uit <https://www.ios-resolution.com/> (nov 2026). Jouw iPhone (390 × 844 pt, drievoudig) is gedekt.
- Ontwerp: dezelfde groene ondergrond als de app, de hoogtelijnen van de etiketten, een dunne messing lijn en "Brew Console" in serif. Het icoon staat niet op het opstartscherm (zie het kopje App-icoon).
- De plaatjes worden gemaakt door `scripts/maak-opstartschermen.mjs` (maten in `scripts/opstartscherm-maten.mjs`) en staan in `icons/splash/`. Als paletplaatje (256 kleuren, median cut): 2,7 MB in totaal in plaats van 16 MB, zonder zichtbare banding. De service worker neemt ze niet op in zijn voorraad; iOS haalt ze zelf op.
- Terwijl de app laadt staat dezelfde naam in `index.html`; die maakt plaats voor de app zodra die tekent, zodat er geen leeg groen scherm tussen zit.
- **Let op:** iOS leest het opstartplaatje bij het toevoegen aan het beginscherm en onthoudt het. Een bestaande installatie toont het nieuwe plaatje mogelijk pas na opnieuw toevoegen.

### Doorlopende statusbalk op iPhone: wat kan en wat niet
Onderzoek (bronnen onderaan). Wat daaruit volgt:
1. **De statusbalkstijl leest iOS bij het toevoegen aan het beginscherm** (WebKit-bug 316008): met `apple-mobile-web-app-status-bar-style = black-translucent` loopt de pagina onder de statusbalk door; een bestaande installatie verandert niet door later de tag toe te voegen, alleen door de app te verwijderen en opnieuw toe te voegen. Brew Console had die tags nog niet; ze staan er nu in (`apple-mobile-web-app-capable`, `apple-mobile-web-app-status-bar-style`).
2. **Er is een bekende iOS-fout** (WebKit-bug 301994, heropend, laatst bijgewerkt 10 nov 2026): in iOS 26.1 en later tekent het systeem bij sommige installaties zelf een balk boven de pagina, `env(safe-area-inset-top)` is dan 0 en de pagina kan er niet onder. Meldingen zijn er voor iOS 26.1, 26.5.2 en de iOS 27-beta's; sommigen zagen het in 26.2 verdwijnen. Dit past bij wat jouw toestelcheck liet zien (boven 0, onder 34).
3. **`theme-color` telt in Safari 26 niet meer** voor de balk; de kleur komt uit de achtergrond van de pagina. Daarom heeft `html` nu de effen kleur van de bovenkant van de pagina (`#1e3128`) en vloeit het verloop in de bovenste 140 px daar vanuit over. De systeembalk (of de rand eronder) en de pagina gaan zo zonder naad in elkaar over. Dit werkt zonder opnieuw toevoegen (na een herstart van de app); bij de zwarte band die je op de iPhone zag, hoort dit de grootste verbetering te zijn.
4. Bij een doorlopende balk staat de systeemtekst over de pagina; een zachte schim (`html::before`, hoogte = veilige zone + 8 px) houdt hem leesbaar. Zonder doorlopende balk is de veilige zone 0 en de schim onzichtbaar.
- **Niet te controleren zonder toestel.** Ik heb dit niet op een echte iPhone kunnen zien; de tests simuleren een veilige zone van 47 pt. De toestelcheck heeft er een regel bij ("Statusbalk: loopt de pagina eronder door?") die het gat tussen scherm- en beeldhoogte meet.
- **Opnieuw toevoegen kost je lokale gegevens** (iOS wist de opslag van een app die je van het beginscherm haalt). Maak eerst een back-up (Meer → Gegevens) of laat synchronisatie lopen.

Bronnen: WebKit bugs [301994](https://bugs.webkit.org/show_bug.cgi?id=301994), [316008](https://bugs.webkit.org/show_bug.cgi?id=316008) en [306465](https://bugs.webkit.org/show_bug.cgi?id=306465); [Apple Developer Forums](https://developer.apple.com/forums/thread/798014); [ios-resolution.com](https://www.ios-resolution.com/).

### Logboek compacter
- Vier korte regels in plaats van vijf lange: titel met de waardering rechts ("Nog te proeven" als label rechts als je nog moet proeven), brewer en techniek, de cijfers op één regel, en de smaakregel op één regel (afgekapt op de telefoon). De tijd staat nu in het datumblok.
- Op de telefoon passen er ruim vijf koppen in beeld in plaats van drie en een half.

### Smaakprofiel opgeruimd
- "Wat merk je op?" als kaart met per groep een pil ("Je merkt dit op", "Je mist dit vaak", "Je vinkt snel aan", "Wisselend") en de balk eronder.
- De lange opsomming van groepen zonder oordeel is één ingeklapt regeltje: "9 smaakgroepen nog zonder oordeel".

## App-icoon (11 nov 2026)
- **Nieuw icoon:** een crème keramische dripper op een glazen kan met koffie, een gouden druppel, zachte damp en gouden golflijnen op een groene achtergrond. Het beeld is door Jelle aangeleverd (vol vierkant, 1024 × 1024 px) en staat ongewijzigd in `assets/icoon-bron-1024.png`. De voorgaande variant (een fotorealistische V60 op zwart-bruin, al wazig op 512 px) is vervangen.
- `scripts/maak-iconen.mjs` maakt daaruit `icons/apple-touch-icon.png` (180 px, iOS rondt zelf af), `icon-192.png`, `icon-512.png` en `icon-maskable-512.png`. Het verkleinen gaat in stappen van de helft (scherper); alles is ondoorzichtig, want iOS maakt doorzichtige hoeken zwart.
- **Maskable:** hetzelfde volle beeld. Dripper, kan en druppel liggen binnen de veilige zone van 80% (cirkel met straal 40%); alleen de damp vervaagt door de uitsnede. Een eigen rand of marge eromheen gaf een zichtbaar kader bij een cirkelvormige uitsnede en is daarom niet gebruikt.
- **Opstartscherm blijft zonder icoon.** Het icoon zou het opstartplaatje van een paletplaatje (2,7 MB voor 22 stuks) tot een volkleurenplaatje maken (ruim 16 MB), of bij 256 kleuren zichtbaar korrelig in het glas en de glans. Het opstartscherm houdt daarom de naam en de hoogtelijnen.
- **Opnieuw toevoegen nodig:** iOS onthoudt het icoon bij het toevoegen aan het beginscherm. Maak eerst een back-up (Meer → Gegevens).

## CI: browserinstallatie tegen een onbereikbare pakketserver (11 nov 2026, keuze Jelle)
- Op 11 nov faalde de QA-suite drie keer achter elkaar vóór er een test draaide: `npx playwright install --with-deps chromium` haalt via `apt` ook lettertypepakketten op en de runner kon de Ubuntu-pakketservers niet bereiken (`Temporary failure resolving`).
- De stap is nu gesplitst: (1) de browser downloaden, (2) de systeempakketten proberen, waarbij een mislukte `apt` een waarschuwing is, (3) een **harde controle dat Chromium echt start** (met dezelfde keuze van uitvoerbaar bestand als de testhelpers). Ontbreekt er echt een bibliotheek, dan faalt stap 3 meteen en duidelijk, dus groen blijft betekenen dat de tests slaagden. De jobnaam is ongewijzigd.

## iPad-verfijningen (11 nov 2026)
- Zakkenraster: foto- en etiketkaarten hebben hetzelfde beeldvlak (4:3), zodat de rijen recht staan.
- Logboek: een open zetsel (gepland of bezig) van meer dan 12 uur oud heet "Niet afgerond" in plaats van "Bezig"; het detail biedt dan Verwijderen en geen timerknop (`isStale` in `core/brew.ts`).
- Breed scherm (≥1100 px): Logboek zonder gekozen kop toont rechts het verloop van alle koppen; Meer in twee kolommen; Zetten met gietschema links en "Voor je begint"/"Na de laatste giet" rechts; losse aandachtspunten in een kaart "Goed om te weten". Gekozen met min-width media queries, niet met container queries, om de plakkende startbalk niet te riskeren.
- Meer-kop in groen-teal in plaats van bruin.
- Opmerking: de eerste CI-run van deze ronde bleef bij GitHub op "queued" staan en was niet te annuleren of te herstarten; een nieuwe commit start een verse run.

## Grotere kleine letters (11 nov 2026)
- Letterschaal: `--fs-xs` van 12 naar 13 px en `--fs-s` van 14 naar 15 px; het eindlabel in de grafieken van 11 naar 12 px. Reden: op de iPad in fel licht waren de hoofdletters met letterspatiëring (OKT, V60, groepskoppen, tegelkoppen) te klein.
- Gevolg: een logboekrij is 2 px hoger (114 px); de testgrens is van 112 naar 116 px gegaan. Verder geen lay-outwijziging; de hele suite is groen.

## Filterveld voor de V60 (13 nov 2026)
- Aanleiding: Jelle gebruikt naast Hario-papier ook Cafec TH-3 (2–4-kops maat, past op de V60-02). Er is geen gemeten vergelijking tussen beide papieren gevonden; alleen gebruikersreviews zeggen dat het TH-3 sneller doorloopt. Daarom **geen getallen in de recepten aangepast**.
- Wat er is: een optioneel veld "Filter" (Niet bijhouden, Hario V60-papier, Cafec TH-3, Ander filter) in het zetformulier, alleen bij de V60. De keuze wordt per zetsel bewaard in `brew.plan.data.legacy.filter` (geen schemawijziging, oude logboeken blijven geldig), `CupFacts.filter` leest hem uit, het logboekdetail toont een tegel "Filter".
- Bij wisselen van filter tegenover de laatste V60-kop met een filter verschijnt een neutrale melding zonder getal: de doorlooptijd kan veranderen en de bestaande feedback (te snel / te langzaam) stelt de maling bij.
- Later te onderzoeken als er genoeg koppen zijn: doorlooptijd en maalstand per filter naast elkaar in het verloop. Dat is bewust nog niet gebouwd.
- Tests: `filter.ui.test.mjs` (kiezen, terugzien, melding zonder getal, geen veld bij Chemex) en een engine-test voor `CupFacts.filter`.

## Opruimen na de audit: stap 1 en 2 (15 nov 2026)

Uit een audit op overbodige complexiteit, dubbele logica en verlopen aannames. Gedrag ongewijzigd; alle 414 tests (engine 191, app 223) en de archiefsuite van de oude app (1120) groen.

- **Dode code weg:** `TECHNIQUE_OPTIONS` (brew.ts), `fitOf` (insights.ts), `favFirst` (ronde2.ts; deed hetzelfde als `sortBeans` 'standaard'), `bagPalette` (photos.ts; ontwerp van de getekende zak), `THEME_COLOR` (prefs.ts; de test vergeleek de constante met zichzelf, de echte controle op de meta-tag staat in `thema.ui.test`), `ExtractionAssumption` (engine3/types.ts) en drie CSS-regels zonder gebruiker (`.headfont`, `.stars`, `.detail-numbers`). Bewijs: na het weghalen verschilt de gebouwde `app.js` alleen in het weggevallen `TECHNIQUE_OPTIONS` en hernoemde variabelen; de rest liet esbuild al weg.
- **Eén versie in plaats van kopieën:** `nl1` (vijf kopieën), nieuw `nl2` (TDS, twee kopieën), `clock` (kopieën in timer.ts en trends.ts), `isStale` ook in `openBrew`, één `hashName` voor tint en hoogtelijnen (drie kopieën), `useMedia` ook voor de brede timer, `FORM_KEY` en `rememberBean` in brew.ts in plaats van de losse sleutel `'brewconsole.zetten'` in Zakken.tsx. De massabalans stond twee keer in de engine (`units.ts` en `strength.ts`); de versie in `units.ts` (alleen gebruikt door eval en één test) is weg, eval en test gebruiken nu `tdsOf` en `ratioForTdsPct`.
- **Naam:** `FILTER_LABEL` bestond twee keer met een andere betekenis; het filterpapier heet nu `PAPER_LABEL`, `PAPER_IDS`, `PaperId`, `paperLabel`. Het opgeslagen veld blijft `filter`.
- **Tooling:** `npm test` draait nu `e3:check` en `app3:check` (wat CI ook draait); de oude suites heten `test:oud`, `qa:oud` en `qa:oud:dist`. `e3:check` bouwt de losse engine-bundel niet meer: de rooktest daarvan was sinds `cfb3c63` (6 nov) een leeg bestand en de app bundelt de broncode zelf. `npm run e3:build` bestaat nog voor wie de bundel wil.
- **Weg:** `index.html` in de root. Dat bleek geen kopie maar een symbolische link naar `brewconsole_v2_2.html` (git-modus 120000; in de audit eerst ten onrechte een kopie van 1,1 MB genoemd). Niemand las hem: Netlify publiceert `dist/`, de archieftests lezen `brewconsole_v2_2.html` of schrijven hun eigen `index.html` in een tijdelijke map. Het archief van de oude app blijft verder zoals besloten op 7 nov.
- **Niet gedaan (wacht op besluit):** de licht/donker-herhaling in 19 schermtestbestanden, het archief vervangen door vaste testdata, en oude rapporten naar `docs/archief/`.
- **Publicatiezip (gevonden tijdens deze ronde):** de zips van de iPad-verfijningen, de grotere letters en het filterveld waren gemaakt na `npm run app3:build`, dat naar `dist/app3/` bouwt. De wortel van `dist/` bevatte daardoor nog de bouw van ronde PR #96. De live site serveert die stand nog (zelfde `app.js`-omvang, zonder "Niet afgerond", Cafec TH-3 en `--fs-xs: .8125rem`). Voortaan: `rm -rf dist && npm run build` en dan zippen; de zip bevat dan alleen de app op de wortel (3,8 MB in plaats van 7,6 MB).

## Audit 15 nov, ronde 1: uitrolregels in de build en de timer (16 nov 2026)

- **P2-01, uitrolregels in de publicatiemap.** Bij het uploaden van een zip leest Netlify `netlify.toml` niet (het staat in de repo, niet in `dist/`), dus de omleiding van `/app3/` en de headers deden niets: `/app3/` gaf 404. De build schrijft nu `dist/_redirects` (`/app3/*` en `/app3` → `/`, 301) en `dist/_headers` (no-cache voor `/`, `/index.html` en de drie workers). `netlify.toml` houdt alleen de bouwopdracht; zo is er één bron, die ook bij Git-builds werkt.
- **Opruim-worker op `/app3/sw.js`.** Een omleiding alleen helpt een oude installatie op `/app3/` niet: een service worker mag bij een update niet omgeleid worden, dan blijft de oude staan. Daarom staat op `/app3/sw.js` dezelfde opruim-worker als op `/oud/` (caches leeg, zichzelf weg, tabblad opnieuw laden); een bestaand bestand wint van de omleiding. Nagespeeld in Chromium met een server die de omleiding nabootst: oude site met worker op `/app3/` → nieuwe site → na één keer herladen staat het tabblad op `/` met de nieuwe app en is de worker van `/app3/` weg. `_redirects`, `_headers` en `app3/` staan niet in de voorraad van de echte worker (Netlify serveert de eerste twee niet; een 404 zou de installatie breken). Test: `app3/test/uitrol.test.mjs`.
- **P2-02, timer bij wachten op doorlopen.** Bovenaan stond "Giet 2 van 5 · Wacht op doorlopen", maar het gietschema noemde giet 1 nog "Nu" (ook voor schermlezers). De staat per rij komt nu uit `pourStates()` in `core/timer.ts`: wacht een giet, dan zijn de gieten ervoor gegoten ('past'). De klok en de engine veranderen niet. Test in `timer.test.ts`; met de oude regel faalt die.
- Alle 417 tests groen (engine 191, app 226).

## Audit 15 nov, ronde 2: koppen per zak, filterkeuze, tegellabels en logboektekst (16 nov 2026)

- **P3-01, koppen per zak.** "N koppen" in de zakkenlijst, de tegel Koppen en de sortering "Meest gezet" telden ook geplande en nooit afgeronde zetsels mee (de engine houdt die in `brewIds` bij de zak). Nu tellen alleen afgeronde koppen, net als de voorraad (`completedCups` in `core/beans.ts`). De engine en het contract zijn niet veranderd. Test in `beans.test.ts`; die faalt met de oude code.
- **P3-04, filterkeuze.** Vier knoppen liepen in de smalle formulierkolom op de iPad over drie regels. Het is nu een keuzelijst, zoals Zak en Techniek: één regel op elk scherm. Labels en opgeslagen waarden zijn ongewijzigd.
- **P3-05, tegellabels.** "MOLEN · C3S PRO" brak op de telefoon over twee regels; het label is nu "molen", zoals in het logboek (de molen zelf staat in Meer → Molen). Bij het testen bleek ook dat "TEMPERATUUR" op schermen smaller dan ongeveer 358 px midden in het woord afbrak ("TEMPERATU / UR"), sinds de grotere letters: onder 360 px hebben tegels nu 10 px binnenruimte opzij en minder letterafstand in de labels; de lettergrootte blijft 13 px. Test: `tegels.ui.test.mjs` (alle tegels op zes schermen, 320–430 px); die faalt zonder de nieuwe regel.
- **P3-06, logboektekst.** "Laatste giet doorgelopen na 0:45" naast "doorgelopen 3:25" in het schema leek tegenstrijdig; nu: "De laatste giet liep in 0:45 door."
- Alle 420 tests groen (engine 191, app 229).

## Audit 15 nov, ronde 3: iconen, grafiekpunten en beveiliging (16 nov 2026)

- **P3-02, iconen uit de voorraad van de worker.** De app toont de app-iconen nergens; het toestel haalt ze zelf op bij installeren. Ze staan niet meer in de voorraad: die gaat van 12 bestanden en 1392 kB naar 8 bestanden en 540 kB. Het manifest gebruikt `icon-512.png` ook als maskable. `icon-maskable-512.png` (een byte-gelijke kopie) blijft in de repo staan omdat de oude app (archief) ernaar verwijst, maar gaat niet meer mee in de publicatie en wordt door `scripts/maak-iconen.mjs` niet meer gemaakt.
- **P3-03, raakvlak van grafiekpunten.** De onzichtbare raakcirkel per punt is r = 28 in SVG-eenheden (was 14): op 320 px 46 px, op 390 en 1180 px groter (was 23–30 px). Bij veel koppen overlappen de cirkels; dan wint de bovenste. Test in `tegels.ui.test.mjs` (≥ 44 px op 320, 390 en 1180 px; de tooltip werkt nog).
- **P3-07, beveiliging.**
  - Content-Security-Policy als meta-tag in `index.html`: alleen eigen scripts, stijlen, lettertypen en de worker; afbeeldingen ook `blob:` (foto's) en `data:`; verbinden met de eigen site, https (het Worker-adres kies je zelf) en http op localhost/127.0.0.1 (zoals `core/sync.ts` toestaat). De build zet de hash van het inline script in de CSP; een gewijzigd script zonder nieuwe hash wordt tegengehouden. `style-src` staat `'unsafe-inline'` toe, nodig voor de stijlattributen (zoals de tint van een etiket).
  - In `_headers` voor de hele site: `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY` en `frame-ancestors 'none'` (dat laatste werkt alleen als header).
  - Omdat de testserver dezelfde build gebruikt, draaien alle schermtests onder deze CSP. Dat vond meteen een geval: de foto-synchronisatietest gebruikt een lokale server op `http://127.0.0.1`, die eerst geblokkeerd werd. Daarom staan localhost en 127.0.0.1 in `connect-src`. Test: `csp.ui.test.mjs` (geen schendingen op 14 schermen, met foto en timer; het inline script draait; een ingevoegd vreemd script niet).
  - Niet getest: Safari. De gebruikte CSP-regels worden door Safari ondersteund, maar dat heb ik niet zelf gezien.
- Alle 422 tests groen (engine 191, app 231).

## Opruimaudit stap 3: oude app weg, licht/donker-herhaling weg, rapporten naar het archief (17 nov 2026)

Besluit Jelle: stap 3 uitvoeren, en de Engine 2-vergelijking in de meetopstelling laten vervallen. De app zelf verandert niet: het publicatiepakket is byte-gelijk aan dat van ronde 3.

- **Oude app uit de repo.** Weg: `brewconsole_v2_2.html`, `tests/` (26 bestanden), `qa/`, `photos/`, de oude `sw.js` en `manifest.webmanifest` in de root, `scripts/build.mjs`, `_baselines_v3/`, `icons/icon-maskable-512.png`, de generatiescripts `engine3/scripts/gen-*.mjs` en `engine3/eval/replay-local.ts`; ook de npm-scripts `test:oud`, `qa:oud` en `qa:oud:dist`. Daarmee vervalt het besluit van 7 nov om het als archief te bewaren. `/oud/` op de site blijft een melding met een opruim-worker.
- **Vaste testgegevens in plaats van de oude app** (`engine3/test/oude-app/`, met in elk bestand een veld `bron`). Bij het vastleggen is gecontroleerd dat Engine 3 voor elk geval exact dezelfde uitkomst gaf als de oude app.
  - `zakherkenning.json`: 797 etiketten (142 uit de oude app-tests, rare invoer, de vaste regels en 600 willekeurige etiketten met een vaste seed) met de uitkomst van de oude app en het vaste moment `nowMs`. Ook in andere tijdzones groen (Amsterdam, Kiritimati, Los Angeles).
  - `woordenlijsten.json`, `smaakwiel.json`, `losse-functies.json`.
  - `engine2-dosis.json`: de dosis die Engine 2 per kop koos in de meetopstelling (6 werelden × 3 seeds × 80 koppen). Met vaste seeds is de kop-voor-kopvergelijking in `strength.test.ts` daarmee volledig te herhalen; met één gewijzigde dosis faalt hij.
  - `flavor-wheel.ts` en `bean-scan-data.ts` zijn nu zelf de bron; hun kop zegt dat.
- **Meetopstelling.** Vergelijkt Engine 3 met een vast recept en het orakel. Het vaste recept is de vastgelegde startdosis van de oude app (18,8 g bij 300 g water). Engine 2 draait niet meer mee; de opgeslagen uitkomsten staan in `engine3/eval/baseline-e2.json`. De test "leren verslaat het vaste recept" gebruikt nu Engine 3.
- **Licht/donker.** 19 schermtestbestanden draaiden alles in licht en in donker, terwijl de app één thema heeft. Ze draaien nu één keer (`SCHEMES` in `app3/test/helpers.mjs`); `thema.ui.test.mjs` controleert nog steeds dat licht en donker hetzelfde tonen. 19 runs minder; de suite duurt 2 min 37 s in plaats van 3 min 8–24 s.
- **Rapporten.** Zeven afgeronde verslagen van de oude app en uit de eerste app3-rondes staan nu in `docs/archief/` (met een README). Twee verwijzingen zijn aangepast.
- Alle 401 tests groen (engine 189, app 212). Minder dan voorheen (191 en 231): vijf vergelijkingstests van de zakherkenning zijn er nu drie met dezelfde gevallen, en de 19 dubbele donkere runs zijn weg.

## Review 17 nov, stap 1: woordbreuk, welkomstkaart en keuzevakjes (17 nov 2026)

- **U1, woordbreuk.** Het hele hoofdvlak had `overflow-wrap: anywhere`. Daardoor mocht de browser elk woord breken zodra de ruimte krap werd, ook gewone woorden. Nu is het `break-word`: een woord breekt alleen als het echt niet op een regel past. `anywhere` blijft op gebruikersinhoud: zaknamen, notities en de samenvatting in Zetten. Verder:
  - In Proeven stond een leeg element tussen Terug en de hoofdknop dat de helft van de ruimte innam. "VOLGENDE" en "OPSLAAN" braken daardoor al op 390 px. Dat element is weg; de hoofdknop vult de rest van de regel (ook D3).
  - Onder 360 px: de smaakgroepen staan in één kolom ("Gefermenteerd" paste niet in twee). Het Meer-etiket heeft iets minder binnenruimte en letterafstand ("GEMIDDELD" was 79,6 px breed in een kolom van 77,3 px; nu is de kolom 81,3 px en het woord 78,4 px).
  - "Synchronisatie" breekt niet meer, door `break-word` alleen.
  - Nieuwe test: `woordbreuk.ui.test.mjs`. Op 320, 390 en 430 px controleert hij 16 schermen, Zetten met een zak met een extreem lange naam, alle stappen van Proeven en de timer (klaar en lopend). Er mag geen woord over twee regels staan (afbreken bij een koppelteken of schuine streep mag) en niets mag horizontaal overlopen. De zak met de lange naam heeft een woord van 68 tekens en emoji; alleen die naam mag breken. Met de oude CSS faalt de test met 17 meldingen; dat zijn de breuken uit de review plus "OPSLAAN" op 320 px. De test draait met "verminder beweging", zodat hij nooit een schermovergang meet, en duurt ongeveer 9 s.
- **W4, welkomstkaart.** "Heb je een back-up van de vorige versie?" is nu "Heb je al een back-up?", met als voorbeeld een back-up van een ander toestel. De knop "Back-up inlezen" leidt nog steeds naar Meer → Gegevens. Inlezen van een back-up van de oude app werkt nog (`core/backup.ts`); daarom blijft die zin in Gegevens staan. `welkom.ui.test.mjs` controleert dat "vorige versie" niet meer op de kaart staat.
- **U2, keuzevakjes in Proeven.** Waar je meer dan één keuze mag maken (Afdronk, Smaakgroepen) staat een vierkant vakje, dat een vinkje krijgt als je het aankiest. Waar je één keuze maakt (Zuurgraad, Doel gehaald, Gemist, Ten opzichte van de vorige) staat een rondje, dat een stip krijgt als je het aankiest. De sterkteschaal heeft geen teken. De schermlezer hoort niets nieuws: de tekens zijn `aria-hidden` en de knoppen houden `aria-pressed` en `role="checkbox"`. Een nieuwe controle in `proeven.ui.test.mjs` test de vormen en faalt met de oude CSS.
- Niet getest in Safari (zie O1).
- Alle 402 tests groen (engine 189, app 213).

## Review 17 nov, stap 2: besluiten R1, C5, O1 en O2 (17 nov 2026)

Besluiten Jelle: R1 de V60-grens naar 32,5 g; C5 de AI-herkenning weghalen; O1 een aparte WebKit-job, niet verplicht; O2 de zip blijft (Netlify niet aan GitHub koppelen).

- **R1, V60-grens.** De grens was 22 g, "geschat (klasse C)". Die schatting sprak de eigen V60-recepten tegen: Hoffmann Ultimate V60 is 30 g op 500 g in de V60 02, Wendelboe 32,5 g op 500 g. Ook het meetplan (07) noemde al zetsels op 30 g. De grens is nu, net als bij de Chemex, het bereik van de doses in de V60-recepten uit de bronnen: 15–32,5 g. Daaruit volgt een kop van 200–420 g; bij 420 g wil de standaardkeuze 32,1 g, dus binnen de grens wordt de dosis niet afgekapt. Een sterkere kop op 280 g heeft nu ruimte (de standaardkeuze is daar 21,3 g, waar eerst de grens van 22 g bijna bereikt was).
  - De melding buiten het bereik toonde de grenzen als JavaScript-getallen: "15–32.5 g" met een punt. Nu "15–32,5 g".
  - Tests: `cuplimits.test.ts` controleert dat de grens gelijk is aan de laagste en hoogste dosis in de V60-recepten, dat de kop tot 420 g mag, en de komma in de melding. `audit1.ui.test.mjs` gebruikt de nieuwe bovengrens (420 g); de bestaande test "elke toegestane kop en techniek geeft 1:13 tot 1:18" loopt nu tot 420 g en is groen.
  - **Open punt:** Hedrick One and Done giet bij 420 g de laatste 289 g in één keer (192 → 481 g). De bron geeft alleen 15 g op 225 g. De grootste enkele giet in de bronnen voor de V60 02 is Hoffmann met 240 g (60 → 300 g). Of 289 g ineens in de V60 02 past zonder over de rand te komen heb ik niet kunnen toetsen. Bij twijfel: een andere techniek voor grote koppen.
  - Grote koppen hebben een dieper bed (bij 32,5 g ongeveer 14 % dieper dan bij 22 g, volgens de derdemachtswortelregel in `onderzoek_maling_dosis_bypass.md`). Dat laat het zetsel langzamer doorlopen. De eerste grote koppen kunnen dus langer duren dan voorspeld, tot de app dat uit je zetsels heeft geleerd. Dit is een verwachting, niet gemeten.
- **C5, AI-herkenning weg.** Weg zijn `engine3/src/bean/ai.ts`, `engine3/sync/ai.ts`, de route `POST /scan`, de bron `ai` (in `FieldSource`, `ScanSource` en het label "door AI") en `bean-ai.test.ts` (10 tests). De route stond nooit aan: er is nooit een sleutel gezet (besluit 5 nov). Vanuit de app kon ze ook niet werken, want de Worker staat in CORS geen POST toe. Een nieuwe servertest bewijst dat `/scan` nu een onbekend pad is (404), ook met een geldig token. `wrangler deploy --dry-run` bouwt de Worker zonder fouten: 6,3 KiB met als bindingen alleen de KV-opslag en `ALLOW_ORIGIN` (was 31 KiB). De Worker gaat na de merge naar main vanzelf live via Workers Builds. De documentatie (07, 08, 09, 16) is bijgewerkt; de oude code staat in de git-geschiedenis tot en met `d380c28`.
- **O1, WebKit in CI.** `app3/test/helpers.mjs` start WebKit in plaats van Chromium met `BC_BROWSER=webkit`. `npm run app3:webkit` (`scripts/webkit-tests.mjs`) draait daarmee zeven schermtestbestanden: welkom, csp, zetten, proeven, foto, pwa en woordbreuk. In `ci.yml` staat een aparte job "WebKit-rooktest (Safari-engine, niet verplicht)" die WebKit met zijn systeempakketten installeert. Hij staat niet in de vereiste checks, dus een rode WebKit-run blokkeert geen merge. Verplicht maken kan later in de instellingen van de repo. Wat dit niet dekt: wat alleen iOS doet (installeren als app, scherm aan houden, camera, opslag die iOS opruimt). Lokaal staat WebKit niet in deze omgeving; de job is getoetst door de workflow drie keer met de hand op de branch te starten (runs 259 tot en met 261). De derde run: QA groen, WebKit 26.5 groen (12 van 12 tests, niets overgeslagen, de job duurt ongeveer 1 minuut).
- **Wat de eerste runs vonden (en wat er nu aan gedaan is):**
  - **Foto's in Safari-privévensters (echte fout in de app).** In WebKit kwam een gekozen zakfoto na het opslaan nooit terug: WebKit kan in een privévenster geen Blob in IndexedDB bewaren (WebKit-bugs 198278 en 268037; Playwright-sessies zijn zo'n venster). `Zakken.tsx` vangt die fout stil af, dus de foto viel zonder melding weg. Een foto staat nu als bytes met het type in de database (`StoredPhoto` in `core/photos.ts`); een oud record (een Blob) blijft leesbaar. Daarna slaagden in WebKit alle fototests en de CSP-test (die ook een foto gebruikt). Tests: `photos.test.ts` (heen en terug, oud record, rommel) en `foto-oud.ui.test.mjs` (een als Blob opgeslagen foto wordt nog getoond; alleen in Chromium, want in WebKit is zo'n record niet te maken). Volgens de WebKit-bugmeldingen speelt dit alleen in privévensters (en in enkele oudere iOS-versies); of het in de app op het beginscherm ooit is voorgekomen, heb ik niet kunnen zien.
  - **Vergelijkscherm op 320 px.** Met DejaVu Sans, de systeemletter op de CI-machine en breder dan Inter, was de vergelijkingstabel 336 px breed: de kopjes braken nooit af (`white-space: nowrap`). In die tabel mogen kopjes nu tussen woorden afbreken. De woordbreuktest meet voortaan ook op 320 px met DejaVu Sans, zodat lokaal hetzelfde gevonden wordt als in CI.
  - **Offline in WebKit.** Playwrights offline-stand gaf in WebKit bij elke navigatie "WebKit encountered an internal error", ook als de service worker de pagina levert. De offline-test zet nu de testserver echt uit (`stopServer` in `helpers.mjs`); in Chromium staat daarnaast de offline-stand aan. Zo slaagt hij in beide browsers.
  - **Race in een bestaande test.** "Smaakprofiel opgeruimd" werd in CI één keer rood: `importLog` eindigt op Gegevens, dat ook `.meertiles` heeft, en de test wachtte daarop in plaats van op het profiel. Hij wacht nu op de kop "Smaakprofiel".
- **Open punt:** als het opslaan van een foto mislukt, zegt de app niets (`Zakken.tsx`, "alleen de foto lukte niet"). Een melding ("de zak is opgeslagen, de foto niet") zou eerlijker zijn.
- **O2, uitrol.** Blijft de zip. `netlify.toml` blijft staan, zodat koppelen later zonder wijziging kan.

## Review 17 nov, stap 3: automatisch synchroniseren, achteraf aanpassen, archief, één fotoknop, zetformulier (17 nov 2026)

- **W1, automatisch synchroniseren** (`core/autosync.ts`, uitleg in `docs/engine3/08-synchronisatie.md`).
  - Wanneer: bij openen; 15 s na de laatste eigen wijziging; bij terugkomen in de app als er nog iets niet verstuurd is of de vorige keer 5 minuten geleden is (na een mislukte poging 1 minuut); bij weer online komen. De tijden zijn keuzes, geen metingen.
  - Er loopt nooit meer dan één synchronisatie: ook de knop en het verbinden gaan via dezelfde planner.
  - Om te weten wat er nog te versturen is, telt het logboek eigen wijzigingen apart (`Snapshot.localRevision`). Wat de synchronisatie binnenhaalt (`merge(..., { fromSync: true })`) telt niet mee; een ingelezen back-up wel.
  - Bij het bouwen vond ik een fout in mijn eerste opzet: een eigen wijziging tijdens een lopende synchronisatie zou als "verstuurd" gelden. De planner onthoudt nu de stand bij het begin. Een test bewijst dat zo'n wijziging er daarna alsnog achteraan gaat.
  - Synchronisatie-scherm: "Synchroniseert vanzelf: bij openen, kort na een wijziging en als je terugkomt in de app", en een melding als de laatste automatische poging mislukte. Meer toont "laatste poging lukte niet".
  - Na "Alles wissen" synchroniseert de app ook vanzelf. Dat verwijdert geen foto's op de server: de fotomarkeringen worden mee gewist.
  - Tests: `autosync.test.ts` (8 gevallen met een nagebootste klok), `backup-sync.test.ts` (eigen wijzigingen tellen apart, met de echte syncNow) en `autosync.ui.test.mjs`. In die laatste verbindt toestel A eerst en voegt pas daarna een zak toe, zonder op de knop te drukken; toestel B ziet hem bij het verbinden en haalt een volgende zak op door de app opnieuw te openen. Zonder de koppeling in `main.tsx` faalt hij.
- **W2, achteraf aanpassen en archief.**
  - **Filter:** in Proeven → "Wat heb je echt gebruikt?" staat bij een V60-kop een keuzelijst Filter. Het gekozen filter staat in `brew.actuals.filter`, een nieuw optioneel veld (contract `e3-contract-1.5`, alleen uitgebreid). Het gaat voor op `plan.legacy.filter`. Omdat de laatste `brew.actuals` in zijn geheel wint, gaat het huidige filter mee als je later iets anders aanpast. Oudere versies van de app negeren het veld: `validateEvent` controleert bij `brew.actuals` alleen het zetsel-id.
  - **Toch afronden en proeven:** bij een zetsel dat meer dan 12 uur open staat, vraagt de app "Klaar na (m:ss)", met de verwachte tijd van het recept als hint, en gaat dan naar Proeven. Er komt alleen een `complete`-moment, zonder doorgelopen-tik of bed droog. Daardoor leert de maling er niet van (`grind.ts` gebruikt alleen die twee). "Klaar na" en de grafiek tonen wel deze tijd; een schatting mag.
  - **Archief:** onder de zakkenlijst staat "Gearchiveerd (n)", ingeklapt, met per zak "Terugzetten". Terugzetten trekt de archiveer-gebeurtenis(sen) van die zak in met een `retract`-gebeurtenis (die bestond al), dus het contract verandert niet.
  - Tests: `state.test.ts` (filter uit actuals), `tasting.test.ts` (aanpassen, meenemen, weghalen), `beans.test.ts` (twee keer archiveren, terugzetten), `brew.test.ts` (`parseClock`), `achteraf.ui.test.mjs` (alle drie in de app).
- **W3, back-upherinnering:** één regel voor Meer en Gegevens (`core/reminder.ts`). De app herinnert als er gegevens zijn en de laatste back-up ontbreekt of 14 dagen of ouder is. Niet als de synchronisatie in die 14 dagen gelukt is: dan staat er een versleutelde kopie op de server. Op Meer staat de herinnering bovenaan, met een knop naar Gegevens. Gegevens zegt erbij dat een eigen back-up verstandig blijft, bijvoorbeeld als je de wachtwoordzin kwijtraakt. De responsive-test vond dat de link eerst een te klein tikdoel was (20 px); het is nu een knop.
- **Foto niet opgeslagen:** lukt het opslaan van de foto niet, dan staat de zak in de lijst met de melding "De zak is opgeslagen, maar de foto niet. Kies de foto opnieuw via Bewerken." Eerst gebeurde dat zonder melding. Test: de foto-database weigert elke foto (`herinnering.ui.test.mjs`).
- **U3, één fotoknop:** "QR-foto kiezen" is weg. Bij een nieuwe zak zoekt de app in de zakfoto ook naar een QR-code. Wat die oplevert, komt alleen in lege velden (`fillEmpty` in `core/beans.ts`); de oude QR-knop verving het hele formulier. Bij bewerken zoekt de app niet. De bestaande QR-test werkt ongewijzigd met de ene knop. Nieuwe tests: `beans.test.ts` (alleen lege velden, met de bron 'qr') en `zakken.ui.test.mjs` (getypte naam blijft, land en proces uit de QR, de foto wordt de zakfoto).
- **D1, zetformulier:** de regel is knoppen bij 2–3 korte keuzes (Brewer, porties) en een keuzelijst vanaf 4 (Zak, Doel, Filter, Techniek). Doel was vier knoppen over twee regels en is nu een keuzelijst; het formulier is een regel korter.
- Alle 421 tests groen (engine 183, app 238).

## Review 17 nov, onderhoud: R2, W5, U4, D2, O3 en C2–C4 (18 nov 2026)

- **R2, vinkjes "Over de vorige kop":** ze blijven staan, met één zin uitleg. De review stelde voor ze weg te laten omdat ze zouden dubbelen met wat de engine uit de proefnotities haalt. Dat klopt maar half. "Het water liep ongelijk door" staat niet in de proefnotities, en terugkerende klachten tellen pas bij 2 van de laatste 4 koppen (`RECURRING_MIN`); één slechte kop telt alleen via een vinkje. Weglaten zou dus informatie kosten.
- **W5:** het gekozen filter staat in de samenvatting van het zetformulier.
- **U4:** de verwachte eindtijd staat één keer op de receptkaart ("Verwacht klaar tussen …"), niet ook nog op de startknop. "Haal de V60 eraf op 3:30" blijft: dat is een aanwijzing uit de bron (Kasuya), geen voorspelling.
- **D2:** op de telefoon staan de knoppen van Proeven onderaan het scherm, ook bij een korte stap. Oorzaak: dezelfde commit (10 nov) die de knoppen onderaan vastzette, had direct daarna een regel die dat op elk scherm ongedaan maakte; die geldt nu alleen vanaf 720 px. Onder 720 px vult een stap de schermhoogte. Test in `proeven.ui.test.mjs`: telefoon op hooguit 24 px van de onderrand, breed scherm niet.
- **O3:** Over toont de versie van de app: de service worker geeft op vraag zijn versie (de hash van alle bestanden uit de build). Zonder worker staat er "onbekend". Test in `pwa.ui.test.mjs`: de getoonde versie is die uit `sw.js`.
- **C3, namen naar onderwerp:** `core/ronde2.ts` is gesplitst in `zoeken.ts` (zoeken, maandgroepen), `favorieten.ts`, `rust.ts` en `vergelijk.ts`. De testbestanden hebben nieuwe namen (git mv, inhoud gelijk):

  | Was | Nu |
  |---|---|
  | `audit1.ui.test.mjs` | `kop-en-open-zetsel.ui.test.mjs` |
  | `audit2.test.ts` | `zaknaam-tags.test.ts` |
  | `audit2.ui.test.mjs` | `zakdetail.ui.test.mjs` |
  | `nalopen.ui.test.mjs` | `gietschema-tegels.ui.test.mjs` |
  | `ronde2.test.ts` | `lijsten.test.ts` |
  | `ronde2.ui.test.mjs` | `logboek-favoriet.ui.test.mjs` |
  | `ronde4.ui.test.mjs` | `indeling.ui.test.mjs` |
  | `ronde5.test.ts` | `rijen.test.ts` |
  | `ronde5.ui.test.mjs` | `recept-timer.ui.test.mjs` |

- **C2:** het zakformulier staat in `ui/screens/ZakEditor.tsx` (was in `Zakken.tsx`, nu 179 regels in plaats van 298). Alles rond de zakfoto (kiezen, QR lezen, verwijderen, opslaan) zit in de hook `useBagPhoto`. Daarbij wordt de voorbeeld-URL van de foto nu ook opgeruimd (`URL.revokeObjectURL`); eerst bleef die staan.
- **C4, CSS:** `base.css` (1073 regels) is opgesplitst in tien bestanden: `basis`, `etiket-lijsten`, `timer`, `sfeer`, `proeven`, `zakdetail`, `logboek`, `meer`, `instellingen`, `correcties` en `breed-en-smal`. De splitsing volgt de bestaande sectiegrenzen en verplaatst niets. Reden: het bestand groeide per ronde en niet per scherm, en latere regels winnen van eerdere. Regels per scherm bij elkaar zetten zou die volgorde veranderen. Bewijs: zonder de nieuwe kopregels was de gebouwde `app.css` byte-gelijk aan die van vóór de splitsing; met de kopregels is de CSS zonder commentaar gelijk. De volgorde staat in `STYLE_FILES` in `scripts/build-app3.mjs`; `stijl.test.mjs` bewaakt dat elk bestand in die lijst staat en andersom.
- Alle 425 tests groen (engine 183, app 242); met de waarschuwing hieronder 426 (engine 184).

### Besluiten Jelle (18 nov 2026): waarschuwing bij een grote giet, geen formatter

- **Grote enkele giet op de V60:** een waarschuwing, en het recept blijft zoals de bron het geeft. Is een giet groter dan 240 g én groter dan de grootste giet in de eigen bron van de techniek, dan toont het recept: "Grote giet (… g in één keer): in de V60 02 kan het water tot de rand komen. Giet rustig, of kies voor deze kop een andere techniek." (`V60_MAX_SINGLE_POUR_G` in `engine3/src/recipe.ts`.) De app toont dit als aandachtspunt.
  - **Correctie op mijn eigen onderbouwing.** Bij R1 en bij de vraag aan Jelle schreef ik "de grootste enkele giet in de V60 02-bronnen is 240 g (Hoffmann)". Dat klopt niet. Wendelboe giet in zijn eigen recept 300 g in één keer (200 → 500 g), maar over 2 tot 2,5 minuut. 240 g is de grootste giet die een bron níet over minuten uitsmeert. Daarom mag een techniek altijd zo veel gieten als haar eigen bron. Gevolg, doorgerekend tot 420 g: alleen Hedrick One and Done krijgt de waarschuwing, vanaf een kop van 350 g. Wendelboe en de standaardkeuze nooit. Test in `cuplimits.test.ts`.
  - Waarom een waarschuwing en geen grens: of 289 g in de V60 02 over de rand gaat, is niet gemeten. Winkels noemen voor de V60 02 ongeveer 480 ml, maar dat is niet per giet.
- **C1, formatter:** niet doen. Een formatter zou bijna elk bestand opnieuw opmaken, met veel verandering in de geschiedenis voor weinig winst. Lange regels breek ik op waar ik toch iets aanpas.

## Review 28 nov: uitvoering (28 nov 2026)

Besluit Jelle (28 nov): "Ja pas dit aan, neem de volgorde die het beste werkt". Dus alles uit `docs/review_28nov.md`, met de CI-wijzigingen O5 en O6. R3 (filtereffect) blijft liggen tot er gegevens zijn.

- **R4, foute melding over de eindtijd:** "Het einde bij deze hoeveelheid is nog niet uit eigen zetsels geleerd" (`END_NOT_LEARNED_NOTE` in `recipe.ts`) verdwijnt als de engine de eindband uit eigen koppen haalt (`gp.nTechnique > 0` in `engine.ts`). Het advies zegt nu ook waar de eindtijd vandaan komt: `uncertainty.endFrom` is `'own'`, `'source'` of `null`. Dat veld is optioneel; het contract is `e3-contract-1.6`. Test in `cuplimits.test.ts`.
- **R5, twee eindtijden:** anders dan voorgesteld. Er komt geen vergelijking met getallen ("de bron haalt de V60 eraf op 3:30; jouw koppen lopen tot 3:41"). Er komt één zin onder "Na de laatste giet": "Tijden in deze aanwijzingen komen uit de bron; de verwachte eindtijd bovenaan komt uit jouw eigen koppen." (`finishSourceNote` in `core/gieten.ts`.) De aanwijzingen zijn vrije tekst uit de bron; de zin rekent daarom niet met een tijd uit die tekst. Hij verschijnt alleen als de eindtijd uit eigen koppen komt én er een tijd in de aanwijzingen staat.
- **U5, smaakprofiel:** een indeling (smaakgroep, proces, branding) staat er alleen als er iets te vergelijken is: een betrouwbare groep met minder koppen dan het totaal (`comparableGroups` in `core/insights.ts`). Anders staat er één zin.
- **U6, water:** "Velden leegmaken" is een losse knop onder de waterbedrijven (was de chip "Wissen" ertussen).
- **C6, pakketten:** axe-core 4.14.1, fast-check 4.11.0, wrangler 4.169.0 (proefbouw van de Worker: 6,28 KiB). Playwright blijft 1.62.
  - **Correctie op de review.** Daar stond dat de nieuwe axe niets vindt. In de testreeks vond axe 4.14.1 wel iets: de kwartsterknoppen hadden een naam ("een kwart ster hoger") zonder hun zichtbare tekst "+¼" (regel `label-content-name-mismatch`, WCAG 2.5.3). De meting in de review dekte die knoppen niet; `kwartsterren.ui.test.mjs` opent ze wel. De naam is nu "+¼, een kwart ster hoger": de zichtbare tekst plus tekst voor schermlezers.
- **O4, de juiste zip op de site:** `npm run zip` bouwt in een lege tijdelijke map en maakt `brewconsole-<versie>.zip`. De versie is de eerste 7 tekens van de hash in `sw.js`, dezelfde die Over toont. `npm run live:check` haalt `sw.js` van de site, bouwt deze code en zegt of de versies gelijk zijn. Tests in `uitrol.test.mjs`.
- **O5 en O6, CI:**
  - `actions/checkout` en `actions/setup-node` staan op `@v5`. Die draaien op Node 24, waardoor de waarschuwing over Node 20 weg is.
  - De WebKit-job draait in de container `mcr.microsoft.com/playwright:v1.62.1-noble` en installeert niets meer met apt.
  - `uitrol.test.mjs` bewaakt dat de containerversie gelijk is aan de geïnstalleerde Playwright, en dat er geen `@v4` meer in staat.
  - Eerste run, `c66164f`: allebei groen, de WebKit-job in 1 min 10 s.
  - **Correctie:** in het gesprek schreef ik "eerder ruim 5 min". Dat klopt niet: de groene WebKit-jobs van 18 nov duurden ongeveer 1 min 20 s. De winst is dus niet de snelheid. De winst is dat de pakketserver van Ubuntu niet meer nodig is: op 18 nov brak een run daarop af, nog voordat er een test draaide.
  - Of de job een vereiste check wordt, staat in de instellingen van GitHub (branch protection). Dat kan alleen Jelle doen.
- **R6:** `npm run e3:eval` draait nu ook `grind-sim.ts` en `technique-sim.ts`. De correctie op mijn bevinding staat in de review zelf.
- **R7, bronnenonderzoek (28 nov 2026).** Alleen gegevens veranderd waar de bron dat zegt; wat niet in een bron staat, blijft een plaatshouder of aanname en komt als melding bij het recept. Test in `data.test.ts`.

  | Recept | Wat de bron zegt | Gevolg |
  |---|---|---|
  | Gagné, laatste giet ([Coffee ad Astra](https://coffeeadastra.com/2018/11/30/brewing-better-coffee/)) | "When the water height approaches that of the coffee bed, start pouring again, until you hit 352 g". De eerste hoofdgiet begint wel op een tijd: "Wait until the timer reads 30 seconds" | De bron geeft bewust geen tijd. De app wachtte al op het bed; 60 s blijft alleen een richttijd en de melding zegt dat nu |
  | Wendelboe, temperatuur ([timwendelboe.no](https://timwendelboe.no/pages/how-to-brew-pourover-and-filter-coffee)) | Geen temperatuur. "Hot water" staat alleen bij het spoelen van het filter | 96 °C blijft een aanname. Een eigen proef 96 tegen 100 °C kan het beslissen |
  | April, temperatuur ([Honest Coffee Guide](https://honestcoffeeguide.com/brew-recipes/april-coffee-roasters/)) | 92 °C, voor "April Coffee Roasters go-to recipe for the V60 in 2018". De [site van April](https://aprilcoffeeroasters.com/coffee-inf-recipes) heeft geen algemene gids meer, alleen recepten per koffie, "based on what we serve in our Store" | Bron met webadres toegevoegd; de temperatuur blijft tweedehands (klasse C) |
  | April, gietmomenten (zelfde gids) | Na de bloem 25 s wachten, daarna elke 50 g "until the top of the coffee bed runs dry" | Nieuw verschil met de vaste tijden (elke 30 s) uit de eerder gelezen gids zonder webadres. Niet aangepast; staat in `open` |
  | Chemex Verve, giet 3 en 4 ([vervecoffee.com, 17 sep 2020](https://www.vervecoffee.com/blogs/the-verve-blog/how-to-brew-at-home-chemex)) | Giet 2 "When the timer reaches 40 seconds"; giet 3 en 4 "When the water is at the coffee grounds"; klaar rond 3:30 tot 4:00; water 205 °F | Giet 3 en 4 wachten nu op het bed (de `*` in het gietschema en de klok wacht op de tik). 1:25 en 2:10 zijn een richttijd. De temperatuur staat nu als 205 °F (96 °C) in de bron |
  | Chemex Barefoot, tweede giet ([Prima Coffee, 28 jan 2018](https://prima-coffee.com/learn/article/brewing-guides/comparing-chemex-recipes/33027)) | "about 75g of water for a 30-50 second pre-infusion"; houd het niveau "about ½ inch from the top of the brewer" | 0:40 blijft het midden van 30 tot 50 s. De tip over het niveau is toegevoegd. Blue Bottle en Onyx gebruiken dezelfde Prima-bron, die nu ook een webadres heeft |
  | Chemex Hedrick, giet 4 en 5; Chemex Ox, grootte | Alleen de video's; geen tekstversie gevonden | Blijven open |

- Alle 433 tests groen (engine 186, app 247).

## Verbeterronde 28 nov: uitvoering (28 nov 2026)

Besluit Jelle (28 nov): "ja begin ermee", in de volgorde van `docs/verbeterronde_28nov.md`. Gemeten op zijn eigen koppen (een back-up, alleen gebruikt in de werkmap van de sessie; niet in de repository).

- **Opmerking Jelle over de niet-geproefde koppen:** die zijn meestal vergeten, of door afleiding niet gezet zoals bedoeld; het getal van 55 % geproefd zegt dus weinig over hoe omslachtig proeven is. U8 is daarom van H naar M gegaan, maar wel gedaan.
  - Nagegaan of zulke koppen de molen verkeerde tijden leren: nee. Van de niet-geproefde koppen viel 12 van de 15 binnen de band (geproefd: 15 van de 20).
  - Leren zonder de niet-geproefde koppen voorspelt de geproefde niet beter (16 tegen 15 van de 20; gemiddelde fout 39 tegen 37 s). Geen wijziging. Een zetsel dat echt mislukt, laat je met Stop wegvallen.
- **R8, spreiding tussen zakken:** `GRIND_PRIORS.beanSd` van 0,12 naar 0,25.
  - Eigen koppen: de zakken verschillen ongeveer ±23 %.
  - Kop voor kop nagerekend: met 0,12 valt 66 % binnen de 80 %-band, met 0,25 77 % (0,2: 74 %; 0,3: 77 %).
  - Meetopstelling met 200 herhalingen: "zakken verschillen veel" van 83 naar 86 % dicht bij het doel, nergens slechter. De tabel in `docs/engine3/13-tijd-en-molen.md` is bijgewerkt.
  - De klik schuift iets vaker: bij zakken die veel verschillen 0,13 klik per kop (eis in de test: onder 0,15; de tekst in de documentatie zei nog "onder 0,1" en is aangepast).
  - Het geschatte klikeffect hangt van deze aanname af: −10,4 % per klik met 0,12, −11,8 % met 0,25. Allebei dicht bij de natuurkundige aanname van −11 %.
  - Test in `grind.test.ts`: een nieuwe zak krijgt een duidelijk bredere band dan een bekende.
- **R11, een proef die voorgoed openstond. De oorzaak was een fout:**
  - `brewPlanEvent` (`core/brew.ts`) gaf elk zetsel de id van de voorgestelde proef mee, ook als je "Zet gewoon dit recept" koos. Wie de proef oversloeg, startte hem dus toch.
  - Twee wijzigingen: een gewone kop hoort nu bij geen proef, en een open proef vervalt zodra er daarna een gewone kop van dezelfde zak is gezet. Dat vangt ook een paar op waarvan de tweede kop nooit kwam.
  - Een nieuwe proef krijgt het eerste nummer dat nog niet gebruikt is, zodat koppen van een vervallen proef niet met de nieuwe gepaard worden.
  - Op Jelles gegevens: de proef die sinds kop 11 van een zak openstond, is vervallen, en voor die zak stelt de engine weer een proef voor.
  - Tests in `technique.test.ts` en `trials.test.ts`.
  - Gevolg voor de tests: het voorbeeldlogboek kreeg door dezelfde fout nooit een proefvoorstel en krijgt dat nu wel; de startknop heet dan "Zet gewoon dit recept". De schermtests klikken daarom op de startknop zelf (`.startbar button`), niet op de tekst "Start zetsel".
- **U8, sneller proeven:** vanaf de tweede stap staat er "Opslaan" naast "Volgende". Wat je overslaat, blijft leeg; klopt er iets niet bij de metingen, dan gaat de app eerst naar die stap.
  - Vanaf 380 px staan Terug, Opslaan en Volgende op één regel; smaller staat Volgende over de hele breedte bovenaan.
  - Test in `proeven.ui.test.mjs`; `achteraf.ui.test.mjs` zocht de laatste stap aan de knop Opslaan en zoekt nu naar het verdwijnen van Volgende.
- **R10 en D4, molenscherm:**
  - Een grafiek van klik tegen doorlooptijd: de punten zijn de koppen met de meest gebruikte techniek. De lijn en de band komen uit het model, voor een willekeurige zak (dus met de spreiding tussen zakken erin).
  - Daaronder "Klopte de verwachte eindtijd?": hoeveel van de laatste 20 koppen binnen de band eindigden. Alleen koppen met een gemeten einde (een tik) en een band van Engine 3; vanaf 5 koppen.
  - De oordelen ("minder dan verwacht" onder 65 %, "ruim" boven 95 % bij minstens 10 koppen) zijn gekozen grenzen, geen metingen.
  - Op Jelles gegevens: 8 van de laatste 14. Die banden komen nog van vóór R8, dus het getal verandert pas met nieuwe koppen.
  - Code in `core/voorspelling.ts` en `ui/GrindChart.tsx`; tests in `voorspelling.test.ts` en `voorspelling.ui.test.mjs` (met axe).
- **D5, verwacht tegen werkelijk:**
  - Na het zetten staat onder de tijd "verwacht 3:20–3:44 · 2 s eerder", binnen de band in het groen van "Klaar".
  - Bij de kop staat "Verwacht … · …" onder de tegels.
  - Tijdens het zetten staat er "verwacht 3:28" in plaats van "±3:28".
  - Op Jelles koppen was de echte eindtijd bij alle 16 gelijk aan "laatste giet volgens plan + doorloop" (wat de engine voorspelt); de app gebruikt de eindtijd die je ziet.
- **D3:** op de telefoon een strook achter de zwevende knop ("Start zetsel", "Zet deze zak"): de tekst verdwijnt er geleidelijk onder, zoals bij Proeven.
- **D6:** de vijf sterktekeuzes op een telefoon (onder 600 px) onder elkaar over de hele breedte, elk op één regel; breder blijft het een rij.
- **U7:** de tegel op de zak zegt "branddatum onbekend" (was "branding onbekend", vlak onder "Licht").
- Alle 443 tests groen (engine 188, app 255).

## Uitrol 29 nov: de service worker installeerde niet (29 nov 2026)

- **Wat er live stond:** versie `cd7d182`. `app.js` en `app.css` waren byte voor byte gelijk aan `main` (`4c70804`). Maar `sw.js` noemde 14 bestanden die niet uit de build komen: 13 foto's van de vorige app (samen 0,94 MB, niet meer gebruikt) en `netlify.toml`.
- **Gevolg:** Netlify serveert `netlify.toml` niet (404). `cache.addAll` faalt dan, en de installatie van de worker mislukt overal. Een registratie in Chromium op de live site eindigde als "redundant". Toestellen die de app al hadden, blijven zo de oude versie uit hun cache tonen; een nieuw toestel krijgt de nieuwe app, maar zonder offline werken.
- **Oorzaak:** de upload was gebouwd in een map met oude bestanden. `build-app3.mjs` nam alles wat in de uitvoermap stond mee in de voorraad en in de versie, en ruimde de map niet op. De zip van `npm run zip` had dit probleem niet, want die wordt in een lege map gebouwd.
- **Aanpassingen:**
  - De build zet alleen nog wat hij zelf schrijft in de voorraad en in de versie: de uitvoer van esbuild (via de metafile), `app.css`, `index.html`, de lettertypebestanden en het manifest. Een schone build geeft daardoor dezelfde versie als eerst (`4c70804`). Een oude chunk uit een vorige build in dezelfde map komt er nu ook niet meer in.
  - Vreemde bestanden in de map geven een waarschuwing ("Let op: … komen niet uit deze build … Bouw liever in een lege map: npm run zip"). Ze gaan bij het uploaden van die map nog wel mee.
  - `npm run live:check` controleert ook of elk bestand uit de voorraad van de live worker op de site bereikbaar is, en zegt anders dat de installatie mislukt. Op de live site meldde hij meteen: "netlify.toml (404)".
  - Tests in `uitrol.test.mjs`: een build in een vervuilde map, en `live:check` tegen een lokale site (goed, en met een ontbrekend bestand).
- **Herstel:** de zip `brewconsole-4c70804.zip` opnieuw uploaden, zoals hij is en niet uitgepakt in een eerdere map.
- Alle 445 tests groen (engine 188, app 257).

## Review 6 dec: stap 1 en 2, proef om en om en de smaaklus (6 dec 2026) · contract e3-contract-1.7

Besluit Jelle (6 dec): "ja, begin met stap 1 en 2" uit het plan in `docs/review_6dec.md`. Het ontwerp, de beslisregel en de metingen staan in `docs/engine3/20-proef-om-en-om.md`.

- **Stap 1, proef om en om:** een proef is een reeks van 4 koppen van dezelfde zak: controle, variant, controle, variant. Ze lopen over dagen, niet tegelijk. Dit vervangt het blinde paar.
  - Dosis, water door het bed, maling en techniek komen van kop 1. Alleen de hefboom verschilt.
  - `brew.plan` krijgt `trialArm` en `water`. Een gewone kop laat een lopende proef vervallen (zoals R11). Na een proef komt eerst één gewone kop.
  - **Uitslag:** "vergeleken met de vorige kop" telt als stem als die vorige geproefde kop de andere kant van dezelfde proef was. Een halve ster gemiddeld verschil telt als één stem. Vanaf +1 of −1 wint een kant.
  - Een volle reeks zonder vastgelegde keuze telt ook mee (vergeten proeven kwam vaak voor).
  - **Afwijking van het plan:** "doel geraakt" en gemist fruit sturen de smaaklus, niet de uitslag. Alleen de regel met stemmen en sterren is in de meetopstelling getoetst.
- **Stap 2, smaaklus (R12):** het doel is "Helder en fris" en in 2 van de laatste 4 geproefde koppen van de zak was de zuurgraad vlak, het fruit gemist of het doel niet (helemaal) geraakt. Dan stelt de engine één hefboom voor:
  1. water, als de alkaliniteit boven 70 mg/L ligt en water nog niet beslist is;
  2. techniek uit de regels;
  3. één klik anders, alleen als de eigen afdronk een richting geeft. Bitter of droog geeft grover, zuur of hol fijner.
  - Een gewonnen maalproef blijft staan: de molen adviseert voor die zak die klik ernaast (`grind_time.trial_won`, hooguit ±2).
  - Een gewonnen waterproef: Proeven biedt "Zet {mengsel} vast" aan.
  - Een verloren of onbesliste hefboom komt niet terug: water nergens meer, maling niet bij deze zak, en dezelfde techniek niet bij deze zak.
- **Water:** de richtwaarden (SCA, alkaliniteit 40–70 met doel 40, hardheid 50–175) staan nu in de engine (`data/water.ts`). De app haalt ze daarvandaan.
  - Het proefmengsel is het mengsel binnen beide richtwaarden dat het dichtst bij 40 komt. Met de waarden van Jelle (waterstofcarbonaat 123, hardheid 129) is dat 1 deel kraan op 1 deel demiwater: alkaliniteit 50, hardheid 65.
  - Water verandert geen receptgetal. Elke kop legt het gebruikte mengsel vast.
  - Meer → Water: uitleg met bronnen, een hint als de alkaliniteit leeg is, de keuze 1 : 2, en een tabel "Met demiwater" als beide waarden bekend zijn.
- **In de app:**
  - **Zetten:** het voorstel staat direct onder het recept (U10), met "Begin de proef: kop 1, …". De startknop blijft "Start zetsel" (een gewone kop). Tijdens een proef staat er "Proef om en om · kop N van 4" en "Deze keer zonder proef".
  - **Timer:** "Proef N van 4 · …".
  - **Proeven:** bij "vergeleken met de vorige" staat welke kant deze en de vorige kop waren. Na kop 4 komt "Uitslag van de proef" met de berekende keuze al aangezet; je kunt een andere kiezen.
- **Meetopstelling** (60 herhalingen, wereld "regels kloppen deels"): op de beste techniek bij
  - altijd Kasuya: 23 %;
  - blind paar: 47 %;
  - om en om: 43 %;
  - om en om met 55 % geproefd: 40 %.
  - Met het geheugen 2 keer zo ruizig (aanname 1,4) is om en om 42 %. Een poort in `series.test.ts` bewaakt dit.
  - Water en maling hebben geen gesimuleerde wereld; daarom zijn ze een proef, geen regel.
- **Contract `e3-contract-1.7`:** alleen uitgebreid. `validateEvent` controleert de nieuwe velden niet, dus oudere versies en de sync-worker laten ze door.
- **Tests:**
  - `engine3/test/series.test.ts` (8 tests): mengsels, het watervoorstel, A-B-A-B met uitslag, randgevallen, vervallen en `noTrial`, de maalrichting en het vasthouden, het venster van de smaaklus, en de poort van de meetopstelling.
  - `app3/test/proef-om-en-om.ui.test.mjs` (3 tests met axe): voorstel en start, kop 4 tot uitslag en water vastzetten, "Deze keer zonder proef".
  - Het voorstel in `engine.test.ts` verwacht nu een reeks.
- Alle 456 tests groen (engine 196, app 260).

## Review 6 dec: stap 3, te laat getikt (6 dec 2026) · contract e3-contract-1.8

Antwoord van Jelle (6 dec) op de open vraag (3 koppen in een week): een paar dagen niet thuis, en een aantal keren goed gezet maar te laat op "klaar" getikt, zodat de timer veel te lang doorliep. Besluit Jelle: "ja, bouw stap 3 zoals je voorstelt". Dit vervangt de eerdere stap 3 (minder drempel); de drempel bleek het probleem niet. Ontwerp en metingen: `docs/engine3/21-te-late-tik.md`.

- **In de export van 6 dec** (alleen in de werkmap van de sessie):
  - één kop gestopt na 4:35 bij een verwachte eindtijd van 3:06–4:12;
  - 2 koppen gestart maar nooit afgerond.
  - Zo'n kop telde nergens mee.
  - Een te late tik die wél wordt opgeslagen, verschuift de verwachte doorloop: één kop 60 s te laat geeft +7 % (ongeveer 0,65 klik).
- **Seintje bij de verwachte eindtijd:**
  - na de laatste giet een signaal (`check`) als de verwachte eindtijd begint en als die voorbij is, met een tekst onder de klok;
  - op de iPhone alleen geluid.
- **De vraag na een late tik:**
  - tik je meer dan 15 s na de bovenkant van de band (gekozen, geen meting), dan vraagt de timer of de tijd klopte;
  - "Ja" telt voor de molen;
  - "Eerder" (met een geschatte tijd) en "Weet ik niet" tellen niet.
- **Stop na de laatste giet:** "Gelukt, ik tikte te laat" rondt de kop af (met een schatting of onbekend), zodat je hem kunt proeven. Vóór de laatste giet blijft Stop zoals het was.
- **Logboek:**
  - gestopte koppen van de laatste 14 dagen staan bovenaan, met "Toch afronden en proeven" of "Tijd weet ik niet, toch proeven";
  - een geschatte eindtijd staat als "~3:30 · klaar na (geschat)";
  - een onbekende eindtijd staat er niet;
  - "Klopte de verwachte eindtijd?" telt zulke koppen niet.
- **Contract `e3-contract-1.8`:** `brew.timer` kent `end_confirmed`, `end_estimated` (tSec = schatting, wordt `endSec`) en `end_unknown`; de laatste wint.
  - Geen `brew.actuals`: daar wint de laatste in zijn geheel, en een latere aanpassing (ook van een ouder toestel) kon de markering wissen.
  - `validateEvent` controleert het soort tik niet; oudere versies negeren de nieuwe tikken.
  - `completeLate` zet nu ook `end_estimated`.
- **Molen (`e3-grind-0.2`):**
  - koppen met een geschatte of onbekende eindtijd tellen niet;
  - een kop die meer dan 2 keer de ruis trager is dan het model verwacht, telt minder zwaar (Huber aan één kant, 2 keer opnieuw passen, `GRIND_ROBUST`);
  - meetopstelling, nieuwe werelden met te late tikken (aanname): dichtbij het doel van 83 naar 87 % (15 % te laat getikt) en van 67 naar 80 % (30 %);
  - in de schone werelden hooguit 0,2 punt verschil;
  - op de eigen koppen valt 1 van de 41 boven de grens en verandert de voorspelling niet;
  - een tik van een minuut te laat vangt de weging niet; daarvoor is de vraag.
- **Tests:**
  - `grind.test.ts`: de markering, de weging en de poorten van de meetopstelling. De klikstap mag in de werelden met te late tikken tot 0,35; in de andere blijft 0,15.
  - `eindtijd.test.ts`: de vraag, de antwoorden, Stop en afronden.
  - `cues.test.ts`: het seintje.
  - `te-laat.ui.test.mjs`: 4 tests met axe.
- Alle 467 tests groen (engine 198, app 269).

## Review 6 dec: stap 4 en 5, opruimen, leeftijd van de koffie en het filter (6 dec 2026)

Besluit Jelle: "Ga verder met stap 4 en 5". Ontwerp en bronnen: `docs/engine3/22-opruimen-leeftijd-filter.md`.

- **Stap 4, R14:**
  - De engine schreef bij een onzekere sterkte "een blind paar met x % verschil in dosis zou het scherper maken". Dat kon de app niet.
  - Geen sterkteproef gebouwd: het kalibratiepaar uit Engine 2 is in de meetopstelling nooit getoetst, de sterkte leert al van elke kop, en de dosis ligt tijdens een proef om en om vast.
  - Nieuwe reden `strength.uncertain`: "Je voorkeur voor de sterkte is nog niet zeker. Die wordt scherper met elke kop waarbij je invult of hij te slap of te sterk was."
  - Test in `engine.test.ts`: geen reden noemt nog een blind paar.
- **Stap 5a, leeftijd van de koffie:**
  - De vuistregel zonder bron in `core/rust.ts` (vijf fases, met onder meer "een tikje fijner malen kan helpen") is vervangen door twee fases uit de SCA: vers tot ongeveer drie weken na branding, daarna niet meer.
  - De tegel heet "versheid". Onder "Waar komt dit vandaan?" staan de bronnen als links: SCA "Coffee Decoded", Smrke e.a. 2022 (Food Packaging and Shelf Life 33) en Glöss e.a. 2014 (Chimia 68).
  - Het logboek toont per kop hoeveel dagen na branding de koffie was.
  - Geen regel voor het recept. Op de export van 6 dec (koppen 18 tot 66 dagen na branding, mediaan 39) was geen verband met "vlak of fruit gemist" te zien.
- **Stap 5b, het filter:**
  - Het filter kon al bij Zetten gekozen worden, maar stond bij 3 van de 57 koppen.
  - Op Meer → Molen staat nu "Per filter" (binnen de band, gemiddeld ten opzichte van het midden), vanaf twee filters met elk 3 koppen.
  - Wie het filter niet bijhoudt, ziet één regel hoe dat aangaat.
  - De molen rekent niet met het filter.
- **Contract:** niets veranderd.
- **Tests:**
  - `engine.test.ts` (R14), `lijsten.test.ts` (versheid) en `filter.test.ts` (per filter).
  - `leeftijd-filter.ui.test.mjs` (2 tests, met axe).
  - `seedLog` kan een branddatum en filters meegeven.
- Alle 472 tests groen (engine 199, app 273).

## Na stap 5: drie kleine verbeteringen (6 dec 2026)

Besluit Jelle: "ja, begin met punt 1, 2 en 3".

- **1. Water zonder alkaliniteit:**
  - Op Jelles eigen gegevens sloeg de smaaklus het water zonder uitleg over, omdat de alkaliniteit leeg was. Hij stelde een maalproef voor.
  - Nu eindigt het proefvoorstel dan met "Eerst het water proberen? Vul bij Meer → Water de alkaliniteit in; dan kan de app een waterproef voorstellen." (`WATER_HINT`).
  - Is er geen voorstel, dan staat dezelfde zin bij de redenen (`trial.water_unknown`).
  - Alleen als de smaaklus aanstaat en water nog niet beslist is.
  - Test in `series.test.ts`.
- **2. Twee eindtijden die elkaar tegenspraken:**
  - In het recept stond "Haal de V60 eraf op 3:30" (bron), erboven "Verwacht klaar tussen 3:35 en 4:19" (eigen koppen).
  - De bron blijft staan: bij Kasuya hoort het eraf halen op 3:30 bij de methode.
  - De uitleg eronder noemt nu de getallen: "De bron noemt 3:30; bij jou verwacht de app 3:35–4:19. De molen stuurt de maling bij naar de tijd van de bron." Dat klopt met de code: `grindPlan` krijgt de band van de bron als doel.
  - Liggen alle tijden uit de bron binnen de verwachting, dan staat er geen zin.
  - Test in `gieten.test.ts`.
- **3. Een test die elke run 30 s wachtte:**
  - `zetten-layout.ui.test.mjs` koos een techniek in een dichte keuzelijst en ving de fout stil op.
  - Nu opent de test eerst "Meer opties". Van 31 s naar 2 s.
- **Vraag van Jelle over de Hoffmann Ultimate V60:** giet 3 komt snel na giet 2. Dat klopt met de bron (Hario USA): 0:45–1:15 tot 60 %, 1:15–1:45 tot 100 %. Giet 2 duurt dus zelf ongeveer 30 s, en giet 3 sluit erop aan. Geen wijziging.
- Alle 473 tests groen (engine 200, app 273).

## Opruimen: het oude blinde paar (7 dec 2026)

Besluit Jelle: "ja, ruim de oude code alvast op".

- **Weggehaald:**
  - in de engine `trialProposalFor` (twee recepten voor een blind paar);
  - in de app `trialPlanEvent`, `pendingTrialFor` en `pairTrialEvent`, en de schermen "Welke was beter?" en "Welke was helderder?" voor een oud paar;
  - de schakelaar "Helderder vragen" (Meer → Voorkeuren), die alleen bij dat paar hoorde.
- **Blijft:**
  - de engine leest oude paar-proeven (koppen met een proef-id zonder kant), hun `pair.trial`-uitslagen en de oude instelling `brightLighter` nog gewoon;
  - het contract en de validatie zijn niet veranderd.
- **Op de export van 6 dec:** twee oude paren, elk met één kop, allebei verlopen; geen enkele `pair.trial`.
- **Tests:**
  - de test van het oude paar in `trials.test.ts` is weg;
  - `settings.test.ts` controleert nu dat een oude `brightLighter`-instelling niets breekt;
  - `instellingen.ui.test.mjs` controleert dat de schakelaar weg is;
  - `technique.test.ts` toetst de proefkandidaat zonder de oude recepten.
- **Ook gemeten:** koude start op een nagebootste trage telefoon 2,0–2,3 s en 164 kB (6 dec: 2,0–2,2 s en 155 kB). Geen reden om schermen later te laden.
- Alle 472 tests groen (engine 200, app 272). Losstaand: `zakdetail.ui.test.mjs` faalde één keer lokaal (de naam werd ingevuld voor de editor klaar was); los drie keer op drie geslaagd, geen verband met deze wijziging.

## Meetronde 26 dec: proeven bij een zelfgekozen techniek, eenheid van de alkaliniteit, late tik (26 dec 2026)

Besluit Jelle: "Bouw alle drie". Gemeten op de export van 26 dec (alleen in de werkmap van de sessie, hier alleen totalen).

- **Gemeten, koppen vanaf 29 nov (13, allemaal Hoffmann) tegen ervoor:**
  - einde binnen de verwachte band 10 van 12 (ervoor 7 van 14; de band is op 8 van 10 gekozen). R8 doet dus wat het moest doen (R16);
  - zuurgraad vlak 0 van 5 (9 van 22), fruit gemist 3 van 5 (8 van 23), doel helemaal geraakt 1 van 5 (3 van 17), sterren 3,90 (3,77). Te weinig koppen voor een conclusie;
  - geen enkele proef gestart, geen vraag na een late tik beantwoord.
- **1. Proeven bij een zelfgekozen techniek:**
  - Oorzaak: `plan` sloeg proeven over zodra `request.technique` was ingevuld. Bij stap 1 en 2 is alleen getest met "Laat Brew Console kiezen".
  - Nu stelt de engine ook dan water of maling voor, met die techniek vast, en nooit een techniekproef. Zie doc 20.
  - Nagespeeld op de export: bij 10 van de 12 zetmomenten vanaf 12 dec komt nu het watervoorstel.
- **2. Eenheid van de alkaliniteit:** CaCO3 stond al ingevuld, waardoor een waarde in waterstofcarbonaat ongemerkt verkeerd werd opgeslagen. Nu kies je de eenheid zelf; zonder eenheid kun je niet opslaan. Bij CaCO3 staat een hint. Opgeslagen waarden veranderen niet vanzelf.
- **3. Late tik:** de vraag komt nu direct buiten de verwachte band, niet pas na 15 s. Bij een 80 %-band is dat ongeveer 1 op de 10 koppen.
- **Meegenomen:** de tabel met mengsels op Meer → Water liep op elke telefoon buiten beeld (488 px breed).
- Alle 475 tests groen (engine 201, app 274).

# Brew Console · review 6 december 2026

Vraag van Jelle (6 dec): de app nog eens goed bekijken, kwantitatief en kwalitatief: UX/UI, vooral de engine, de recepten en de molen, en wat nog belangrijker is. Daarna vragen aan mezelf, vragen aan Jelle, nog een ronde vragen aan mezelf, en dan pas een plan.

Op `main` (`417e200`, live als `4c70804`). Er is niets aan de app veranderd. Gemeten met de testreeks, de meetopstelling (60 herhalingen per wereld), een koude start op een nagebootste trage telefoon, schermafbeeldingen, de code, en Jelles export van 28 november (42 koppen, 5 zakken; alleen in de werkmap van de sessie, hier alleen totalen). De nummers gaan verder waar de verbeterronde van 28 november ophield.

**Deel 1: bevindingen en vragen. Deel 2 (het plan) volgt na de antwoorden van Jelle.**

## Kwantitatief

| Wat | Uitkomst |
|---|---|
| Tests | 445 groen (engine 188, app 257); CI groen, ook WebKit |
| Live | `4c70804` = `main`; de service worker installeert (gecontroleerd) |
| Sterkte (meetopstelling, kop "precies goed") | Engine 3 32–49 %, orakel 35–52 % |
| Molen (einde binnen ±20 s van het doel) | Engine 3 83–96 %, orakel 90–98 % |
| Techniek (kop op de beste techniek) | Engine 3 18–60 %, orakel 100 % (begrensd door koppen per zak, zie R9) |
| Bundel (gzip) | `app.js` 90 kB, `app.css` 21 kB, gedeeld deel 13 kB; de QR-lezer (46 kB) laadt pas als je een foto kiest |
| Koude start, telefoon nagebootst (4× tragere processor, ~1,6 Mbit/s, zonder service worker) | eerste scherm na ~2,0–2,2 s; 155 kB overgedragen |
| Code | engine 5.622 regels, app 5.040 + 1.160 CSS, tests 7.923 |
| Dagelijkse kop (Kasuya, 5 gieten) | minstens ~11 tikken van "Start zetsel" tot "Opgeslagen" |

## Op Jelles eigen koppen (export 28 nov)

| Meting | Uitkomst |
|---|---|
| Waardering in de tijd | eerste helft 3,73, tweede helft 3,82 (11 + 11 koppen): niet aantoonbaar beter |
| Waardering per engine | Engine 3: 3,67 (9 koppen); oude app: 3,85 (13 koppen). Te weinig om iets te zeggen, wel geen verbetering te zien |
| Doel | "helder en fris" bij 26 van de 42 koppen |
| Doel geraakt (17 koppen met een oordeel) | ja 3, bijna 10, nee 4 |
| Zuurgraad | levendig 13, vlak 9, scherp 0 (22 koppen) |
| Gemist | fruit 8 keer, minder bitter 2 keer (23 koppen) |
| Afdronk | zoet en schoon 17, bitter 4, droog 3, hol 2 |
| Doorlooptijd en waardering | sneller dan gewoonlijk 3,96, gewoon 3,67, trager 3,75: geen samenhang |
| Leeftijd van de koffie bij het zetten | 18 tot 56 dagen na branding, 15 van de 23 koppen boven 30 dagen |
| Water | hardheid 129 mg/L, alkaliniteit niet ingevuld, puur leidingwater |
| Notities / filter | notitie bij 0 van 23 koppen; filter bij 2 van 42 |
| Techniekproeven | 1 begonnen, 0 afgerond (de fout van R11 speelde mee) |

## 1. Engine, recepten en molen

| # | Prio | Bevinding | Bewijs | Richting (nog geen plan) |
|---|---|---|---|---|
| R12 | H | De engine stuurt op sterkte (dosis) en tijd (maling), niet op smaakbalans of waardering. Je doel "helder" wordt zelden helemaal geraakt, en de engine doet daar niets mee | Zuurgraad en afdronk tellen alleen mee bij het wisselen van techniek, en pas bij 2 van de laatste 4 koppen ("scherp" of "hol", "droog"; `technique.ts:102`). "Vlak", "fruit gemist", "doel geraakt", "vergeleken met de vorige" en de sterren sturen niets (`profile.ts` telt ze alleen). Het doel "helder" verandert alleen de eerste giet van Kasuya | Een smaaklus: wat je proeft (vlak, fruit gemist, doel net niet) leidt tot een volgende stap die getoetst wordt, niet tot een gok |
| R13 | H | Water is de bekendste oorzaak van vlakke zuren, en de app weet dat half | Alkaliniteit buffert de zuren uit de koffie: hoe hoger, hoe minder zuur de kop ([BWT, Café Europa 2016](https://www.bwt.com/en/-/media/bwt/global-data/documents/literatur-pou-ps/reprint_cafe-eu_winter_2016_22-26.pdf)). De SCA(A) mikt op ongeveer 40 mg/L CaCO3 ([waterstandaard](https://cdn.shopify.com/s/files/1/0561/9102/5336/files/water-standards.pdf)). Nederlands leidingwater zit volgens de waterbedrijven in de app op ongeveer 110–170 mg/L CaCO3. Jelles alkaliniteit staat leeg; de app geeft dan geen oordeel. Water stuurt bewust geen receptgetal (`core/settings.ts`, regel 3–5) | De app vraagt de alkaliniteit (of het waterbedrijf), en stelt bij "vlak" een waterproef voor: kraanwater tegen half kraan, half demi |
| R14 | M | Wat de engine aanraadt, kan soms niet in de app | De engine schrijft "een blind paar met x % verschil in dosis zou het scherper maken" (`engine.ts:38`), maar er is geen knop voor een sterkteproef. De proefsoort `grind` bestaat in de typen maar wordt nooit voorgesteld | Weghalen, of uitvoerbaar maken als onderdeel van R12 |
| R15 | M | Proeven worden in de praktijk niet afgerond | 1 begonnen, 0 afgerond. Een proef vraagt twee koppen vlak na elkaar en blind kiezen | Afhankelijk van Jelles antwoord: haalbaar maken, of een proef over twee dagen |
| R16 | M | Of de molen na R8 goed voorspelt, is nog niet op nieuwe koppen gezien | R8 staat sinds 29 nov live; de export is van 28 nov | Nieuwe export, dezelfde meting |
| R17 | L | De leeftijd van de koffie doet nergens mee | Alle 7 zakken hebben een branddatum; koppen op 18–56 dagen. In de data geen duidelijk verband (fruit gemist 6 van 15 boven 30 dagen, 2 van 8 eronder; te weinig koppen) | Eerst meer koppen; geen regel zonder bron |
| R3 | L | (van 17 nov) Filtereffect | Filter bij 2 van 42 koppen ingevuld | Alleen als Jelle het filter gaat bijhouden |

## 2. UX/UI

| # | Prio | Bevinding | Bewijs | Richting |
|---|---|---|---|---|
| U10 | M | Het proefvoorstel staat onderaan Zetten; bovenaan staat alleen "Zet gewoon dit recept" | Telefoon: onder "Goed om te weten", "Waarom dit recept?" en "Hoe zeker is dit recept?" | Het voorstel direct onder het recept, met beide keuzes naast elkaar |
| U9 | M | (van 28 nov) Een vergeten kop leert niets | 19 van 42 koppen niet geproefd; volgens Jelle meestal vergeten | Bij de volgende keer zetten één vraag: "Hoe sterk was je vorige kop?" |
| — | — | Wat goed is | Koude start ~2 s op een trage telefoon; schermen rustig; axe schoon op de geteste schermen; dosis, water, temperatuur en klik meteen in beeld voor een terugkerende gebruiker | — |

## Vragen aan mezelf (ronde 1)

1. **Wat is het doel van de app, en meten we dat?** Lekkerdere koffie met weinig moeite. De waardering is in Jelles koppen niet gestegen (3,73 naar 3,82). De engine meet en optimaliseert iets anders: of de sterkte klopt en of de tijd in de band valt.
2. **Is de tijd in de band belangrijk voor de smaak?** In Jelles koppen hangt de doorlooptijd niet samen met de waardering. De molen is een middel. Hem nog preciezer maken levert waarschijnlijk weinig smaak op.
3. **Waarom raakt "helder" zo vaak net niet?** Kandidaten: water (alkaliniteit), leeftijd van de koffie, extractie (maling), techniek. Met 22 koppen zijn die niet uit elkaar te halen.
4. **Welke hefboom heeft het meeste bewijs voor de minste moeite?** Water: er is een bron, en één eenvoudige proef beslist het voor Jelle.
5. **Hoe toets je een smaakregel, als de simulatie geen smaak kent?** Alleen met proeven bij Jelle zelf. Dan moeten proeven haalbaar zijn, en nu wordt er geen enkele afgerond.
6. **Wat kost de meeste moeite?** Proeven (vergeten) en een proef zetten (twee koppen).
7. **Wat raadt de app aan dat niet kan?** De sterkteproef.
8. **Klopt de molen sinds R8?** Onbekend zonder nieuwe export.

## Vragen aan Jelle

1. Kun je een nieuwe export sturen (Meer → Gegevens → Back-up maken)? Dan meet ik of de molen sinds 29 november beter voorspelt, en tel ik de nieuwe koppen mee.
2. Water: wat gebruik je (kraan, filterkan, flessenwater)? Weet je je waterbedrijf of de alkaliniteit ("waterstofcarbonaat" op de site van je waterbedrijf)? Zou je één keer een waterproef willen doen: kraan tegen half kraan, half demiwater?
3. Wat bedoel je met "helder en fris"? Meer fruit en levendig zuur, of vooral licht en schoon? En is "het fruit komt niet door" het belangrijkste dat je opgelost wilt hebben?
4. Proeven: zet je realistisch twee koppen vlak na elkaar en kies je blind? Of liever een proef over twee dagen (vandaag A, morgen B), minder zuiver maar wel te doen?
5. Hoe vaak zet je koffie, en wanneer meestal (doordeweeks 's ochtends met weinig tijd, of rustig)?
6. Wat vind je zelf het vervelendst in de app, of wat mis je het meest?

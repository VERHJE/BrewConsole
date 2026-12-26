# Nieuw ontwerp · Chemex (vastgelegd 26 december 2026)

Jelle heeft de Chemex goedgekeurd in **dezelfde stijl als de V60**: hele set, helder glas, onyx met zand. Kleuren, letters, menu, grafiek, klok, gedrag en bouwplan staan in [v60.md](v60.md) en gelden ook hier. Dit document noemt alleen wat bij de Chemex hoort. **Aan de app is nog niets veranderd.**

![De zes schermen voor Chemex zetten](chemex-zetten.jpg)

![V60 en Chemex naast elkaar](v60-en-chemex.jpg)

De zak, sterren en klik op de platen zijn verzonnen; daarom staat bij V60 en Chemex allebei klik 8.

## Vastgelegd

| Onderdeel | Keuze |
|---|---|
| Glas | Helder, wijde trechter, ronde bolle buik, schenktuit van de rand tot in de manchet |
| Manchet | Licht hout in twee helften, met de opening aan de voorkant |
| Veter | Leer, met houten kraal en twee hangende koordjes met knoop |
| Filter | Gevouwen papier dat met twee punten boven de rand uitsteekt |
| Ketel | Dezelfde zwanenhals als bij de V60, alleen in beeld vlak voor en tijdens het gieten |
| Merk | Geen merknaam op het beeld |

## Gedrag

- **De app kiest het beeld bij het recept:** een Chemex-recept toont de Chemex, een V60-recept de V60. Er is geen aparte instelling voor.
- **Vandaag:** de Chemex staat rechts, op dezelfde plek als de V60-set.
- **Timer:** de Chemex staat in het midden. Het filter begint droog en wit, wordt nat, en de buik loopt vol.
- **De veter hangt voor het glas.** Hij is een eigen laag die als laatste getekend wordt, zodat hij niet meeschuift met de koffie.
- De hoogte van water en koffie komt uit hetzelfde eenvoudige model als bij de V60. Het is **geen meting**.

## Niet vastgelegd

- **Andere Chemex-recepten.** De schets kent alleen Howell voor één kop. Dat recept geeft zelf 20 seconden per giet op. Heeft een ander recept geen gietduur in de bron, dan toont de app alleen de stappen.
- **Grotere kannen.** De koffie staat aan het eind altijd even hoog, ook bij een recept voor meer koppen. Of dat moet verschillen, is nog niet besproken.
- **Echte iPhone.** De schets is alleen getest in Chromium.

## Gemeten in de schets

- Telefoon, laag telefoonscherm, Safari-formaat en iPad: geen fouten, geen meldingen van axe op Vandaag en in de timer, en beide passen op één scherm.
- Contrast: minstens 9 op Vandaag en in de timer.
- Tekenen in de timer, met een viermaal vertraagde processor: 17 ms per beeld, ook bij de traagste 5 %.
- De V60 is door de Chemex niet veranderd: vier schermen vergeleken, geen enkel verschil.

## Bestanden

- `lagen/chemex-*.webp`: eigen 3D-renders, geen foto's van anderen. `e` nat filter en lege buik, `f` vol, `m` buik voor 42 % gevuld (voor het oppervlak), `d` droog filter, `v` veters. De ketel is `lagen/v60-k.webp`.
- `lagen/chemex-maten.json`: waar het water, de koffie, de tuit en de bovenkant van het filter (`top`) zitten, als breuk van het beeld.
- `bron/`: gedeeld met de V60. Renders maken gaat bijvoorbeeld met `python zet3d.py set+chemex f 40 56 lagen`.

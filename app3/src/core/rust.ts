// Leeftijd van de koffie na branding: informatie bij de zak, met bron (review 6 dec 2026, stap 5). Geen regel: de app past het
// recept hier niet op aan. Tot 6 dec 2026 stond hier een vuistregel zonder bron (vijf fases, met onder meer "proeft vaak scherp"
// en "een tikje fijner malen kan helpen"); die is vervangen door wat de bronnen hieronder zeggen. Zuiver.

export interface RestView { readonly label: string; readonly hint: string }

/** Tot zoveel dagen na branding geldt koffie volgens de SCA als vers ("within about three weeks of roasting"). */
export const FRESH_DAYS = 21;

/** De bronnen, met wat ze zeggen (in het Nederlands, zonder meer te beweren dan er staat). */
export const AGE_SOURCES: ReadonlyArray<{ readonly label: string; readonly url: string; readonly says: string }> = [
  {
    label: 'SCA, “Coffee Decoded: What is ‘freshly roasted’ coffee?”',
    url: 'https://sca.coffee/sca-news/coffee-decoded-9-fresh-coffee',
    says: 'Hele bonen gelden tot ongeveer drie weken na branding als vers. Het ontgassen gaat de eerste 20 dagen snel en daarna veel langzamer; in die weken verliest de koffie snel aroma. Verse koffie bloeit sterker bij filterkoffie.'
  },
  {
    label: 'Smrke e.a. (2022), Food Packaging and Shelf Life 33',
    url: 'https://doi.org/10.1016/j.fpsl.2022.100893',
    says: 'Hele bonen ontgassen ongeveer een maand. Na het openen van de zak gaat de versheid sneller achteruit. Een zak met schroefdop hield het aroma het best vast; een clip, plakband of een bewaarbus deden het slechter.'
  },
  {
    label: 'Glöss e.a. (2014), Chimia 68(3)',
    url: 'https://doi.org/10.2533/chimia.2014.179',
    says: 'Verpakking met een aluminiumlaag beschermt het aroma beter; het verschil is na twee weken al te zien.'
  }
];

/** Vers (tot ongeveer drie weken na branding) of daarna. Null zonder branddatum of bij een datum in de toekomst. */
export function restView(days: number | null): RestView | null {
  if (days === null || days < 0) return null;
  if (days <= FRESH_DAYS) {
    return { label: 'Vers', hint: 'Volgens de SCA geldt koffie tot ongeveer drie weken na branding als vers. In die weken ontgast hij nog snel; verse koffie bloeit sterker.' };
  }
  return { label: 'Na 3 weken', hint: 'Volgens de SCA geldt koffie tot ongeveer drie weken na branding als vers. Daarna gaat het aroma verder achteruit, sneller in een geopende zak die niet goed sluit.' };
}

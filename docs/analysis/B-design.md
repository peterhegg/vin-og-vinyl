# B – Design, farger og brukervennlighet

Analyse av «Vin og vinyl» slik appen er live (https://peterhegg.github.io/vin-og-vinyl/), 20.12.2026.
Ingen app-kode er endret. Rapporten slutter med et designbrief som mockup-økten kan bruke direkte.

**Metode**

- Live-appen kjørt i innebygd Chromium med Android-emulering: **360 × 800 CSS-px, DPR 2, Pixel 8-UA**. 360 px er den smale enden av dagens Android-telefoner; alt som får plass her får plass på 393–412 px.
- Testdata (5 viner, 4 plater, id-prefiks `B-`) lagt rett i IndexedDB og slettet etterpå.
- Mål (posisjon, størrelse) er lest med `getBoundingClientRect()`. Kontraster er regnet med WCAG 2.1-formelen fra token-verdiene i `src/styles/index.css`; gjennomsiktige farger er lagt over bakgrunnen de står på før utregning.
- Brukt: `design:design-critique`, `design:accessibility-review` (WCAG 2.1 AA), `design:ux-copy`.

**Ikke dekket:** ekte Android-enhet, TalkBack, sollys/gjenskinn, 200 % zoom. Offline-banneret, skannerlaget og krasjskjermen (`ErrorBoundary`) er vurdert fra koden, ikke sett på skjerm. Søk mot Vinmonopolet/Discogs feiler live, så resultatlistene er vurdert fra koden.

---

## 1. Kort konklusjon

Appen er ryddig bygget og har én tydelig stemning, men stemningen jobber mot de fire målene.

1. **Listen får under halve skjermen.** Første vinkort starter 350 px ned (44 % av 800). Med «Flere filtre» åpen: 526 px (66 %).
2. **Vurdering og notat krever 5 trykk og tre rulleetapper** fordi alt må gjennom det fulle skjemaet. «Lagre» ligger alltid nederst (1,8–3,2 skjermhøyder ned).
3. **Uttrykket er mørkt-på-mørkt.** Tekst har god kontrast (5–16:1), men flater skiller seg fra bakgrunnen med bare 1,09–1,25:1, og vin og vinyl skiller seg fra hverandre med 1,16:1 (aksent) og 1,01:1 (flate). Man ser ikke hvilken samling man står i uten å lese.
4. **Vurderingen leses kun på farge.** Fylt og tom kork har samme form og 1,6–1,9:1 i forskjell. Tallet vises ikke.
5. **Ønskeliste-status mangler på vin** – både på kortet og i detaljvisningen.

Det som fungerer og bør beholdes: token-strukturen med samlingsbytte, 48 px trykkflater nesten overalt, egne strekikoner, gode feiltekster, sletting med tydelige knappetekster, `aria`-navn på alle kontroller.

---

## 2. Skjerm for skjerm (360 × 800)

Alvorlighet: 🔴 hindrer et av målene · 🟡 merkbar friksjon · 🟢 finpuss.

### 2.1 Liste – vin

| Element | y-posisjon | Høyde |
|---|---|---|
| Segment Vin/Vinyl | 20 | 52 |
| Tellelinje «5 viner · 4 plater» | 80 | 20 |
| Søkefelt | 116 | 48 |
| Status + sortering | 172 | 49 |
| Type | 229 | 49 |
| «Flere filtre» | 286 | 48 |
| **Første kort** | **350** | 89 |
| Bunn-nav | 745 | 55 |

- Synlig listeflate: 395 px (49 %). **4 hele kort** per skjerm.
- Søk + filtre alene: 218 px (27 %). Segment + tellelinje: 116 px (14,5 %). Til sammen 44 % før første kort.
- Med «Flere filtre» åpen: første kort på 526 px (66 %), 2 kort synlige.

| Funn | Alv. | Tiltak |
|---|---|---|
| Fire faste filterkontroller står alltid åpne og skyver listen ned til 44 % | 🔴 | Én rad: søk + filterknapp. Filtre i bunnark. Aktive filtre som små merker under søket |
| Ønskeliste-vin har ingen markering (vinyl har «ØNSKE»-merke) | 🔴 | Samme statusmerke på begge korttyper |
| Navn står på én linje med ellipse, og årgang er limt bakerst i navnet. «Riesling Kabinett Wehlener Sonne…» mister årgangen | 🔴 | Navn over to linjer. Årgang som eget felt utenfor avkortingen |
| Vurdering vises som 10 korker à 14 px. Må telles, og fylt/tom skilles bare på farge (1,6–1,9:1) | 🔴 | Tall + ett symbol («8/10»), eller 5 større symboler med halvtrinn |
| Kortflate mot bakgrunn 1,09–1,25:1, kortkant 1,24:1. Kortene flyter sammen | 🟡 | Tydeligere flatetrinn eller synlig kant |
| Vin uten metadata viser «—» som metalinje | 🟢 | Skjul linjen |
| «2 stk» sier ikke hva | 🟢 | «2 flasker» |
| Tellelinjen bruker 20 px + luft på noe som ikke endrer seg mens man blar | 🟢 | Flytt tallet inn i segmentknappene («Vin 5») |
| Pris vises ikke på kortet – nyttig i butikk | 🟡 | Valgfri metalinje: pris |

### 2.2 Liste – vinyl

- Første kort på 293 px (37 %). Kort 109 px. **3 hele kort** per skjerm.
- Omslag 56 × 56 px. Plater kjennes igjen på omslaget; her er det en frimerkestor rute.

| Funn | Alv. | Tiltak |
|---|---|---|
| 3 plater per skjerm er lite for en samling man blar i | 🟡 | Rutenett med store omslag (2–3 kolonner) som alternativ visning, eller tettere rader |
| Fylt plate vs. tom ring skilles på form (bra), men 10 symboler à 14 px må fortsatt telles | 🟡 | Tall + symbol |
| «NM»/«VG+» står alene nederst til høyre uten forklaring | 🟢 | Greit for samlere; behold, men gi samme stil som andre merker |

### 2.3 Detalj

- Vin: 1255 px høy (1,6 skjermer). «Rediger» på y = 1112 → må rulle 360 px.
- Plate: 1404 px (1,8 skjermer). Omslag 320 px. «Rediger» på y = 1260 → må rulle 508 px.

| Funn | Alv. | Tiltak |
|---|---|---|
| Vurdering og notat kan ikke endres her. Må via «Rediger» nederst | 🔴 | Vurdering trykkbar direkte. Notat med «Rediger notat» på stedet |
| Vin-detalj viser ikke status (Smakt/Ønskeliste) og kan ikke bytte den. Plate-detalj har segment for det | 🔴 | Samme statusbryter på begge |
| «Rediger» og «Slett» ligger nederst, 8 px fra hverandre | 🟡 | Fast handlingslinje nederst eller ikon øverst. Slett i meny, ikke ved siden av primærknappen |
| Slettebekreftelse: «Rediger» forblir størst og gyllen mens man bekrefter sletting. Knappene bryter til to rader | 🟡 | Bekreft i bunnark/dialog med bare «Behold» og «Slett for godt» |
| Datoer vises som `2026-12-19`, volum som `0.75 l` | 🟢 | `19.12.2026`, `0,75 l` |
| Lenke «Se utgivelsen på Discogs →» er 170 × 19 px | 🟢 | Egen rad/knapp med 48 px høyde |
| Skjermen har `<h2>` som eneste overskrift, ingen `<h1>` | 🟢 | Navnet som `<h1>` |
| Vurdering i lesemodus viser ikke tallet | 🟡 | «8 av 10» som tekst ved siden av |

### 2.4 Legg til

- Tittel på y = 88, søkerad på 134, «Legg til manuelt» på 206. Resten av skjermen (491 px) er tom.
- Søkefelt 201 px bredt. Kamera 53 × 48. «Søk» 62 × 48 og stikker **4 px ut** over høyremargen (slutter på x = 348, margen er 344).
- Fokus lander på overskriften, ikke i søkefeltet → ett ekstra trykk før man kan skrive.

| Funn | Alv. | Tiltak |
|---|---|---|
| Søkefeltet får ikke fokus, tastaturet må hentes med et trykk | 🟡 | Fokus i feltet når skjermen åpnes |
| Kameraknappen er en emoji (📷) – annet uttrykk enn resten, tegnes ulikt per Android-versjon | 🟡 | Strekikon fra `Glyph.jsx` + tekst «Skann» |
| Strekkode er den raskeste veien, men er den minste knappen | 🟡 | Skann som stor, likeverdig knapp |
| Når søket feiler og man velger «Legg til manuelt», blir det man skrev ikke med til skjemaet | 🔴 | Ta med søketeksten som navn / artist |
| «Søk» deaktivert = 45 % gjennomsiktig, 2,5:1 mot bakgrunn. Ser ut som en feil | 🟢 | La knappen være aktiv, eller søk mens man skriver |
| Nettleserens blå × i søkefeltet bryter med paletten | 🟢 | Egen tøm-knapp eller skjul standarden |
| 61 % av skjermen er tom | 🟢 | Bruk plassen: «Sist lagt til», eller skann/søk/manuelt som tre store valg |

### 2.5 Skjema

| Skjema | Høyde | Skjermer | Kontroller | «Lagre» y | Vurdering y |
|---|---|---|---|---|---|
| Ny vin | 1675 | 2,1 | 20 + vurdering + bilde | 1531 | 804 |
| Ny plate («Flere detaljer» lukket) | 1411 | 1,8 | 9 + merker + vurdering + bilde | 1267 | 934 |
| Rediger plate («Flere detaljer» åpen) | 2538 | 3,2 | 23 + merker + vurdering + bilde | 2394 | 1272 |

| Funn | Alv. | Tiltak |
|---|---|---|
| «Lagre» er alltid nederst. Ny vin: 779 px rulling for å lagre bare et navn | 🔴 | «Lagre» fast nederst på skjermen |
| Vin-skjemaet viser alle 20 felt med en gang. Plate-skjemaet skjuler de sjeldne | 🔴 | Samme prinsipp for vin: navn, årgang, type, status, vurdering, notat, bilde først. Resten under «Flere detaljer» |
| Det personlige (vurdering, notat) ligger under katalogfeltene, utenfor første skjerm | 🔴 | Flytt opp, rett under navn |
| Vurdering: 10 knapper à 44 px brytes til 6 + 4 over to rader | 🟡 | Skala som får plass på én rad (5 med halvtrinn, eller glidebryter med tall) |
| Trykk på aktiv verdi nullstiller vurderingen – ingen synlig «fjern» | 🟢 | Egen «Fjern vurdering» |
| Etiketter på 12 px VERSALER brytes i tre kolonner («ANTALL FLASKER», «DRIKK INNEN (ÅR)»), og feltene havner 18 px ute av linje | 🟡 | To kolonner maks på 360 px, eller kortere etiketter |
| Obligatoriske felt (Navn; Artist, Tittel) er ikke merket. Feil vises i nettleserens hvite standardboble («Vennligst fyll ut dette feltet.») | 🟡 | Merk feltene. Egen feiltekst under feltet |
| Ingen tilbakeknapp øverst. «Avbryt» finnes bare helt nederst | 🟡 | Lukk/tilbake øverst til venstre |
| Aktivt felt vises nesten ikke: ringen er slått av (`outline: none`), kantfargen endres 1,2:1 | 🟡 | 2 px ring i aksentfarge |
| «Ta bilde» og «Velg fra galleri» bruker emoji (📷 🖼️) | 🟡 | Strekikoner |
| «Vil ha igjen» er avkrysningsboks i skjemaet, stjerneknapp i detalj, ★ på kort | 🟢 | Én form overalt |
| Fritekstfelt for land, region, drue, produsent uten forslag fra egne data | 🟡 | Forslag fra verdier som alt finnes i samlingen |

### 2.6 Innstillinger

- Én skjerm (800 px), to knapper à 328 × 48: «Last ned sikkerhetskopi», «Velg fil og importer».

| Funn | Alv. | Tiltak |
|---|---|---|
| Skjermen heter «Innstillinger», men har ingen innstillinger – bare sikkerhetskopi | 🟢 | Kall fanen «Mer» eller «Data», eller legg til faktiske valg (tema, standard samling, visning) |
| «EKSPORTER» / «IMPORTER» er `<label>` uten tilhørende felt | 🟢 | `<h2>` |
| Ingen dato for siste sikkerhetskopi. Alt ligger kun på enheten | 🟡 | Vis «Sist kopiert: …» og en mild påminnelse |
| «coverbilder» her, «Omslagsbilde» i skjemaet | 🟢 | «omslagsbilder» |
| Ingen versjon / om-tekst | 🟢 | Versjon og lenke nederst |

### 2.7 Tom tilstand

| Tilstand | Tekst i dag | Funn |
|---|---|---|
| Tom vinsamling | «Kjelleren er tom. Gå til «Legg til» for å registrere den første vinen.» | 🟡 Ber brukeren finne en fane i stedet for å gi en knapp. Filterkontrollene (218 px) vises selv om det ikke finnes noe å filtrere |
| Tom platesamling | «Ingen plater ennå. Gå til «Legg til» for å registrere den første.» | 🟡 Samme |
| Ingen treff på filter | «Ingen viner passer filtrene du har satt.» + «Nullstill filtre» | ✅ Bra: sier hva, gir vei ut |
| Tom eksport | «Ingenting å eksportere ennå. Legg til en vin eller plate først.» | ✅ |

### 2.8 Feil

| Tilstand | Tekst i dag | Funn |
|---|---|---|
| Søk feiler (sett live) | «Fikk ikke kontakt med Vinmonopolet. Prøv igjen om litt, eller legg til manuelt.» | Teksten er god. 🟡 Ingen «Prøv igjen»-knapp. 🔴 Søketeksten blir ikke med til manuelt skjema. Feiltekst 13,5 px, 5,2:1 |
| Søk ikke satt opp | «Vinmonopolet-søk er ikke satt opp ennå. Bruk «Legg til manuelt» i stedet.» | 🟢 «ikke satt opp» er utviklerspråk |
| Strekkode uten treff | «Fant ingen vin med den strekkoden. Legg til manuelt.» | ✅ |
| Uten nett (kode) | «Uten nett nå — du kan bla og redigere, men ikke søke» | ✅ Sier hva som virker. 4,8:1 |
| Tomt påkrevd felt | Nettleserens boble | 🟡 Se 2.5 |
| Bilde kan ikke leses | «Klarte ikke å lese bildet. Prøv et annet, eller ta et nytt.» | ✅ |
| Import-feil | Seks ulike tekster, alle sier om noe ble endret | ✅ Forbilledlig |
| Krasj (kode) | «Noe gikk galt» + forklaring + «Last inn på nytt» | ✅ Beroliger om at data er trygge |
| Kamera nektet | «Fikk ikke tilgang til kamera. Sjekk tillatelser.» | 🟢 Si hvor: «… i nettleserens innstillinger for nettstedet» |

---

## 3. Målte kontraster

Krav: 4,5:1 for tekst, 3:1 for grafikk og kontrollkanter (WCAG 1.4.3 / 1.4.11).

### 3.1 Tekst

| Par | Forgrunn | Bakgrunn | Ratio | Krav | |
|---|---|---|---|---|---|
| Tekst på bakgrunn | `#F2E8D0` | `#1A0A0E` | 15,8 | 4,5 | ✅ |
| Tekst på burgunder / burgunder-2 | `#F2E8D0` | `#2C1018` / `#3D1A22` | 14,4 / 12,6 | 4,5 | ✅ |
| Tekst på grafitt / grafitt-2 | `#F2E8D0` | `#22161E` / `#2C2228` | 14,3 / 12,6 | 4,5 | ✅ |
| Dempet tekst på bakgrunn | `#A89080` | `#1A0A0E` | 6,4 | 4,5 | ✅ |
| Dempet tekst på burgunder / burgunder-2 | `#A89080` | `#2C1018` / `#3D1A22` | 5,8 / 5,1 | 4,5 | ✅ |
| Dempet tekst på grafitt / grafitt-2 | `#A89080` | `#22161E` / `#2C2228` | 5,8 / 5,1 | 4,5 | ✅ |
| **Plassholder (70 %) i felt, vin** | `#836A61` | `#2C1018` | **3,5** | 4,5 | ❌ |
| **Plassholder (70 %) i felt, vinyl** | `#806B63` | `#22161E` | **3,5** | 4,5 | ❌ |
| Gull på bakgrunn / burgunder / burgunder-2 | `#C9A84C` | – | 8,4 / 7,7 / 6,7 | 4,5 | ✅ |
| Messing på bakgrunn / grafitt / grafitt-2 | `#C8955A` | – | 7,2 / 6,6 / 5,8 | 4,5 | ✅ |
| Knappetekst på gull (topp / midt / bunn) | `#241009` | `#D4B45C` / `#C9A84C` / `#B3933F` | 9,1 / 8,0 / 6,2 | 4,5 | ✅ |
| Knappetekst på messing (topp / midt / bunn) | `#241009` | `#D8A86C` / `#C8955A` / `#A97A45` | 8,4 / 6,9 / 4,8 | 4,5 | ✅ |
| Feiltekst på bakgrunn / burgunder / grafitt | `#C96A4F` | – | 5,2 / 4,7 / 4,7 | 4,5 | ✅ (knapt) |
| Offline-banner | `#2B0F06` | `#C96A4F` | 4,8 | 4,5 | ✅ (knapt) |
| Suksesstekst | `#8CAF94` | `#1A0A0E` | 7,9 | 4,5 | ✅ |
| Deaktivert «Søk» (45 %) | `#1E0D0C` | `#69512A` | 2,5 | unntatt | – |

Tallene i `docs/THEME.md` stemmer med mine. Plassholderen er ikke nevnt der.

### 3.2 Grafikk, kanter og tilstander

| Par | Ratio | Krav | |
|---|---|---|---|
| Feltkant (48 %) mot bakgrunn / mot feltfyll | 4,3 / 4,2 | 3 | ✅ |
| Fokusring på knapper (gull) mot bakgrunn | 8,4 | 3 | ✅ |
| **Fokus på tekstfelt: ny kant mot gammel kant** | **1,2** | 3 | ❌ |
| **Aktiv kork, topp (`#8B4513`) mot burgunder / burgunder-2 / bakgrunn** | **2,5 / 2,2 / 2,7** | 3 | ❌ |
| **Fylt kork mot tom kork (topp / bunn)** | **1,6 / 1,9** | 3 (eneste signal) | ❌ |
| Fylt plate mot tom ring | 1,7 | – | ✅ skilles på form |
| Tom kork mot burgunder-2 / bakgrunn | 3,5 / 4,3 | 3 | ✅ |
| **Aktiv fane (gull) mot inaktiv (dempet)** | **1,3** | 3 (eneste signal) | ❌ |
| **Format-merke på: kant mot av-kant / fyll mot av-fyll** | **1,0 / 1,2** | – | ⚠️ bare tekstlysheten skiller |
| Merke-kant (messing-soft) på grafitt-2 | 3,4 | 3 | ✅ |
| Ikon i miniatyr (gull 75 %) på burgunder-2 | 4,4 | 3 | ✅ |
| Kortflate mot bakgrunn (burgunder / burgunder-2 / grafitt) | 1,09 / 1,25 / 1,10 | ikke krav | ⚠️ svak adskillelse |
| Kortkant (10 %) mot bakgrunn | 1,24 | ikke krav | ⚠️ |
| **Gull mot messing (vin- vs. vinyl-aksent)** | **1,16** | – | ⚠️ 12° forskjell i fargetone |
| **Burgunder mot grafitt (vin- vs. vinyl-flate)** | **1,01** | – | ⚠️ i praksis lik |
| `theme-color` `#6B2737` mot app-bakgrunn | 1,8 | – | ⚠️ statuslinjen blir et lysere bånd |

---

## 4. Trykkflater

Krav: 24 × 24 px (WCAG 2.2 AA), 44 × 44 (WCAG 2.1 AAA). Android anbefaler 48 × 48 dp.

| Element | Størrelse (px) | 44 | 48 |
|---|---|---|---|
| Segmentknapper | 159 × 44 | ✅ | ❌ |
| Søkefelt / nedtrekk | 328 × 48 / 138–328 × 49 | ✅ | ✅ |
| «Flere filtre» | 105 × 48 | ✅ | ✅ |
| Listekort (hele kortet) | 328 × 89 / 109 | ✅ | ✅ |
| Bunn-nav-knapper | 120 × 54 | ✅ | ✅ |
| «← Tilbake» | 78 × 48 | ✅ | ✅ |
| «Vil ha igjen» | 136 × 48 | ✅ | ✅ |
| «Rediger» / «Slett» | 250 × 48 / 70 × 48 (8 px mellom) | ✅ | ✅ |
| Vurderingsknapper | 44 × 44, 4 px mellom, symbol 20 px | ✅ | ❌ |
| Format-merker | 44–102 × 44, 6 px mellom | ✅ | ❌ |
| Avkrysning «Vil ha igjen» | boks 20 × 20, trykkflate 158 × 50 | ✅ | ✅ |
| Kamera / «Søk» | 53 × 48 / 62 × 48 | ✅ | ✅ |
| «Lagre» / «Avbryt» | 200 × 48 / 120 × 48 | ✅ | ✅ |
| **Tekstlenker (Discogs, Vinmonopolet)** | **170 × 19–20** | ❌ | ❌ |
| **Nettleserens × i søkefelt** | ca. 16 × 16 | ❌ | ❌ |

Størrelsene er gode. Problemet er **plassering**: søkefeltet (y = 116) og segmentet (y = 20) ligger øverst, utenfor tommelens rekkevidde ved enhåndsbruk, mens «Lagre» og «Rediger» ligger under bretten.

---

## 5. Tilgjengelighet – WCAG 2.1 AA

**Funn: 16 · Kritisk: 0 · Større: 5 · Mindre: 11**

### Oppfattbar

| # | Funn | Kriterium | Alv. | Tiltak |
|---|---|---|---|---|
| 1 | Vurdering: fylt/tom kork skilles bare på farge (1,6–1,9:1). Aktiv kork 2,2–2,7:1 mot flaten. Tallet vises ikke som tekst | 1.4.1, 1.4.11 | 🟡 Større | Vis tallet. Ulik form på fylt/tom |
| 2 | Plassholdertekst 3,5:1, og den er eneste synlige etikett på søk og fem filterfelt | 1.4.3, 3.3.2 | 🟡 Større | ≥ 4,5:1. Synlige etiketter på filtre |
| 3 | Aktiv fane i bunn-nav vises bare med farge (1,3:1 mot inaktiv) | 1.4.1 | 🟡 Større | Indikator, fylt ikon eller halvfet tekst |
| 4 | Format-merker: på/av skilles bare på tekstlyshet | 1.4.1 | 🟢 Mindre | Hake eller fylt bakgrunn |
| 5 | Ønskeliste-status for vin vises ikke noe sted utenfor skjemaet | 1.3.1 | 🟡 Større | Merke på kort og i detalj |
| 6 | Detaljskjerm uten `<h1>` | 1.3.1 | 🟢 Mindre | Navn som `<h1>` |
| 7 | `<label>` uten felt (Eksporter, Importer, bilde-etikett, vurderingsetikett) | 1.3.1 | 🟢 Mindre | `<h2>` / `aria-labelledby` |
| 8 | Alle størrelser i px; 11–13,5 px på merker, etiketter og metatekst | 1.4.4 | 🟢 Mindre | `rem`. Minst 14 px på metatekst |

### Betjenbar

| # | Funn | Kriterium | Alv. | Tiltak |
|---|---|---|---|---|
| 9 | Tekstfelt og nedtrekk har `outline: none`. Fokus vises som kantfarge 1,2:1 fra ufokusert | 2.4.7, 1.4.11 | 🟡 Større | Synlig 2 px ring |
| 10 | Etter «Slett» byttes knappen ut; fokus kan falle til `<body>` | 2.4.3 | 🟢 Mindre | Flytt fokus til «Behold» |
| 11 | Vurdering er `radio` som kan «avkrysses» ved nytt trykk | 4.1.2 | 🟢 Mindre | Egen nullstill-knapp |
| 12 | Tekstlenker 19–20 px høye | 2.5.8 (2.2) | 🟢 Mindre | 48 px rad |

### Forståelig

| # | Funn | Kriterium | Alv. | Tiltak |
|---|---|---|---|---|
| 13 | Påkrevde felt er ikke merket | 3.3.2 | 🟢 Mindre | «(må fylles ut)» |
| 14 | Feil på påkrevd felt vises bare i nettleserens boble | 3.3.1 | 🟢 Mindre | Tekst under feltet |
| 15 | Datoer og desimaltall i ikke-norsk format | 3.1 | 🟢 Mindre | `toLocaleDateString("nb-NO")`, komma |
| 16 | `lang="no"` | 3.1.1 | 🟢 Mindre | `nb` |

### Robust – i orden

Alle knapper har navn, alle felt har etikett eller `aria-label`, bilder har `alt`, `main` og `nav` finnes, segment og vurdering følger `radiogroup`-mønsteret med piltaster, skannerlaget fanger fokus og lukkes med Escape, `prefers-reduced-motion` respekteres, zoom er ikke sperret.

---

## 6. Flyt for de fire målene

Trykk er talt fra appen er åpen på vin-listen. Tasting er ikke talt. «Rull» = må rulle for å nå neste trykk.

### Mål 1 – Rask registrering

| Vei | Trykk | Rulling | Merknad |
|---|---|---|---|
| Vin, søk | Legg til → felt → Søk → treff → Lagre = **5** | 779 px | Søket fyller bare navnet. Alt annet tastes |
| Vin, strekkode | Legg til → 📷 → treff → Lagre = **4** | 779 px | Raskest. Gir trolig også bare navn (ikke verifisert – søket er nede) |
| Vin, manuelt | Legg til → Legg til manuelt → Navn → Lagre = **4** | 779 px | |
| Plate, søk | Vinyl → Legg til → felt → Søk → treff → Lagre = **6** | opptil ca. 1640 px | Skjemaet åpner med «Flere detaljer» utbrettet (målt 3,2 skjermer i redigering) |
| + vurdering | +1 | | Under første skjerm i alle skjemaer |
| + notat | +1 | | |
| **I dag (søk feiler)** | 3–4 trykk til feilmelding, så «Legg til manuelt» og **skriv navnet på nytt** | | |

Mål for nytt design: **3 trykk** (Legg til → skann/velg treff → Lagre) uten rulling.

### Mål 2 – Oversikt

| Oppgave | Trykk | Merknad |
|---|---|---|
| Se samlingen | 0 | 4 viner / 3 plater per skjerm |
| Antall | 0 | Tellelinjen |
| Bare ønskeliste | 2 (nedtrekk → valg) | Vin-kort viser ikke statusen etterpå |
| Sortere | 2 | |
| «Vil ha igjen» | 2 (Flere filtre → boks) | Listen skyves til 66 % |
| Antall flasker totalt, verdi, fordeling på land/sjanger | finnes ikke | Dataene ligger der (antall, pris, antatt verdi) |

### Mål 3 – Oppslag i butikk («har jeg denne? hva syntes jeg?»)

| Steg | Trykk |
|---|---|
| Trykk søkefelt (øverst, y = 116) | 1 |
| Skriv 3–4 bokstaver – listen filtreres mens man skriver | 0 |
| Vurdering sees på kortet. Notat: åpne kortet | +1 |
| Gjelder det en plate: bytt segment først | +1 |

Friksjon: søket er øverst (to hender), det søker i én samling om gangen, strekkoden kan ikke brukes til å slå opp i egen samling, ønskeliste vises ikke på vin, pris vises ikke, og ingenting varsler om man legger til noe man alt har.

Mål: **1 trykk + tasting**, eller **1 trykk + skann**.

### Mål 4 – Vurdering og notater (på noe som alt er registrert)

| Steg | Trykk | Rull |
|---|---|---|
| Åpne kortet | 1 | |
| «Rediger» | 2 | 360 px (vin) / 508 px (plate) |
| Trykk kork/plate | 3 | ca. 100 px (vin) / 560 px (plate) |
| Trykk notatfelt | 4 | |
| «Lagre» | 5 | videre ca. 680 px (vin) / 1080 px (plate) |

**5 trykk, tre rulleetapper.** «Vil ha igjen» (vin) og status (plate) tar 2 trykk fordi de ligger i detaljvisningen – det er mønsteret vurdering og notat også bør følge. Mål: **2 trykk** for vurdering, **3** med notat.

---

## 7. Tekst (UX-tekst)

Tonen er gjennomgående god: korte setninger, sier hva som skjedde og hva man kan gjøre, ingen skyld på brukeren. Feiltekstene for import er de beste i appen. Funnene under handler mest om **konsekvens**.

| # | I dag | Problem | Forslag |
|---|---|---|---|
| 1 | «Nyest tilsatt» (vin) / «Nyest lagt til» (vinyl) | «Tilsatt» betyr ansatt eller blandet i | «Sist lagt til» begge steder |
| 2 | «Mine korkpoeng» · «Høyest poengsum» · «Min vurdering» · «Høyest vurdert» | Fire ord for samme ting | «Vurdering» / «Høyest vurdert» |
| 3 | «Subregion» (detalj) / «Underregion» (skjema) | To ord | «Underområde» eller «Underregion» begge steder |
| 4 | «Plate» / «Omslag» (detalj) – «Platetilstand» / «Omslagstilstand» (skjema) | «Plate: Near Mint» er uklart | «Platetilstand» / «Omslagstilstand» |
| 5 | «Kjøpt hos» (vin) / «Kjøpssted» (vinyl) | To ord | «Kjøpt hos» |
| 6 | «Matpar» | Uvanlig norsk | «Passer til» |
| 7 | «Pressenotat» | Leses som pressemelding | «Om pressingen» |
| 8 | «Druer (kommaseparert)» | Teknisk | «Druer» + hjelpetekst «Skill med komma» |
| 9 | «Ønske» (merke) · «Ønskeliste» (bryter) · «På ønskelista» (skjermleser) | Tre former | «Ønskeliste» overalt |
| 10 | «plata», «fila», «ønskelista» ved siden av «kjelleren», «samlingen», «sikkerhetskopien» | Blandet a- og en-form | Velg én |
| 11 | «coverbilder» / «Omslagsbilde» | To ord | «omslagsbilder» |
| 12 | «Kjelleren er tom. Gå til «Legg til» for å registrere den første vinen.» | Instruks i stedet for knapp | «Ingen viner ennå.» + knapp «Legg til vin» |
| 13 | «Velg en vin for å fylle inn navnet. Vinmonopolet gir bare navnet — produsent, pris, druer og resten fyller du inn selv, gjerne med produktsiden åpen ved siden av.» | 31 ord | «Søket fyller bare inn navnet. Resten skriver du selv.» |
| 14 | «…-søk er ikke satt opp ennå.» | Utviklerspråk | «Søket er ikke tilgjengelig nå. Legg til manuelt.» |
| 15 | «Vennligst fyll ut dette feltet.» (nettleser) | Ikke appens stemme | «Skriv inn navnet på vinen.» / «Skriv inn artist.» |
| 16 | «2 stk» | Hva? | «2 flasker» |
| 17 | «Innstillinger» | Inneholder bare sikkerhetskopi | «Mer», eller overskriftene «Sikkerhetskopi» / «Gjenopprett» |
| 18 | «Velg fil og importer» | Greit, men «importer» er teknisk | «Gjenopprett fra fil» |
| 19 | «Samling» (fane) · «Søk i kjelleren…» · «Søk i samlingen…» | Tre navn på listen | Behold «kjelleren» bare hvis metaforen overlever nytt design |
| 20 | «Eier» (platestatus) | Verb blant substantiv («Smakt», «Ønskeliste») | «I samlingen» / «Har» |

Behold som de er: sletteteksten («Sletter «X» for godt. Dette kan ikke angres.» + «Behold vinen» / «Slett for godt»), offline-banneret, import-feilene, krasjskjermen.

---

## 8. Passer uttrykket målet?

**Delvis.** Temaet «Kjeller og grafitt» er gjennomført og har karakter, men det er laget for stemning, og målene handler om tempo.

| Mål | Hva uttrykket gjør | Dom |
|---|---|---|
| Rask registrering | Seremonielt: serif-kursiv, gradienter, luft. Skjemaet er langt og likevektet | Motarbeider |
| Oversikt | Mørkt-på-mørkt (flater 1,1–1,25:1), små miniatyrer, 3–4 rader per skjerm | Motarbeider |
| Oppslag i butikk | Lav lysstyrke er tungt å lese i sterkt butikklys. Navn i tynn kursiv, avkortet | Motarbeider |
| Vurdering og notater | Kork- og platesymbolene er en fin idé, men små og fargeavhengige | Halvveis |

Fem konkrete svakheter i selve uttrykket:

1. **To samlinger som ser like ut.** Gull → messing er 12° i fargetone og 1,16:1 i lyshet. Burgunder → grafitt er 1,01:1. `THEME.md` beskriver luminanslikheten som poenget; i bruk betyr det at byttet nesten ikke synes.
2. **Gull brukes til alt:** merkevare, aktiv fane, lenker, primærknapp, vurdering, stjerne, ikoner, tall. Når alt er aksent, peker aksenten ikke på noe.
3. **Navnefonten er vakker, men treg.** Cormorant Garamond kursiv har lav x-høyde og hårstreker. På 17,5 px i én linje med ellipse er den det vanskeligste å lese på skjermen – og den brukes på det viktigste.
4. **Innholdet får ikke bære designet.** Etiketter og plateomslag er det mest gjenkjennelige og fargerike i appen, og vises i 56 px.
5. **Stilbrudd:** emoji i tre knapper, nettleserens blå × og hvite valideringsboble, statuslinje i en annen burgunder enn appen.

Det som er verdt å ta med videre: ideen om **to materialer i én app**, egne vurderingssymboler (kork / plate), strekikonene, og den rolige tonen i teksten.

---

## 9. Rangerte tiltak

Rangert etter virkning på de fire målene, deretter innsats. De fleste hører hjemme i ny design; de merket ⚡ kan gjøres uavhengig.

| # | Tiltak | Mål | Virkning |
|---|---|---|---|
| 1 | **Krymp listehodet:** søk + filterknapp på én rad, filtre i bunnark | 2, 3 | Første kort fra 350 px til ca. 150 px. 4 → 6 kort |
| 2 | **Vurdering og notat direkte i detaljvisningen** | 4 | 5 trykk → 2–3, ingen rulling |
| 3 | **Fast «Lagre» + kort skjema først** (resten under «Flere detaljer», også for vin). Vurdering og notat øverst | 1, 4 | 779 px rulling → 0 |
| 4 | **Vis og bytt ønskeliste-status på vin** (kort + detalj) ⚡ | 2, 3 | Paritet med vinyl |
| 5 | **Butikkoppslag:** søk nederst/innen rekkevidde, på tvers av begge samlinger, skann for å slå opp, varsel om duplikat | 3 | 2–3 trykk → 1 |
| 6 | **Ta med søketeksten til manuelt skjema** ⚡ | 1 | Fjerner dobbel tasting når søk feiler |
| 7 | **Vurdering med tall + form**, ikke bare farge | 2, 3, 4 | Lesbar på et blikk. Løser WCAG 1.4.1 |
| 8 | **Lesbar navnetypografi:** to linjer, årgang for seg | 2, 3 | Hele navnet synlig |
| 9 | **Tydelig forskjell på vin og vinyl** (fargetone + form) | 2 | Vet hvor man er uten å lese |
| 10 | **Større omslag/etiketter**, rutenett for vinyl | 2 | Gjenkjenning på bilde |
| 11 | **Synlig fokus på felt, plassholder ≥ 4,5:1, synlige filteretiketter** ⚡ | – | WCAG 2.4.7, 1.4.3 |
| 12 | **Aktiv fane med mer enn farge** ⚡ | – | WCAG 1.4.1 |
| 13 | **Bytt emoji mot strekikoner** ⚡ | – | Ett uttrykk |
| 14 | **Rett tekstene i kap. 7** (særlig 1, 2, 9, 12) ⚡ | – | Konsekvens |
| 15 | **Tom tilstand med knapp**, skjul filtre når samlingen er tom ⚡ | 1 | Første gangs bruk |
| 16 | **Norske formater** på dato og desimaltall ⚡ | – | |
| 17 | **Slett bort fra «Rediger»**, bekreft i eget ark | – | Færre feiltrykk |
| 18 | **Merk påkrevde felt, egne feiltekster** ⚡ | 1 | |
| 19 | **Småfeil:** «Søk» 4 px utenfor margen, etiketter som bryter i tre kolonner, `theme-color` lik bakgrunnen, `lang="nb"` ⚡ | – | |
| 20 | **Innstillinger:** riktig navn, sist kopiert-dato, versjon | – | |
| 21 | **Nøkkeltall** (flasker, verdi, fordeling) | 2 | Nytt, lav prioritet |

---

## 10. Designbrief for mockup-økten

### 10.1 Oppdrag

Tre HTML-mockups av samme app i tre retninger – **mørk, lys, fargerik** – slik at brukeren kan velge. Samme innhold og samme skjermer i alle tre, så bare uttrykket skiller dem.

### 10.2 Bruker og situasjon

Én person, egen samling, Android-telefon, appen installert som PWA. Fire situasjoner:

1. **Ved bordet / platespilleren:** registrere noe nytt på under 20 sekunder.
2. **I sofaen:** bla, få oversikt, se hva som står på ønskelisten.
3. **I butikken:** én hånd, sterkt lys, dårlig dekning. «Har jeg denne? Likte jeg den?»
4. **Etter et glass / en avspilling:** sette vurdering og skrive to linjer.

### 10.3 Krav som gjelder alle tre retninger

**Skjerm og plattform**

- Tegn for **360 × 800**. Skal tåle 412 × 915.
- Android-vaner: bunn-nav, bunnark for valg, systemets tilbakeknapp. Ingen iOS-mønstre.
- All tekst på norsk. Bruk forslagene i kap. 7.

**Tempo (målbare)**

| Krav | I dag | Mål |
|---|---|---|
| Første listeelement starter | 350 px (44 %) | ≤ 200 px (25 %) |
| Synlige elementer, vin-liste | 4 | ≥ 5 |
| Synlige elementer, vinyl | 3 | ≥ 5 rader eller ≥ 6 omslag |
| Registrere med treff/skann | 4–6 trykk + 780 px rull | ≤ 3 trykk, 0 rull |
| Sette vurdering på eksisterende | 5 trykk | ≤ 2 |
| Slå opp i butikk | 2–3 trykk, søk øverst | 1 trykk, innen tommelrekkevidde |
| «Lagre» | 1,8–3,2 skjermer ned | Alltid synlig |

**Lesbarhet**

- Tekst ≥ 4,5:1, brødtekst helst ≥ 7:1. Grafikk, kanter og tilstander ≥ 3:1.
- Flater skal skille seg fra bakgrunnen med synlig trinn eller kant (≥ 1,3:1 flate, eller kant ≥ 3:1).
- **Ingen tilstand på farge alene:** aktiv fane, valgt merke, fylt vurdering, status.
- Navn på vin/plate: rettstilt, god x-høyde, ≥ 16 px, opptil to linjer. Ingen kursiv på navn. Dekorativ skrift bare på skjermtitler.
- Minste tekst 12 px (kun merker). Metatekst ≥ 14 px.
- Kandidat for brukerflateskrift: **Atkinson Hyperlegible Next** (tegnet for å skille like bokstaver), ev. Inter. Hentes fra Google Fonts, som CSP-en alt tillater.

**Trykk**

- Trykkflater ≥ 48 × 48 px, ≥ 8 px mellom.
- Primærhandling i nederste 40 % av skjermen.
- Farlige handlinger (slett) aldri inntil primærknappen.

**Vin mot vinyl**

- Skal skilles på under ett sekund uten å lese: **tydelig ulik fargetone** (ikke 12° som i dag) **og** et formsignal (stående etikett mot kvadratisk omslag, glass mot plate).
- Én felles struktur. Bare aksent, ikon og bildeformat byttes.

**Innhold som alltid skal vises**

- Liste: navn, årgang (vin) / artist + tittel (plate), vurdering som **tall + symbol**, status (ønskeliste), «vil ha igjen», bilde.
- Detalj: bilde stort, vurdering og notat redigerbare på stedet, statusbryter, fakta under.

**Teknisk ramme (så valgt retning kan bygges uten omskriving)**

- Behold token-modellen: `--bg`, `--surface`, `--surface-2`, `--accent`, `--accent-soft`, `--accent-tint`, `--on-accent`, `--text`, `--text-soft`, `--danger`, `--success`, `--line`, `--field-border`, med bytte på `[data-collection="vinyl"]`.
- Ikoner: én strekfamilie (`Glyph.jsx`). Ingen emoji.
- Bevegelse ≤ 200 ms. Respekter `prefers-reduced-motion`.
- `theme-color` = bakgrunnsfargen.

### 10.4 Skjermer hver mockup skal vise

1. **Liste – vin:** 6+ elementer. Ett med langt navn (to linjer), ett uten bilde, ett på ønskeliste, ett «vil ha igjen», ett uten vurdering.
2. **Liste – vinyl:** samme variasjon.
3. **Filter-ark** åpent, med ett aktivt filter synlig i listen.
4. **Detalj** (vin eller plate) med vurdering og notat redigerbart.
5. **Legg til:** skann, søk, manuelt.
6. **Hurtigskjema** med fast «Lagre».
7. **Innstillinger / Mer.**
8. **Tom tilstand** med knapp.
9. **Feil:** søk feilet (med «Prøv igjen» og «Legg til manuelt»), offline-banner.
10. **Slettebekreftelse.**

Testinnhold: Barolo Bussia 2018 (Prunotto, 8/10, 2 flasker, vil ha igjen) · Riesling Kabinett Wehlener Sonnenuhr Grosse Lage 2021 (9/10) · Chablis Premier Cru Vaillons 2022 (ønskeliste) · Cava Brut Reserva (6/10) · Husets røde (ingen data) · Miles Davis – Kind of Blue (10/10, NM) · Radka Toneff & Steve Dobrogosz – Fairytales (8/10, VG+) · Talk Talk – Spirit of Eden (ønskeliste) · Motorpsycho – Timothy's Monster (3xLP, VG).

### 10.5 Tre retninger

Alle kontraster under er regnet ut. Fargene er startpunkt, ikke fasit.

#### A – Mørk: «Hi-fi»

Nøytral, nesten svart bakgrunn i stedet for burgunder-på-burgunder. Rolig som et forsterkerpanel om kvelden. Bildene og to klare aksenter gir fargen.

| Rolle | Farge | Kontrast |
|---|---|---|
| Bakgrunn | `#121214` | |
| Flate / flate-2 | `#1E1E22` / `#2A2A30` | 1,13 / 1,31 mot bakgrunn – bruk flate-2 til kort, eller kant |
| Kant, felt | `#80808C` | 4,3 mot flate |
| Tekst | `#F4F1EA` | 16,6 / 14,7 / 12,6 |
| Dempet tekst | `#B4AFA6` | 8,6 mot bakgrunn, 6,5 mot flate-2 |
| Vin-aksent | `#F0728F` (rosévin, 346°) | 6,7 mot bakgrunn, 5,1 mot flate-2 |
| Tekst på vin-aksent | `#2A0A12` | 6,5 |
| Vinyl-aksent | `#58C7C0` (display-turkis, 176°) | 9,2 mot bakgrunn, 7,0 mot flate-2 |
| Tekst på vinyl-aksent | `#06211F` | 8,3 |
| Feil / suksess | `#FF8A70` / `#7FD1A0` | 8,1 / 10,3 |

- **Typografi:** Atkinson Hyperlegible Next overalt. Tall i tabellsiffer.
- **Kjennetegn:** flate, matte kort. Vurdering som stort tall. Aksent bare på det aktive.
- **Styrke:** behagelig om kvelden, bilder lyser, nærmest dagens uttrykk – men med reell forskjell på samlingene (170° mot 12°).
- **Risiko:** fortsatt tungt i sterkt butikklys. Mørk-på-mørk-fellen kommer tilbake hvis kortene bruker `#1E1E22` uten kant.

#### B – Lys: «Etikett»

Papirhvitt, blekksvart tekst, én dyp farge per samling. Som en vinetikett eller en innerpose. Best i butikken.

| Rolle | Farge | Kontrast |
|---|---|---|
| Bakgrunn | `#FAF7F2` | |
| Flate (kort) | `#FFFFFF` med kant `#E4DDD2` | kant 1,26 – dekorativ; kortene bæres også av skygge |
| Kant, felt | `#8A8178` | 3,8 mot hvit, 3,6 mot bakgrunn |
| Tekst | `#1C1A18` | 16,2 / 17,4 |
| Dempet tekst | `#5E574F` | 6,7 / 7,1 |
| Vin-aksent | `#7A1F3D` (burgunder, 340°) | 9,4 mot bakgrunn. Hvit tekst på: 10,0 |
| Vin-tint (valgt merke, notat) | `#F3E3E8` | tekst 14,0 |
| Vinyl-aksent | `#0F5C63` (petrol, 185°) | 7,2 mot bakgrunn. Hvit tekst på: 7,7 |
| Feil / suksess | `#B3261E` / `#1E6B3A` | 6,1 / 6,1 |

- **Typografi:** Atkinson Hyperlegible Next for alt som leses. En serif med kraftige streker (f.eks. Fraunces eller Source Serif 4, rettstilt) bare på skjermtitler.
- **Kjennetegn:** mye luft erstattes av tette, tydelige rader. Tynne linjer, fargede statusmerker, burgunder/petrol topplinje som viser samlingen.
- **Styrke:** høyest lesbarhet i lys, flest elementer per skjerm, burgunderen fra dagens app lever videre som aksent.
- **Risiko:** kan bli kontoraktig. Trenger bildene og én fargeflate per skjerm for å ha sjel. Skarpt om kvelden – vurder mørk variant via `prefers-color-scheme` (da er A og B samme system).

#### C – Fargerik: «Platebar»

Kremhvit bunn, store fargeflater, store omslag. Plakat og platebutikk. Samlingen eier hele toppfeltet i sin farge.

| Rolle | Farge | Kontrast |
|---|---|---|
| Bakgrunn | `#FFF4E4` | |
| Flate (kort) | `#FFFFFF` | |
| Kant, felt | `#8C7F92` | 3,5 mot bakgrunn, 3,8 mot hvit |
| Tekst | `#1B1420` | 16,5 / 18,0 |
| Dempet tekst | `#5A4E60` | 7,2 |
| Vin-farge | `#B3154F` (bringebær, 338°) | 6,2 mot bakgrunn. Hvit på: 6,7. Krem på: 6,2 |
| Vinyl-farge | `#1F4FD8` (kobolt, 224°) | 6,1 mot bakgrunn. Hvit på: 6,6. Krem på: 6,1 |
| Uthevingsfarge | `#FFC83D` (gul) | tekst på: 11,6. **Bare som flate med mørk tekst** – gul på vin/vinyl er 4,3 (holder for symboler, ikke for liten tekst) |
| Feil / suksess | `#C22B1E` / `#17693A` | 5,3 / 6,2 |

- **Typografi:** en karakterfull grotesk på titler (f.eks. Bricolage Grotesque), Atkinson Hyperlegible Next på resten.
- **Kjennetegn:** farget toppfelt med samlingsnavn og tall. Vinyl som rutenett med store omslag, vin som rader med stående etikett. Runde, fylte knapper. Vurdering som gult merke med tall.
- **Styrke:** umulig å ta feil av samling. Gøy. Bildene blir hovedsak.
- **Risiko:** bringebær og kobolt har lik lyshet (1,01:1) – skillet er rent fargetone, så formsignalet (etikett mot omslag, ikon) er **påkrevd**. Kan bli masete rundt notater og lange skjemaer; hold skjemaflater nøytrale.

### 10.6 Hva brukeren bør få velge mellom

Legg de tre ved siden av hverandre med samme skjerm, i denne rekkefølgen: **liste (vin) → liste (vinyl) → detalj → legg til**. Det er listen og samlingsbyttet som skiller retningene mest. Si rett ut at A og B kan kombineres (lys om dagen, mørk om kvelden), mens C er et eget valg.

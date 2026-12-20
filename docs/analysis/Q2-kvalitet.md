# Q2 — Sikkerhet, feil og tilgjengelighet, runde 2

Analyse av «Vin og vinyl» 20.12.2026, økt Q2. Grunnlaget er `main` `ef3f089`, og gjennomgangen dekker diffene fra oppgave F (nytt design, `30a570e`) og G (statistikk, `302d28e`), altså `fb9caeb..302d28e`. Skills: `bugreview`, `code-review`, `design:accessibility-review`.

Alvorlighet: KRITISK / HØY / MIDDELS / LAV. Kritiske, høye og middels funn er rettet i denne økta.

## Sammendrag

| | Antall | Rettet |
|---|---|---|
| Kritisk | 0 | – |
| Høy | 4 | 4 |
| Middels | 5 | 5 |
| Lav | 5 | 1 |

## Hvordan funnene er verifisert

| Metode | Hva |
|---|---|
| Kodelesing | Hele diffen i `useNav.js`, `Sheet.jsx`, `App.jsx`, `sw.js`, `index.html`, `vite.config.js` og alle statistikkfilene. Skjema, detalj, legg til og søk er lest stikkprøvevis. |
| Tilgjengelighet | Egen gjennomgang mot WCAG 2.1 AA med kontrast regnet ut fra hex-verdiene i CSS. Alle fargepar består. |
| Nettleser (`vin-og-vinyl`, port 5177, ny fane) | Se §3. Testvinen er slettet etterpå. |
| Bygg | `vite build` (med `VITE_PROXY_URL` satt til en plassholder, og utdata i en midlertidig mappe) er grønt. Precache har 10 filer. |
| Lagrede data | `git diff fb9caeb 302d28e` er tom for `wineSchema.js`, `idb.js`, `backup.js`, `useWineDB.js` og `useRecordDB.js`. I `recordSchema.js` er bare én visningstekst endret («Eier» ble «I samlingen»), ikke den lagrede verdien. |

## 1. Funn

### Q2-01 HØY: tilbake-gesten på første historikkoppføring minimerer appen mens et ark er åpent (rettet)

- **Fil:** `src/shared/useNav.js:81–112`, `147–180`. Gjelder alle `Sheet` og `BarcodeScanner` med `closeOnBack`.
- **Utløsning:**
  1. Åpne appen fra hjemskjermen. Vinlista er da første oppføring, uten noe bak seg.
  2. Åpne Filter eller Sorter, og bruk tilbake-gesten.
  3. Nettleseren har ingen oppføring å gå tilbake til, så Android minimerer appen. Det kommer ingen `popstate`.
  4. Arket står fortsatt åpent når appen åpnes igjen. Det samme skjer med alle ark på en skjerm som er første oppføring, for eksempel etter at appen er gjenopprettet rett på en detaljside. F meldte dette.
- **Fiks:** hver oppføring appen skriver, får `depth` (0 for startoppføringen og +1 per push).
  - Når et ark registrerer seg på dybde 0, legges en `pad`-oppføring med samme skjerm oppå. Gesten har da noe å poppe, og arket lukkes.
  - Lukkes arket på en annen måte, tas paden bort igjen. Det skjer utsatt, slik at meny → bekreftelse og StrictMode ikke river den bort.
  - En pad som blir liggende igjen fordi et ark førte videre, hoppes over på vei tilbake.
  - Ark på dypere oppføringer fungerer som før.

### Q2-02 MIDDELS: Google Fonts blir ikke mellomlagret og mangler uten nett (rettet, selvhosting parkert)

- **Fil:** `index.html:20`, `src/sw.js:29–`
- **Utløsning:** service workeren precacher bare egne filer. Stilarket fra Google har `max-age` på ett døgn. En kald oppstart uten nett etter det gir derfor reservefontene: Georgia i stedet for Lora i alle titler, og Roboto/systemfont i stedet for Google Sans Flex. Hver oppstart med nett sender dessuten IP-adressen til Google.
- **CSP:** `style-src` og `font-src` dekker de to vertene, så CSP-en er i orden. Service workerens `fetch` er ikke underlagt sidens CSP.
- **Fiks:**
  - `sw.js` holder en egen cache, `google-fonts-v1`. Stilarket serveres fra kopien og fornyes i bakgrunnen. Fontfilene har versjonerte URL-er og hentes bare første gang.
  - Stilarket lastes med `crossorigin`, slik at svaret ikke blir opakt. Det er verifisert at `cssRules` er lesbare og at begge fontene lastes.
  - Selvhosting fjerner Google-kallet helt, men krever nedlasting. Se «Venter på deg».

### Q2-03 HØY: piltastene i segmentvelgeren flytter ikke fokus (rettet)

- **Fil:** `src/shared/components/SegmentedToggle.jsx`
- **Utløsning:** piltast endrer valget, men fokus blir stående på det gamle alternativet. Det alternativet har nå `tabIndex=-1` og `aria-checked=false`, og skjermleseren sier ingenting. Gjelder statistikk, vin- og plateskjema og statusarkene. (WCAG 2.1.1, 2.4.3, 4.1.2)
- **Fiks:** fokus følger valget. Verifisert med ekte piltast: fokus flytter seg, og ringen vises.

### Q2-04 HØY: `[tabindex="-1"]:focus { outline: none }` fjerner fokusringen på radioknapper (rettet)

- **Fil:** `src/styles/index.css:113`
- **Utløsning:** regelen har høyere spesifisitet enn `:focus-visible`, så et tastaturfokusert alternativ i en radiogruppe fikk ingen ring. (2.4.7)
- **Fiks:** regelen gjelder nå bare overskrifter, ark og skanner, som tar fokus når de åpnes.

### Q2-05 HØY: fokusfella i arkene slipper ut (rettet)

- **Fil:** `src/shared/components/Sheet.jsx:52`
- **Utløsning:** «siste fokuserbare» ble regnet med radioknapper som har `tabIndex=-1`. I statusarket gikk Tab fra det valgte alternativet derfor ut av dialogen. (2.4.3)
- **Fiks:** elementer med `tabIndex < 0` er filtrert bort.

### Q2-06 MIDDELS: et valg i statusarket mister fokus mens det lagres (rettet for segmentvelgeren)

- **Fil:** `SegmentedToggle.jsx`, brukt med `disabled={busy}` i `WineDetail.jsx:143` og `RecordDetail.jsx:155`
- **Utløsning:** `disabled` på knappen som har fokus, sender fokus til `<body>`.
- **Fiks:** `aria-disabled`, og klikk og taster ignoreres mens det lagres. Avkrysningsboksen i `WineDetail.jsx:156` har samme mønster. Den er lav og ikke rettet.

### Q2-07 MIDDELS: varselarkene leser ikke opp advarselen (rettet)

- **Fil:** `Sheet.jsx`, `DetailActions.jsx`, `LeaveFormSheet.jsx`
- **Utløsning:** `role="alertdialog"` mangler `aria-describedby`. Fokus starter på «Behold»/«Fortsett», og teksten om at slettingen ikke kan angres, blir aldri lest opp. (1.3.1, 4.1.2)
- **Fiks:** ny `describedBy`-prop på `Sheet`, som peker på brødteksten.

### Q2-08 MIDDELS: antall treff i Søk blir ikke annonsert (rettet)

- **Fil:** `src/shared/components/SearchScreen.jsx`
- **Utløsning:** bare «Ingen treff» ligger i `aria-live`. Antallet står i overskrifter utenfor. (4.1.3)
- **Fiks:** en `sr-only`-linje med antall treff inne i live-regionen.

### Q2-09 MIDDELS: «Snittvurdering» klippes i statistikktallene (rettet)

- **Fil:** `src/shared/components/Figures.jsx`, `src/styles/index.css:651`
- **Utløsning:** ordet er rundt 92 px bredt, og kolonnen er rundt 72 px på 320 px skjermbredde. `.stats` har `overflow: hidden`, så teksten kuttes, og det blir verre med stor tekst. (1.4.4, 1.4.10)
- **Fiks:** `overflow-wrap: anywhere; hyphens: auto` på `dt`. Det er ikke kontrollert visuelt på 320 px med data.

### Q2-10 LAV: `role="status"` på seksjoner med knapper (åpent)

- **Fil:** `UpdatePrompt.jsx:16`, `DuplicateNotice.jsx:9`
- **Problem:** regionen monteres ferdig utfylt, og mange skjermlesere hopper over den.
- **Fiks:** fjern rollen, og annonser gjennom en `role="status"`-node som alltid er montert.

### Q2-11 LAV: skannerens tilbake-handler registreres på nytt ved hver rendring (rettet)

- **Fil:** `BarcodeScanner.jsx:130`
- **Problem:** `SearchScreen` sender en ny `onClose` hver gang, og handleren havnet da øverst i stabelen hver gang. Den holdes nå i en ref og registreres én gang.

### Q2-12 LAV: oppdateringslinja vises ikke når databasen ikke lar seg lese (åpent)

- **Fil:** `CollectionList.jsx:25`
- **Problem:** ved `loading`/`error` vises bare `CollectionLoadState`, uten `notices`. En ny versjon som kunne rettet feilen, blir dermed ikke tilbudt.
- **Også:** `useRegisterSW` ser bare etter oppdateringer når appen lastes. En app som står åpen i dagevis, får ikke vite om en ny versjon.
- **Fiks:** vis `notices` også i laste- og feiltilstanden, og vurder `registration.update()` med fast intervall.

### Q2-13 LAV: sletting på en detaljside som er første oppføring, gir tom skjerm (åpent, eldre enn F)

- **Fil:** `VinylScreen.jsx:74`, `WineScreen.jsx:59`
- **Problem:** `back()` har ingenting å gå tilbake til, og `deletedId === nav.detailId` returnerer `null`. Det skjer bare når appen er gjenopprettet rett på en detaljside.
- **Fiks:** ved sletting på dybde 0, erstatt oppføringen med lista.

### Q2-14 LAV: CSP i utviklingsmodus har `%VITE_PROXY_URL%` uerstattet (åpent, bare lokalt)

- **Problem:** konsollen klager på en ugyldig kilde i `connect-src`. Produksjonsbygget stopper hvis variabelen mangler (`vite.config.js:15`), så dette gjelder bare `npm run dev`.

## 2. Rettelser fra runde 1 som er kontrollert

| Q1 | Står det seg? |
|---|---|
| Q1-04: lagring venter på commit | Ja. `useSaveGuard` brukes i begge skjemaene og i detalj- og statusarkene. |
| Q1-05: import med forhåndsvisning og sikkerhetskopi | Ja. `ExportImport.jsx:83–89` lagrer kopien `for-import` før skriving. |
| Q1-06: «Forkaste endringene?» ved tilbake | Ja. Verifisert i nettleseren: tilbake → arket vises, tilbake igjen → arket lukkes og skjemaet blir stående. |
| Q1-11: ingen `skipWaiting` uten brukerens trykk | Ja. `sw.js` hopper bare over ventingen ved `SKIP_WAITING`. Linja vises bare på listene (`App.jsx:91`). |
| Q1-02-advarsel og tokentips | Ja. Tekstene peker nå til «Mer» i stedet for «Innstillinger». |
| Sikkerhet ellers | Ingen ny `innerHTML`. Eksterne lenker går gjennom `safeExternalUrl` (bare http/https). Bilder kommer bare fra `safeImageDataUrl`. Ingen nye verter i CSP. |

## 3. Verifisert i nettleseren

1. Ny fane gir `depth: 0`. Filter åpnet gir en pad på `depth: 1`. `history.back()` lukker arket, og siden blir værende på lista med `depth: 0`.
2. Sorter lukket med «Lukk» fjerner paden, og vi står igjen på `depth: 0`.
3. Detaljside (`depth: 1`) → «Flere valg» → tilbake lukker arket, og detaljsiden blir stående. Sletting går til lista.
4. Skjema fra Legg til: vernet og `leaveAdd` (lagre → lista på `depth: 0`) virker.
5. Statistikk: pil venstre/høyre flytter fokus, og fokusringen vises.
6. Google-stilarket lastes med CORS, og begge fontene er lastet.
7. Ingen nye feil i konsollen, bare Q2-14.

Ikke verifisert:
- Ekte Android-gest i installert PWA. `history.back()` i nettleseren tilsvarer gesten når det finnes en oppføring å gå tilbake til.
- Font-cachen i service workeren, fordi den ikke kjører i utviklingsmodus.
- Skjermleser.

## Venter på deg

- **Selvhostede fonter.** Dette krever nedlasting av Lora og Google Sans Flex (`.woff2`) til `public/fonts/`. Deretter skal `index.html` og CSP strammes inn til `'self'`, og Google-ruta i `sw.js` fjernes. Det fjerner Google-kallet (IP) helt.
- **Worker-deploy fra Q1** står fortsatt ved lag (se `Q1-kvalitet.md`).

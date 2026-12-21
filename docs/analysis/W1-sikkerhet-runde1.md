# W1 — Sikkerhet og feil, runde 1 av 2

Økt W1, 21.12.2026. Grunnlag: `main` `d6bfe2e`. To uavhengige analyser (sikkerhet etter
`sikkerhetsanalyse.md`, feil etter `bugreview.md`) uten tilgang til tidligere rapporter.
Hvert funn er så sjekket mot koden og reprodusert der det gikk. Runde 2 kjøres av en fersk
økt.

Ingen nøkler, tokens eller private data står i denne fila.

## Kartlegging

- **Klient:** React 18 og Vite 8 som PWA, med service worker (injectManifest, oppdatering
  på «Oppdater»). Samlingen ligger i IndexedDB. Discogs-token og innstillinger ligger i
  localStorage. Live på `peterhegg.github.io/vin-og-vinyl/` og `vin-og-vinyl.pages.dev`.
- **Worker** `vin-og-vinyl-proxy`:
  - Ruter: Vinmonopolet, Discogs, Open Food Facts (direkte fra telefonen), KI (`/evening/plan`, `/vision/record`).
  - App-tokenet er offentlig (kvoteport). Origin-sjekk på KI-rutene.
  - Grense per IP (Rate Limiting) og et Durable Object-budsjett per dag og måned.
- **CI:** GitHub Actions bygger begge adressene. Cloudflare-deploy krever `CLOUDFLARE_API_TOKEN`. Den er ikke satt, så `pages.dev` ble denne gangen deployet manuelt fra CI-bygget.
- **Avhengigheter:** `npm audit --omit=dev` gir 0 funn. Alle funn ligger i bygg- og dev-verktøy.

## Sammendrag

| Alvorlighet | Funn | Fikset | Venter på deg / akseptert | Falsk positiv |
|---|---|---|---|---|
| Kritisk | 0 | – | – | – |
| Høy | 0 | – | – | – |
| Middels | 9 | 6 | 3 | – |
| Lav | 15 | 8 (S-8 delvis) | 6 | 1 |

S = sikkerhet, B = feil.

## Middels

| # | Fil | Funn | Status |
|---|---|---|---|
| S-1 | `cloudflare-worker.js:416,455` | Den som henter app-tokenet fra den publiserte koden, kan bruke opp dagens og månedens KI-kvote. Det koster ikke mer enn taket. | Venter: samme som V-01 i `S-kontroll.md` |
| S-2 | `wrangler.toml:11`, `appAddress.js` | `peterhegg.github.io` er en delt origin. Andre sider under samme konto deler localStorage, IndexedDB og CORS-tilgang. | Venter: løses av flyttingen (oppgave U). Etterpå fjernes github.io fra `ALLOWED_ORIGINS` |
| S-3 | `deploy.yml` | `CLOUDFLARE_API_TOKEN` lå på jobbnivå. Install-skript og Vite-plugins kunne lese det. Tillatelsene gjaldt for hele workflowen. | Fikset `bbe200d`: tokenet gis bare til deploy-steget, og tillatelsene settes per jobb |
| S-4 | `.gitignore` | Bare `.env` var ignorert, ikke andre env-varianter eller `.dev.vars`. Ingen slike filer finnes i dag. | Fikset `1559264` |
| S-5 | `package-lock.json` | 12 sårbarheter i dev- og byggverktøy (vite 8.1.4 med flere). | Fikset `69eb45a` (`npm audit fix`, vite 8.4.5). 4 middels er igjen i `workbox-build` via `vite-plugin-pwa`: fiksen krever nedgradering, og de gjelder bare byggesteget. Akseptert |
| B-1 | `src/shared/merge.js:44` | En plate med spor, credits eller run-outs ble aldri «lik» en identisk kopi. Gjenoppretting med samme fil sa «Erstattes», skrev alle platene på nytt og lastet ned en sikkerhetskopi hver gang. | Fikset `5894630` |
| B-2 | `src/shared/idb.js:102` | Lukket nettleseren databaseforbindelsen (lagring tømt, iOS i bakgrunnen), feilet all lagring til appen ble lastet på nytt. | Fikset `9f181ed`: åpner på nytt |
| B-3 | `src/shared/backup.js:69` | En eksport over 256 MB kan ikke leses inn igjen. | Venter: samme som V-02 |
| B-4 | `WineForm.jsx`, `RecordForm.jsx` | Et tall nettleseren ikke kan lese («1-2», og komma i noen nettlesere) ble stille lagret som tomt. | Fikset `4bb74a4`: feltet får feilmelding og fokus |

## Lav

| # | Fil | Funn | Status |
|---|---|---|---|
| S-6 | `public/` | Ingen sikkerhetsheadere på Pages, og `frame-ancestors` virker ikke i en meta-CSP. | Fikset `807798f`: `_headers` med `frame-ancestors 'none'`, `X-Frame-Options`, `nosniff`, `Referrer-Policy` og `Permissions-Policy`. Live på pages.dev. GitHub Pages kan ikke sende headere |
| S-7 | `cloudflare-worker.js:167` | Grensene gjelder per IP, og Vinmonopolet-søk caches ikke. Mange IP-er kan bruke opp oppstrømskvoter. | Akseptert. Samme rot som V-01. `/barcode` er ditt valg og er ikke rørt |
| S-8 | `deploy.yml` | `npx wrangler@4` var upinnet, og actions er pinnet på tag. | Delvis fikset `bbe200d` (wrangler 4.176.1, tillatelser per jobb). SHA-pinning av actions venter |
| S-9 | `cloudflare-worker.js:113` | Uten `ALLOWED_ORIGINS` er Workeren åpen for alle origins. | Akseptert: verdien står i `wrangler.toml` og følger hver deploy. Tom liste brukes bare lokalt |
| S-10 | `src/wine/productPage.js:74` | Produktsiden fra vinmonopolet.no ble lest i sin helhet før den ble kuttet. | Fikset `3b58b19`: leser bare så langt parseren ser (`readTextCapped`) |
| S-11 | `index.html:13,20` | Fonter fra Google: IP-en din går til Google, og CSP-en trenger `style-src 'unsafe-inline'`. | Venter: punkt 5 i `SLUTTRAPPORT.md` (selvhostede fonter) |
| S-12 | `src/shared/discogsProjection.js:189` | Søketreff fra Discogs hadde ingen lengdetak, og et objekt der det skulle være tekst ga 502. | Fikset `3b58b19` |
| S-13 | `src/shared/merge.js:115` | En håndlaget fil kan gjenbruke bilde-id-en til en annen oppføring. | Falsk positiv: en importfil kan uansett erstatte oppføringer, så den får ingen ny makt. Sikkerhetskopien før import gjelder |
| B-5 | `backup.js:111` og tre komponenter | Eksporten ble bygd fra skjermens lister, ikke fra databasen. En liste som ikke lastet, eller en annen fane, kunne gi en fil uten innhold. | Fikset `472ca1a` |
| B-6 | `backup.js:215` | Påminnelsen nullstilles selv om du avbryter lagringsdialogen. | Akseptert: nettleseren sier ikke fra om avbrudd |
| B-7 | `src/shared/useBarcode.js:283` | To raske omstarter av kameraet kunne la én strøm stå på. | Fikset `5d5b996` |
| B-8 | `src/wine/openFoodFacts.js:86` | Tidsavbruddet stoppet da headerne kom, så en kropp som stoppet opp ga evig «Søker…». | Fikset `8b408a4` |
| B-9 | `src/evening/aiRequest.js:27` | Lange felt ga en forespørsel over Workerens grense på 60 kB, og «Forbedre med AI» feilet. | Fikset `907e32f`: kuttes i appen til Workerens lengder |
| B-10 | `src/shared/merge.js:78` | Et omslag du har fjernet på én telefon, kommer tilbake ved «Slå sammen». | Venter: designvalg, i slekt med V-03 |
| B-11 | `backup.js:310` | Gjenoppretting beholder filens gamle `updatedAt`, så en nyere feil fra en annen telefon vinner ved neste «Slå sammen». | Venter: designvalg |

## Venter på deg

1. **V-01, V-02 og V-03** (S-1, B-3 og B-10 er i slekt): uendret, se `S-kontroll.md`. Anbefaling: advarsel ved eksport over 256 MB (V-02) er billigst og tar ingenting fra deg.
2. **Flytting til pages.dev** (S-2). Anbefaling: fullfør stegene i `U-egen-adresse.md`, og fjern deretter `https://peterhegg.github.io` fra `ALLOWED_ORIGINS`.
3. **`CLOUDFLARE_API_TOKEN`** som GitHub-secret. Uten den deployes pages.dev ikke automatisk, og denne runden ble lagt ut for hånd. Anbefaling: et token som bare har «Pages: Edit» på prosjektet `vin-og-vinyl`.
4. **SHA-pinning av GitHub Actions** (S-8). Lav risiko, men det fjerner tag-flytting som angrepsvei.
5. **Selvhostede fonter** (S-11): som før.
6. **B-10 og B-11**: hvordan «Slå sammen» skal behandle fjernede omslag og gjenopprettede datoer.

## Testet

- **`npm test`:** 176 av 176 grønne før og etter.
- **`vite build`:** grønt, med plassholder-URL og utdata i scratchpad.
- **Skript i scratchpad** (ikke i repoet). Hvert skript feiler på gammel kode og passerer på ny:
  - B-1: plate med spor er lik sin kopi.
  - B-8: kropp som stopper opp gir `timeout` etter 8 s.
  - B-9: 40 viner og 60 plater med lange felt gir 430 kB før og 42 kB etter, og `eveningFrom` godtar den.
  - S-10: 500 MB-strøm leses bare til taket.
  - S-12: fiendtlige typer og lange felt.
- **Nettleser** (dev-server, lokale testdata):
  - Pris «1-2» gir feilmelding under feltet, `aria-invalid` og fokus. Gyldig pris lagres.
  - Eksport bygd fra databasen gir riktig fil.
- **Live etter deploy** (Worker `2f742847`, github.io og pages.dev med nytt bygg):
  - Begge adresser serverer ny bundle.
  - pages.dev sender de nye headerne.
  - Vinsøk via Workeren virker fra appen.
  - `/features` gir 200.
  - Bilde-host utenfor listen gir 400, ugyldig kveldsforespørsel gir 400 uten at budsjettet telles, og feil Origin på KI-ruten gir 403. CORS svarer bare tillatt origin.
  - Kveld-fanen og skanneren åpner. Kamera er blokkert i panelet og vises som forventet.

**Ikke testet:**
- Discogs via Workeren live. Discogs svarte 429 oppstrøms, et kjent forhold: appen ber om eget token.
- `/barcode` live. Produktside-endringen er bare testet med stubbet fetch.
- B-2 (lukket forbindelse) og B-7 (kamera-race) er sjekket i koden, men ikke reprodusert.
- B-4 i iOS Safari: Chrome godtar komma.
- Ekte telefon og installert PWA.

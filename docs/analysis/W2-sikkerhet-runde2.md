# W2 — Sikkerhet og feil, runde 2 av 2

Økt W2, 21.12.2026. Grunnlag: `main` `93a0049`, etter at runde 1 (W1) var fikset. To
uavhengige analyser ble kjørt: sikkerhet etter `sikkerhetsanalyse.md` og feil etter
`bugreview.md`. Ingen av dem så W1-rapporten, `BUG-REPORT.md`, `S-kontroll.md` eller dagens
commit-meldinger. Hvert funn er sjekket mot koden og reprodusert der det gikk. Egen
funnliste ble skrevet ned før W1-rapporten ble lest.

Ingen nøkler, tokens eller private data står i denne fila.

## Sammendrag

| Alvorlighet | Funn | Fikset | Venter / akseptert |
|---|---|---|---|
| Kritisk | 0 | – | – |
| Høy | 0 | – | – |
| Middels | 4 | 2 | 2 (kjente: V-01 og flyttingen) |
| Lav | 10 | 6 | 4 |

Type: **nytt** = ikke funnet i W1. **R1-ufullstendig** = W1 fant det eller fikset noe
nærliggende, men ikke hele veien. **Kjent** = står allerede i W1 eller `S-kontroll.md`.

## Middels

| # | Fil | Funn | Type | Status |
|---|---|---|---|---|
| W2-B1 | `src/vinyl/useDiscogs.js`, `RecordAdd.jsx` | Et avbrutt Discogs-søk så ut som «ingen treff». Når du startet et nytt søk mens et strekkode- eller bildeoppslag pågikk, kunne appen vise «fant ingen plate» ved de nye treffene. Bildeoppslaget kunne også fortsette med sitt eget søk og overskrive det du hadde skrevet. | Nytt | Fikset `0038968` |
| W2-B2 | `src/evening/aiClient.js`, `aiRequest.js` | Lukket du «Forbedre med AI» mens forslagene ble sjekket mot Vinmonopolet, ble planen likevel byttet ut noen sekunder etter. Søkene som var igjen, gikk også. | Nytt | Fikset `2c58167` |
| W2-S1 | `wrangler.toml`, origin | `peterhegg.github.io` er en origin som deles med andre sider på kontoen. | Kjent (W1 S-2) | Venter: flyttingen |
| W2-S2 | `cloudflare-worker.js` | KI-kvoten kan brukes opp utenfor nettleseren. Kostnaden er tak-begrenset. | Kjent (V-01, W1 S-1) | Venter: ditt valg |

## Lav

| # | Fil | Funn | Type | Status |
|---|---|---|---|---|
| W2-B3 | `src/wine/vinmonopoletSearch.js`, `evening/aiRequest.js` | Søk på flere ord sendte ordene uten aksenter. Vinmonopolets søk skiller på aksenter, så «chateau» og «château» gir ulike treff (sjekket live). Både vinsøk og KI-forslag bommet på navn med aksenter. | Nytt | Fikset `5c15d26`. Live: «André Châteauneuf» finner nå «Pierre André Châteauneuf-du-Pape» |
| W2-B4 | `src/wine/WineScreen.jsx` | «Rediger» på en vin kopierte hele etikettbildet (rundt 100–350 kB) inn i nettleserhistorikken. Et gammelt historikk-steg (Frem-knappen, ny innlasting) kunne også lagre et utdatert øyeblikksbilde av vinen. Platene var allerede beskyttet mot dette. | Nytt | Fikset `58e9c70`: skjemaet leser vinen fra databasen |
| W2-S3 | `main.jsx`, `index.html` | Den gamle adressen kunne vises inni en annen sides ramme, fordi GitHub Pages ikke kan sende `frame-ancestors`. W1 la vernet på pages.dev. | R1-ufullstendig (W1 S-6) | Fikset `717ad43`: i en fremmed ramme viser appen bare en lenke ut |
| W2-S4 | `.github/workflows/deploy.yml` | Actions var pinnet på tagger som kan flyttes. Cloudflare-jobben hadde verken audit eller secret-sjekk, så en manglende secret ga en app uten søk på pages.dev. | R1-ufullstendig (W1 S-8, og audit-steget fra `54f48ff` gjaldt bare GitHub-jobben) | Fikset `4dbd929`: SHA-pinning, Dependabot for actions, audit og secret-sjekk i begge jobber |
| W2-S5 | `cloudflare-worker.js` | Vinmonopolet-søk ble ikke cachet, så hvert søk brukte nøkkelen. | Kjent (W1 S-7, akseptert) | Delvis fikset `53b8e9e`: cachet i én time. Grensen per IP er uendret (V-01) |
| W2-S6 | `cloudflare-worker.js` | Et cachet svar beholdt CORS-originen til den som fylte cachen. Nettleseren stopper det uansett, så det kan ikke utnyttes. | Nytt | Fikset `53b8e9e` |
| W2-B5 | `src/shared/merge.js` | Et omslag fjernet på én telefon kommer tilbake ved «Slå sammen». | Kjent (W1 B-10) | Venter: designvalg |
| W2-B6 | `src/shared/backup.js` | Påminnelsen og sikkerhetskopien før import regnes som tatt selv om nedlastingen avbrytes. | Kjent (W1 B-6) | Akseptert. Anbefaling: behold sikkerhetskopien før import i IndexedDB |
| W2-S7 | `index.html` | Fonter fra Google, og `style-src 'unsafe-inline'`. | Kjent (W1 S-11) | Venter |
| W2-S8 | `package-lock.json` | 4 middels i byggverktøy (`workbox-build`). | Kjent (W1 S-5) | Akseptert |

Info, ingen endring: KI-svaret er begrenset av schema og filtrering, så innhold i navn kan
ikke styre appen. `compatibility_date` i `wrangler.toml` er gammel. Den bør oppdateres i
en egen runde med test, ikke som en del av en sikkerhetsfiks.

## Runde 1 kontrollert

W1s rettelser er lest i koden. Hver av dem dekkes av en test eller er fulgt i nettleseren.
Ingen nye feil ble funnet:

- **Gjenåpning av databasen (`9f181ed`):** riktig.
- **Feltlengder for KI-forespørselen (`907e32f`):** stemmer med Workerens grenser.
- **Eksport fra databasen (`472ca1a`):** riktig.
- **Tallfelt (`4bb74a4`):** riktig.
- **Kamera-race (`5d5b996`):** riktig.
- **Tidsavbrudd i Open Food Facts (`8b408a4`):** riktig.
- **Headere på pages.dev:** live.

To av W1s rettelser var ufullstendige (W2-S3 og W2-S4). De er rettet nå.

## Venter på deg

1. **Worker-deploy.** `wrangler deploy` ble stoppet av auto-modus i denne økta, så W2-S5 og W2-S6 er ikke live ennå.
   - **Gjør dette:** kjør `npx wrangler deploy` i repo-mappa, altså mappa med `wrangler.toml`. Kjør den fra `main` på `53b8e9e` eller nyere.
   - **Det gir:** Workeren `vin-og-vinyl-proxy` cacher vinsøk i én time, og et svar fra cachen får bare CORS-originen til den som spør nå. Ingen secrets, ingen grenser og ingen andre ruter endres.
   - **Haster ikke:** appen som er live, trenger ikke endringen. Klienten sender de samme kallene som før, og aksent-fiksen er testet live mot den gamle Workeren.
2. **V-01, V-02 og V-03:** uendret, se `S-kontroll.md`.
3. **Flytting til pages.dev** (W2-S1). Anbefaling: fullfør `U-egen-adresse.md`, og fjern deretter github.io fra `ALLOWED_ORIGINS`.
4. **Dependabot-PR-er #1–#4.** Dependabot foreslår store versjonshopp for actions (checkout, setup-node, upload-artifact, upload-pages-artifact). Anbefaling: ta dem én og én, og se at deploy blir grønn. Ingen er flettet.
5. **`CLOUDFLARE_API_TOKEN`** som GitHub-secret: som i W1. pages.dev er også denne gangen lagt ut for hånd fra CI-bygget.
6. **Selvhostede fonter** (W2-S7) og **omslag ved sammenslåing** (W2-B5): som i W1.

## Testet

- **`npm test`:** 180 av 180 grønne. Før W2 var tallet 176. De fire nye testene i `src/shared/w2kontroll.test.js` feiler på gammel kode.
- **`vite build`:** grønt.
- **Nettleser, dev-server med testvin:**
  - «Rediger» legger 324 byte i historikken, mot omtrent 344 kB før.
  - Etter ny innlasting midt i skjemaet og «Lagre» er etiketten beholdt.
  - I en fremmed ramme vises bare «Åpne Vin og vinyl». Uten ramme er visningen som før.
- **Live etter push:**
  - GitHub Pages og pages.dev serverer det nye bygget.
  - pages.dev sender fortsatt `frame-ancestors 'none'`.
  - Vinsøk med aksent virker fra pages.dev.
  - CI er grønn med pinnede actions.

**Ikke testet:**
- W2-B1 og W2-B2 i nettleser. Det krever trege oppstrøms-svar. De er sjekket i koden, og W2-B2 også med test.
- Workerens cache live, fordi Workeren ikke er deployet (dekket av test i `w2kontroll.test.js`).
- Ekte telefon.

**Observasjon, ikke rettet:** Et vinsøk uten treff viser ingen melding, bare en tom side. Et eksempel er «Château Margaux», fordi Vinmonopolet skriver «Ch.».

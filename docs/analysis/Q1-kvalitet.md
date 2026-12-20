# Q1 — Sikkerhet og feil, runde 1

Analyse av «Vin og vinyl» 20.12.2026, økt Q1 (del 1: bare lesing). Skills: `sikkerhetsanalyse` og `bugreview`.

- **Kodegrunnlag:** commit `684ed8c` på `main`.
- **Holdt utenfor:** filene strekkodeøkten skriver nå (`index.html`, `package.json`, `src/shared/barcode/`, `src/shared/useBarcode.js`, `BarcodeScanner.jsx`, `WineSearch.jsx`, `RecordSearch.jsx`, `src/wine/openFoodFacts.js`, `src/styles/index.css`). De er bare lest i committet versjon. Diffen deres gås gjennom i del 2, se §5.
- **Alvorlighet:** KRITISK / HØY / MIDDELS / LAV. Tilsvarer `bugreview` sine Kritisk / Høy / Medium / Lav.
- **Ikke gjentatt:** funn som allerede står i `A-funksjoner.md` (K-01 til K-18) og `B-design.md`. Der et Q1-funn berører et K-funn, er det henvist.

## Hvordan funnene er verifisert

| Metode | Hva |
|---|---|
| Kodelesing | Hele `src/` (utenom WIP-filene over), `cloudflare-worker.js`, `wrangler.toml`, `vite.config.js`, workflow, `.gitignore` |
| Live mot Workeren | 25 kall uten token gav 25 × 401 og ingen 429, altså ingen ratebegrensning. Preflight fra `http://localhost:5173` får `Access-Control-Allow-Origin`, men fra fremmed origin får den ingenting. POST gir 405. |
| Live mot appen | Den publiserte bundelen inneholder proxy-URL-en og app-tokenet som strengliteral. Bare lengden ble lest, og verdien ble aldri skrevet ut. Fila er slettet etterpå. `sw.js` live har `skipWaiting`. |
| Byggverktøy | `npm audit` (12 sårbarheter), `npm ls` |
| Andre apper i mappa | `vite.config` i Språkappen (`/fransk-app/`) og Meditering (`/losne-opp/`), for å bekrefte at de deler opprinnelse |
| Ikke verifisert | QuotaExceeded-avbrudd på ekte telefon (Q1-04). KV-grensene (Q1-03) er dokumenterte grenser og er ikke testet. `.env.example` er ikke lest (regel), så det er ikke kontrollert at den bare har plassholdere. |

---

## 0. Kartlegging

| Spørsmål | Svar |
|---|---|
| Språk og rammeverk | JavaScript/JSX, React 18.3.1, Vite 8.1.4, vite-plugin-pwa 1.3.0 (`injectManifest`, Workbox 7.4.1). Ingen router, ingen state-bibliotek. Workeren er ren JS uten avhengigheter. |
| Apptype | SPA-PWA på GitHub Pages, `https://peterhegg.github.io/vin-og-vinyl/`. Samme opprinnelse som `/fransk-app/` og `/losne-opp/`. |
| Frontend ↔ backend | 1) Proxy: Cloudflare Worker `vin-og-vinyl-proxy` på `workers.dev`, med et delt bearer-token som er bakt inn i bundelen. 2) Direkte fra nettleseren til `api.discogs.com` med brukerens eget Discogs-token. 3) Discogs-omslag via Workerens `/discogs/image`. Open Food Facts direkte er WIP (del 2). |
| Eksterne tjenester | Vinmonopolet-API (nøkkel i Workeren) og Discogs-API (token i Workeren, og token på telefonen). Google Fonts. Ingen KI, betaling eller innlogging. |
| Brukerdata | IndexedDB `vinkjeller-db` v2 med `wines`, `records` og `covers`. localStorage har Discogs-token og brukernavn, sikkerhetskopi-bokføring og valgt kamera. Ingenting lagres på server. |
| Sikkerhetsoppsett | CSP i `<meta>`. CORS-allowlist i Workeren. KV-ratebegrensning er skrevet, men ikke bundet. Discogs-svar projiseres til faste felt. Bildeverter er allowlistet og redirect avvises. `sanitize.js` + `createWine`/`createRecord` er porten for alle skrivinger. |
| Bygg og deploy | GitHub Actions ved push til `main` → Pages. Workeren deployes for hånd med `wrangler`. |

**Vekting:** Del 2 i `sikkerhetsanalyse` (KI og prompt injection) er utelatt, fordi appen ikke bruker KI. Del 7 (autentisering) er kort, fordi appen ikke har brukerkontoer: Workerens token er en kvoteport og ikke autentisering. Tyngst vektet er Workeren (offentlig, med eierens nøkler), lokal data og datatap (eneste kopi ligger på telefonen), import av sikkerhetskopi og den delte opprinnelsen.

---

## 1. Funn

### HØY

#### Q1-01 [HØY] Workeren er en åpen proxy med eierens Discogs-token, og har ingen ratebegrensning live

- **Fil:** `cloudflare-worker.js:279-287` (tokenporten), `cloudflare-worker.js:105-112` (gjør ingenting uten KV), `wrangler.toml:14-20` (KV er kommentert ut), `src/constants.js:3` og `src/shared/proxyClient.js:35` (tokenet i bundelen), `cloudflare-worker.js:116-125` (`DISCOGS_TOKEN` på hvert Discogs-kall), `cloudflare-worker.js:412-421` (bildereléet).
- **Problem:** `CLIENT_TOKEN` er det samme som `VITE_APP_TOKEN`, og det ligger i klartekst i den offentlige JS-fila (bekreftet live). Koden sier selv at dette bare er en kvoteport. Men kvoten håndheves bare av `overRateLimit`, og den returnerer `false` når `RATE_LIMIT_KV` ikke er bundet, noe den ikke er. Live: 25 kall på rad uten token gav 25 × 401 og ingen 429.
- **Hvordan det utløses:** Hent `index-*.js` fra Pages, kopier tokenet og kall `/discogs/search`, `/discogs/release/<id>` og `/discogs/cover/<id>` så fort du vil. Hvert kall bruker **ditt personlige Discogs-token**. Det kan gi throttling av kontoen din eller brudd på Discogs' vilkår. `/search` bruker Vinmonopolet-nøkkelen din på samme måte. `/discogs/image` gir hvem som helst et gratis relé på 5 MB per kall fra Discogs' CDN. Gratisplanen tåler 100 000 Worker-kall i døgnet, og når grensen er nådd, slutter søket i appen å virke for deg resten av døgnet.
- **Kodeeksempel:**
  ```js
  // cloudflare-worker.js:106 — always false in production today
  if (!env.RATE_LIMIT_KV) return false;
  ```
- **Fiks (i prioritert rekkefølge):**
  1. **Fjern `DISCOGS_TOKEN` fra Workeren** når tokenet på telefonen er lagt inn: `wrangler secret delete DISCOGS_TOKEN`. Telefonen snakker allerede direkte med Discogs. Workerens Discogs-kvote var dessuten oppbrukt av delte Cloudflare-IP-er (C-økten). Da svarer `/discogs/search|barcode|release|cover` med `503 discogs_not_configured`, og bare `/discogs/image` (uten token) blir igjen. Klientendring: `withTokenHint` i `useDiscogs.js:66` skal også gi tipset ved `not_configured`.
  2. **Bruk Cloudflares innebygde Rate Limiting-binding** (gratis, atomisk) i stedet for KV. Ikke bind KV, se Q1-03.
     ```toml
     # wrangler.toml — verify syntax against current Cloudflare docs before deploying
     [[ratelimits]]
     name = "RL_API"
     namespace_id = "1001"
     simple = { limit = 30, period = 60 }

     [[ratelimits]]
     name = "RL_AUTH"
     namespace_id = "1002"
     simple = { limit = 10, period = 60 }
     ```
     ```js
     async function limited(binding, key) {
       if (!binding) return false;
       try {
         const { success } = await binding.limit({ key });
         return !success;
       } catch {
         return false; // the limiter must never take the app down
       }
     }
     // gate:   if (await limited(env.RL_AUTH, ip)) return json({ error: "rate_limited" }, 429, cors);
     // routes: if (await limited(env.RL_API, `${bucket}:${ip}`)) return json(...429...);
     ```
  3. Rotering av `CLIENT_TOKEN` hjelper ikke: et nytt token havner i bundelen igjen. Vernet må være ratebegrensning og at Workeren holder færrest mulig nøkler.
- **Krever:** `wrangler deploy` (ikke gjort av Q1).

#### Q1-02 [HØY] Appen deler opprinnelse med to andre apper: ett «slett nettstedsdata» tar hele samlingen, og en feil i en annen app kan lese Discogs-tokenet

- **Fil:** `vite.config.js:28` (`base: "/vin-og-vinyl/"` på `peterhegg.github.io`), `src/shared/idb.js:10`, `src/vinyl/discogsDirect.js:14,35-42`.
- **Problem:** IndexedDB, localStorage, Cache Storage og nettstedstillatelser gjelder per opprinnelse (skjema + vert + port), ikke per sti. `/vin-og-vinyl/`, `/fransk-app/` (Språkappen) og `/losne-opp/` (Meditering) er **én** opprinnelse.
  - **Datatap:** Chrome → Nettstedsinnstillinger → «Slett data» for `peterhegg.github.io` sletter alle tre appene. Det samme gjelder å nullstille Språkappen ved feilsøking, eller å avinstallere en av PWA-ene på PC og krysse av for å fjerne data. Vin- og platesamlingen ligger bare på telefonen, så den forsvinner uten varsel.
  - **Tokenlekkasje:** Et XSS-hull eller en kompromittert avhengighet i Språkappen eller Meditering kjører i samme opprinnelse. Den kan lese `localStorage["vin-og-vinyl.discogsToken"]` og hele `vinkjeller-db`. CSP-en i Vin og vinyl beskytter ikke mot kode som kjører i de andre appenes sider. Et personlig Discogs-token gir tilgang til kontoen din, utløper ikke og kan ikke begrenses i omfang.
  - «Fjern Discogs-token» (`DiscogsTokenSettings.jsx:58`) sletter bare den lokale kopien. Tokenet virker fortsatt hos Discogs.
- **Hvordan det utløses:** En vanlig brukerhandling i en annen app (slette nettstedsdata), eller ett sikkerhetshull i en av de to andre kodebasene.
- **Fiks (krever ditt valg, fordi det betyr ny hosting eller nytt domene):**
  - Flytt appen til en egen opprinnelse: et eget (under)domene med GitHub Pages, eller et gratis Cloudflare Pages-prosjekt (`<navn>.pages.dev`). Data følger ikke med til en ny opprinnelse, så flyttingen må gå via **eksport på den gamle adressen → import på den nye**. La den gamle adressen leve en stund med et banner («Appen har flyttet – last ned sikkerhetskopi og importer på ny adresse»).
  - Til flyttingen er gjort: legg inn en tydelig advarsel i Innstillinger → «Lagring på denne telefonen»: «Ikke slett nettstedsdata for peterhegg.github.io – det sletter også samlingen.»
  - I `DiscogsTokenSettings`: endre teksten ved fjerning til «Fjernet fra telefonen. Slett også tokenet på discogs.com/settings/developers.»

### MIDDELS

#### Q1-03 [MIDDELS] KV-ratebegrensningen som `wrangler.toml` anbefaler, vil knekke appen når den slås på

- **Fil:** `cloudflare-worker.js:105-112`, kalt fra `:285` og `:305`, begge **utenfor** `try` på `:329`. `wrangler.toml:14-20`, `docs/DEPLOY.md` steg «RATE_LIMIT_KV».
- **Problem:** Workers KV tillater **én skriving per sekund til samme nøkkel**, og 1 000 skrivinger i døgnet på gratisplanen. Hvert kall gjør `put` på `rl:<bucket>:<ip>`. Hvis to kall kommer innen ett sekund (søk + utgivelse, eller utgivelse + omslag), kaster `put`. Det skjer utenfor `try`, så Cloudflare svarer `500` uten CORS-headere, og nettleseren ser «nettverksfeil». Hvem som helst kan bruke opp 1 000 skrivinger på sekunder med kall uten token (`auth`-bøtta skriver også), og etter det kaster alle `put` resten av døgnet. KV er i tillegg «eventually consistent», så telleren er upresis.
- **Hvordan det utløses:** Følg anbefalingen i `wrangler.toml` og bind KV, og søk deretter vanlig i appen.
- **Fiks:** Ikke bind KV. Bruk `[[ratelimits]]`-bindingen fra Q1-01 og pakk den i `try` som vist der. Oppdater kommentaren i `wrangler.toml` og steget i `DEPLOY.md`.

#### Q1-04 [MIDDELS] Lagring av vin melder «lagret» før transaksjonen er fullført, så en avbrutt skriving tapes uten beskjed

- **Fil:** `src/wine/useWineDB.js:13-18` (`dbAddWine`), `:20-25` (`dbUpdateWine`), `:27-30` (`dbDeleteWine`), `src/vinyl/useRecordDB.js:46-49` (plate uten endret omslag).
- **Problem:** `reqToPromise(store.put(...))` blir oppfylt når **forespørselen** lykkes. Transaksjonen kan fortsatt avbrytes etterpå. Chrome melder `QuotaExceededError` på transaksjonen ved commit, ikke på forespørselen. Hooken oppdaterer da React-state, `useSaveGuard` ser suksess, skjemaet lukkes og vinen vises i lista. Ved neste oppstart er den borte. Vin lagrer hele etikettbildet inline (K-13), så det er vinskrivinger som mest sannsynlig treffer kvotegrensen. Plater med nytt omslag og sletting av plater venter allerede riktig på `txDone` (`useRecordDB.js:51-55, 60-66`), så kodebasen er inkonsekvent.
- **Hvordan det utløses:** Lagre en vin med bilde på en telefon med lite plass, eller ved et annet transaksjonsavbrudd.
- **Fiks:** Vent på transaksjonen, slik `backup.js` og `useRecordDB.js` allerede gjør:
  ```js
  export async function dbAddWine(wine) {
    const db = await openDB();
    const record = createWine(wine);
    const store = tx(db, "readwrite");
    store.put(record);
    await txDone(store.transaction);
    return record;
  }
  // Same pattern for dbUpdateWine, dbDeleteWine and the coverOp === "skip" branch in dbPutRecord.
  ```
  Da når en feil fram til `useSaveGuard`, som viser «Klarte ikke å lagre» (K-06).

#### Q1-05 [MIDDELS] Import overskriver nyere data og sletter omslag uten forhåndsvisning eller vei tilbake

- **Fil:** `src/shared/backup.js:207-258` (særlig `:243-250`), `src/shared/components/ExportImport.jsx:44-59` og `:103-105`.
- **Problem:** Import er upsert på `id` uten noen sammenligning. En eldre sikkerhetskopi som importeres på telefonen du bruker, skriver gamle verdier over de nye: vurdering, notater, antall flasker. For plater: hvis fila mangler omslag for en plate, slettes omslaget på telefonen (`:249`). En v2-eksport tar bare med `coverImageBase64` når plata hadde omslag (`:118`), så en eldre fil sletter omslag du har lagt til senere. Det er ingen bekreftelse og ingen angreknapp. Teksten «Oppføringer du alt har blir oppdatert» får det til å høres ut som at de blir nyere. En ondsinnet fil kan på samme måte velge eksisterende `id`-er og skrive over bestemte oppføringer.
- **Hvordan det utløses:** Innstillinger → «Velg fil og importer» → velg en eldre `vin-og-vinyl-eksport-*.json`.
- **Fiks:**
  1. Del importen i to steg. `prepareImport(file)` leser og normaliserer og returnerer `{ nye, overskrives, omslagFjernes }` mot det som ligger i databasen. Vis «12 nye, 30 blir overskrevet, 4 omslag fjernes – fortsett?».
  2. Lag automatisk en sikkerhetskopi av dagens samling (`createBackupBlob`) før skrivingen, og tilby den som nedlasting.
  3. Behold eksisterende omslag når fila ikke har noe (`full` mangler). Slett bare når fila eksplisitt har `"coverImageBase64": null`.
  4. På sikt: `updatedAt` per oppføring, slik at importen beholder den nyeste versjonen. Det trengs uansett for synk (A §4, økt H).

#### Q1-06 [MIDDELS] Tilbake-gesten eller «Avbryt» forkaster et halvutfylt skjema uten å spørre

- **Fil:** `src/wine/components/WineForm.jsx:42-73`, `src/vinyl/components/RecordForm.jsx:75-139`, `src/shared/components/FormFooter.jsx:25`, `src/shared/useNav.js:59-64`.
- **Problem:** Skjemaene er 2–3 skjermhøyder (B). Androids tilbake-gest fra kanten utløses lett ved et uhell. Den sender `popstate`, `useNav` setter `form: null`, og alt som er skrevet forsvinner. «Avbryt» gjør det samme. Ingen sammenligning mot utgangsverdiene og ingen bekreftelse. Dette går rett imot målet om rask registrering.
- **Hvordan det utløses:** Fyll inn notat og vurdering, og sveip fra venstre kant.
- **Fiks:**
  ```js
  // WineForm / RecordForm
  const [start] = useState(() => JSON.stringify(createWine(initial)));
  const dirty = JSON.stringify(wine) !== start;

  // useNav: let a screen register a guard that runs on popstate
  const onPop = (e) => {
    if (guardRef.current?.()) {                       // form is dirty
      window.history.pushState({ nav: navRef.current }, ""); // stay on the form
      setConfirmLeave(true);                          // inline "Forkaste endringene?" sheet
      return;
    }
    ...
  };
  ```
  «Avbryt» spør det samme når `dirty` er sann. Ikke bruk `window.confirm`: den ser fremmed ut i en PWA. Bruk et bunnark (B kap. 12).

#### Q1-07 [MIDDELS] Avhengigheter: vite 8.1.4 har en kritisk dev-server-sårbarhet; 12 funn totalt, alle i byggverktøy

- **Fil:** `package.json:15-18`, `package-lock.json`.
- **Problem:** `npm audit` gir 2 kritiske, 2 høye, 7 moderate og 1 lav. Det viktigste er `vite` (direkte avhengighet, 8.0.0–8.1.6): GHSA-p4f5-76q4-ffq7, «network-exposed development server permits remote code execution». Det gjelder `npm run dev` når serveren lytter på nettverket (`--host`, som brukes for å teste på telefonen). Resten ligger transitivt under `vite-plugin-pwa → workbox-build`: `cross-spawn` (kritisk, Windows), `brace-expansion`, `source-map-js`, `glob`, `minimatch`, `fast-uri`, `semver`, `terser` og `serialize-javascript`. Ingenting av dette havner i bundelen på telefonen. Risikoen gjelder Mac-en og CI-bygget.
- **Hvordan det utløses:** `npx vite --host` på et delt nettverk (kafé, hotell).
- **Fiks:** `npm i -D vite@^8.1.7`, deretter `npm audit fix` uten `--force`. Ikke følg forslaget om å nedgradere `vite-plugin-pwa` til 1.1.0. Kjør `npm audit` igjen og bygg. `package.json` eies nå av strekkodeøkten, så dette tas i del 2.

### LAV

#### Q1-08 [LAV] Feil utenfor `try` i Workeren gir 500 uten CORS, og klienten ser det som «nettverksfeil»

- **Fil:** `cloudflare-worker.js:285, 305` (ratebegrensning) og `:309-319` (`cache.match`). `try` begynner først på `:329`.
- **Problem:** Et unntak der gir Cloudflares egen 500-side uten `Access-Control-Allow-Origin`. Nettleseren skjuler da svaret, og `proxyClient` melder `network`. Brukeren får «Sjekk at du er på nett» selv om Workeren svarte.
- **Fiks:**
  ```js
  export default {
    async fetch(request, env, ctx) {
      const cors = corsHeaders(request.headers.get("Origin") || "", parseAllowed(env));
      try {
        return await handle(request, env, ctx, cors);
      } catch {
        return json({ error: "internal" }, 500, cors);
      }
    },
  };
  ```

#### Q1-09 [LAV] Vinmonopolet-svaret sendes videre uten projeksjon, og klienten viser `name` uten typesjekk

- **Fil:** `cloudflare-worker.js:349`, `src/wine/useVinmonopolet.js:12-22`, visning i `WineSearch.jsx:136` (committet versjon).
- **Problem:** Discogs-svar projiseres til faste felt, men Vinmonopolet-svaret sendes uendret. `mapProduct` tar `productShortName ?? ""` uten å sjekke typen. Er verdien et objekt, kaster React («Objects are not valid as a React child») i resultatlista, og `ErrorBoundary` tar hele appen. Det krever et endret eller kompromittert API, så sannsynligheten er lav. Til sammenligning stoppes de samme dataene av `createWine` før lagring.
- **Fiks:** Projiser i Workeren:
  ```js
  const list = Array.isArray(raw) ? raw : [];
  const products = list.slice(0, 25).map((p) => ({
    basic: {
      productId: String(p?.basic?.productId ?? "").slice(0, 20),
      productShortName: String(p?.basic?.productShortName ?? "").slice(0, 200),
    },
  }));
  return json(products, 200, cors);
  ```
  I `mapProduct`: `const name = typeof p?.basic?.productShortName === "string" ? p.basic.productShortName : "";`

#### Q1-10 [LAV] Produksjonsworkeren tillater `http://localhost:5173` i CORS

- **Fil:** `wrangler.toml:7`. Bekreftet live: preflight fra `http://localhost:5173` får ACAO.
- **Problem:** Enhver side på port 5173 på enhver maskin (alle Vite-prosjekter bruker den porten som standard) kan lese svar fra produksjonsproxyen i nettleseren. Tokenet er offentlig allerede (Q1-01), så tilleggsrisikoen er liten, men produksjonen bør ikke stole på utviklingsadresser.
- **Fiks:** `ALLOWED_ORIGINS = "https://peterhegg.github.io"` i produksjon, og for utvikling `wrangler dev --var ALLOWED_ORIGINS:http://localhost:5173`. Krever `wrangler deploy`.

#### Q1-11 [LAV, blir MIDDELS med skanneren] `skipWaiting` + `clientsClaim` lar en ny service worker ta over en åpen gammel side

- **Fil:** `src/sw.js:4-5`, `vite.config.js:32-35`.
- **Problem:** Etter en deploy aktiverer den nye SW-en seg mens appen er åpen, og `precacheAndRoute` rydder bort gamle filnavn med hash. I dag lastes alt ved oppstart (én bundel), så det merkes lite. Når skanneren laster `zxing-wasm`/`.wasm` eller en chunk senere, ber den gamle siden om en fil som er borte både fra precache og fra Pages. Svaret blir 404, og skanneren virker ikke før appen lukkes helt. C-økten har sett noe beslektet: gammel bundle til appen lukkes og åpnes.
- **Fiks:** Ta bort `skipWaiting`/`clientsClaim`, og bruk `registerType: "prompt"` med en diskret «Ny versjon – oppdater»-linje på listeskjermen, aldri i et skjema. Alternativt: behold dem, men last inn på nytt ved `controllerchange` bare når ingen skjema er åpent. Sørg også for at `.wasm` havner i precache (`injectManifest.globPatterns: ["**/*.{js,css,html,wasm}"]`). Tas i del 2.

#### Q1-12 [LAV] En ondsinnet sikkerhetskopi kan få fanen til å krasje

- **Fil:** `src/shared/backup.js:42, 207-228`, `src/shared/image.js:30-46`.
- **Problem:** 64 MB-taket stopper store filer, men ikke 500 000 små oppføringer. De normaliseres alle før skrivingen, og så kommer én stor transaksjon. Et omslag uten miniatyr dekodes på canvas uten dimensjonssjekk. En liten PNG som oppgir 30 000 × 30 000 piksler (dekompresjonsbombe) bruker gigabyte med minne, og fanen dør. Det oppstår ikke datatap, fordi transaksjonen ikke er åpnet ennå.
- **Fiks:** Tak på antall (for eksempel `wines.length + records.length > 20000` → `BackupError("too_many")`). I `compressImage`: `if (img.naturalWidth * img.naturalHeight > 40e6) throw new Error("image_too_large");`. Tak på lengden av data-URL-er (for eksempel 8 MB) i `safeImageDataUrl`.

#### Q1-13 [LAV] Påminnelsen om sikkerhetskopi nullstilles før fila faktisk er lagret

- **Fil:** `src/shared/backup.js:148-154`.
- **Problem:** `markExported()` kjøres rett etter `a.click()`. På Android kan nedlastingen bli blokkert eller avbrutt, eller havne et sted brukeren ikke finner den. Påminnelsen forsvinner likevel i 30 dager.
- **Fiks:** På Android, del fila med `navigator.share({ files: [new File([blob], name, { type: "application/json" })] })` når `navigator.canShare` sier ja. Det gir lagring til Disk eller Filer, og du merker eksporten først når `share` lykkes. Ellers: vis «Lagret i Nedlastinger? Ja / Prøv igjen» før `markExported`.

#### Q1-14 [LAV] Krasjskjermen viser til Innstillinger, som kan være utilgjengelig, og har ingen nødeksport

- **Fil:** `src/shared/components/ErrorBoundary.jsx:25-39`.
- **Problem:** Hvis en lagret rad får lista til å kaste ved hver oppstart, vises bare «Noe gikk galt», og Innstillinger kan ikke nås. Teksten ber brukeren gjenopprette fra en sikkerhetskopi, men import fjerner ikke den dårlige raden.
- **Fiks:** Legg til knappen «Last ned rådata» i `ErrorBoundary`. Den leser IndexedDB direkte (`dbGetAllWines()`, `dbGetAllRecords()`) og kaller `saveBlob(await createBackupBlob(...))`, uten React-treet.

#### Q1-15 [LAV] Dobbelttrykk på «Rediger» (plate) gir to skjemaoppføringer i historikken, og en ny lagring kan rulle redigeringen tilbake

- **Fil:** `src/vinyl/VinylScreen.jsx:38-41`, `src/shared/useNav.js:14, 73-81`.
- **Problem:** `editRecord` venter på `getCover` før `openForm`, og detaljvisningen står så lenge. To trykk gir to `pushState`. `sameNav` sammenligner `form` på referanse, så duplikatet stoppes ikke. Etter «Lagre» går `onBack` til den andre skjemaoppføringen, som har de gamle verdiene. Trykker brukeren «Lagre» igjen, overskrives redigeringen.
- **Fiks:** Lås med en ref i `editRecord` (`if (opening.current) return;`), eller la `go()` ignorere et nytt skjema når `navRef.current.form?.initial?.id === patch.form?.initial?.id`.

#### Q1-16 [LAV] `.gitignore` fanger bare `.env`, ikke varianter eller `wrangler dev`-hemmeligheter

- **Fil:** `.gitignore:1-5`.
- **Problem:** `.env.local`, `.env.production` og `.dev.vars` (der `wrangler dev` leser `DISCOGS_TOKEN` og `VINMONOPOLET_KEY` lokalt) er ikke ignorert. Én `git add .` fra et verktøy eller en annen økt kan legge ekte nøkler i et offentlig repo. Ingen slike filer ligger i arbeidskopien nå (`git status` er ren for dem).
- **Fiks:**
  ```gitignore
  .env
  .env.*
  !.env.example
  .dev.vars*
  ```

#### Q1-17 [LAV] Deploy-workflowen: Node 20 er utgått, actions er ikke låst og en Pages-deploy kan avbrytes

- **Fil:** `.github/workflows/deploy.yml:13-15, 24-27, 47-51`.
- **Problem:** Node 20 fikk sin siste sikkerhetsoppdatering i april 2026. `actions/*@v4` er flyttbare tagger. `cancel-in-progress: true` kan avbryte en pågående Pages-deploy, og GitHubs mal bruker `false`. Workflowen har ingen `npm audit` og ingen test. Secrets heter `VITE_PROXY_URL` og `VITE_APP_TOKEN`, og begge havner i den offentlige bundelen med vilje. Kall dem gjerne «config» i dokumentasjonen, så ingen tror de er hemmelige.
- **Fiks:** `node-version: 22`, actions låst til commit-SHA (eller Dependabot for actions), `cancel-in-progress: false`, og et steg `npm audit --omit=dev --audit-level=high` etter `npm ci`.

#### Q1-18 [LAV] CSP kan strammes inn

- **Fil:** `index.html:13, 18-20`.
- **Problem:** `style-src 'unsafe-inline'` trengs trolig ikke i produksjon. React setter `style`-props via CSSOM, som CSP ikke blokkerer, og Vite lenker CSS-en. Google Fonts betyr et tredjepartskall med IP-adressen til Google ved hver oppstart, og at fonter ikke virker offline (K-16). Appen mangler `Referrer-Policy` og Trusted Types. `frame-ancestors` kan ikke settes i en meta-CSP. Risikoen ved innramming er likevel liten, fordi Chrome partisjonerer lagring i iframes: en innrammet kopi ser en tom database.
- **Fiks:** Selvhost fontene når F bytter til Lora / Google Sans Flex, og fjern `fonts.googleapis.com` og `fonts.gstatic.com` fra CSP-en. Test uten `'unsafe-inline'` i `style-src`. Legg til `<meta name="referrer" content="no-referrer">`. Vurder `require-trusted-types-for 'script'` (appen har ingen `innerHTML`).

---

## 2. Kontrollert og i orden

| Område | Hva som holder |
|---|---|
| XSS | Ingen `dangerouslySetInnerHTML`, `innerHTML`, `eval` eller `new Function`. All tekst går gjennom React. Lenker fra import eller API går gjennom `safeExternalUrl`, som bare godtar http(s) uten brukernavn eller passord, så `javascript:` stoppes. Bilder går gjennom `safeImageDataUrl`, som bare godtar `data:image/png|jpeg|webp|gif`. `script-src 'self'` stopper uansett `javascript:`-lenker. |
| Skriveporten | `createWine`/`createRecord` tvinger type og lengde på hvert felt, for både UI og import. Ukjente felt fra en fil lagres ikke. `JSON.parse` gir ikke prototype-forurensning her, fordi feltene plukkes enkeltvis. |
| Discogs-data | Faste projeksjoner (`discogsProjection.js`) både i Workeren og på telefonen. Omslag hentes bare fra allowlistede verter over https, uten credentials, med redirect avvist, typesjekk og bytetak (5 MB) i både Worker og klient. |
| Discogs-token på telefonen | Sendes bare i `Authorization`-headeren til `api.discogs.com`, ikke i URL-en. Det er ikke med i sikkerhetskopien. Feltet er `type="password"` med `autocomplete="off"`. Tokenet sjekkes mot `/oauth/identity` før lagring. |
| Workerens feilsvar | Ekko aldri oppstrømsdata eller unntaksmeldinger. Oppstrøms 401/403 blir `upstream_auth` (K-10 er rettet). Logger aldri forespørselsheadere. |
| Hemmeligheter | Ingen nøkler i `wrangler.toml` eller kildekoden. `.env` er ikke sporet. CI sjekker at begge byggvariablene finnes. Byggvariablene er bare satt i bygg-steget, ikke under `npm ci`. |
| Service worker | Cacher bare appskallet (html, js, css, ikoner, manifest) og ingen API-svar, så det ligger ingen samlingsdata i Cache Storage. `NavigationRoute` har fallback for SPA-navigasjon. |
| IndexedDB | Én eier av versjon og oppgraderingsstige (`idb.js`). Oppgraderingene er idempotente. `onversionchange` lukker forbindelsen. Import skjer i én transaksjon med `abort` ved synkron feil. |

---

## 3. Oppsummering

| Alvorlighet | Antall | Funn |
|---|---|---|
| KRITISK | 0 | — |
| HØY | 2 | Q1-01, Q1-02 |
| MIDDELS | 5 | Q1-03, Q1-04, Q1-05, Q1-06, Q1-07 |
| LAV | 11 | Q1-08 – Q1-18 |
| **Totalt** | **18** | |

### De tre viktigste tiltakene

1. **Q1-01 + Q1-03: Ta Discogs-tokenet ut av Workeren og slå på riktig ratebegrensning** (`[[ratelimits]]`, ikke KV). I dag kan hvem som helst med bundelen bruke kontoen din og Vinmonopolet-nøkkelen uten tak. Krever `wrangler deploy`.
2. **Q1-02: Bestem om appen skal få egen opprinnelse.** Det er den eneste måten å gjøre samlingen uavhengig av de to andre appene på. Til da: advarsel i Innstillinger. Krever ditt valg.
3. **Q1-04 + Q1-05 + Q1-06: Lukk de tre stille datatapene.** Vent på `txDone` ved skriving, la importen vise hva som overskrives og ta kopi først, og spør før et endret skjema forkastes.

### Mønstre på tvers av kodebasen

- **Tokenet er en port, men porten har ingen lås.** Både koden og A sier at app-tokenet ikke er autentisering. Det eneste reelle vernet er da ratebegrensning, og den har aldri vært på. Workeren holder dessuten mer enn den trenger: et Discogs-token som telefonen nå har selv.
- **Skrivinger stoler på at forespørselen lyktes.** Halve skrivestien venter på transaksjonen og den andre halvdelen ikke. Én hjelpefunksjon (`putAndCommit`) for alle skrivinger fjerner forskjellen.
- **All data ligger på én telefon og én opprinnelse.** Flere tap kan skje utenfor appens kontroll: en annen app på samme opprinnelse, en import og en tilbake-gest. Sikkerhetskopi-påminnelsen (K-01) er et godt plaster. Egen opprinnelse og `updatedAt` er den varige løsningen.
- **Inndatahygienen er god og samlet på ett sted.** Behold den slik: nye kilder (Open Food Facts, foto-API, synk) må gå gjennom `createWine`/`createRecord` før lagring og typesjekkes før visning.

---

## Venter på deg

Dette krever deg. Q1 gjør det ikke selv.

| # | Hva | Nøyaktig steg | Når |
|---|---|---|---|
| 1 | Valg: egen opprinnelse for appen (Q1-02) | Velg mellom (a) eget (under)domene på GitHub Pages, (b) et gratis Cloudflare Pages-prosjekt `<navn>.pages.dev`, eller (c) bli på `peterhegg.github.io` og godta risikoen. Både (a) og (b) betyr eksport på gammel adresse og import på ny. | Når du har tid. Til da: ikke slett nettstedsdata for `peterhegg.github.io`. |
| 2 | Fjern Discogs-tokenet fra Workeren (Q1-01, punkt 1) | `wrangler secret delete DISCOGS_TOKEN` i appmappa | Først etter at vinylsøket er testet med ditt eget token i appen (`docs/DEPLOY.md` steg 8). |
| 3 | Deploy Worker-fiksene (Q1-01, 03, 08, 09, 10) | `wrangler deploy` i appmappa | Etter at del 2 har committet Worker-endringene. |
| 4 | Slett tokenet hos Discogs hvis du fjerner det i appen | discogs.com/settings/developers → slett tokenet | Bare hvis du fjerner det. |

## 4. Worker-endringer som krever deploy

Q1-01, Q1-03, Q1-08, Q1-09 og Q1-10 endrer `cloudflare-worker.js` eller `wrangler.toml`. De virker først etter `wrangler deploy`. Q1 deployer ikke selv. `wrangler secret delete DISCOGS_TOKEN` (Q1-01 punkt 1) bør vente til vinylsøket er testet med tokenet på telefonen (C-økten, `DEPLOY.md` steg 8).

## 5. Sjekkliste for del 2 (skannerens diff)

Ting å kontrollere når strekkodeøkten er ferdig:

1. **CSP (`index.html`):** Open Food Facts med nøyaktig vert og https i `connect-src`. `'wasm-unsafe-eval'` i `script-src` hvis `zxing-wasm` trenger det, men aldri `'unsafe-eval'`. `worker-src` hvis dekoderen kjører i en worker.
2. **`zxing-wasm` laster `.wasm` fra jsDelivr som standard.** Den må selvhostes (`locateFile`/`prepareZXingModule`), ellers blokkerer CSP-en den eller appen får en kjøretidsavhengighet til et CDN. `.wasm` må med i precache (Q1-11), og filen må være innenfor `maximumFileSizeToCacheInBytes`.
3. **Open Food Facts-data er ikke til å stole på:** `name`, `producer` og så videre må tvinges til streng med lengdetak i `openFoodFacts.js` før visning i `WineSearch`. Bilde-URL-er fra OFF skal ikke i `img src`. Bare strekkoden skal sendes (personvern). Kallet trenger tidsavbrudd og abort.
4. **Kameraet:** strømmen må stoppes (`track.stop()`) ved lukking, ved avmontering og ved `visibilitychange`. Ingen lekkasje ved gjentatt åpning. Avslått tillatelse må gi en reservevei (manuell inntasting).
5. **Strekkodeverdien:** valider sifre og lengde (8–14) før bruk. `encodeURIComponent` i alle URL-er.
6. **`package.json`:** `zxing-wasm` låst til eksakt versjon, lockfila oppdatert, `npm audit` etterpå. Ta vite-oppgraderingen (Q1-07) i samme runde.
7. **SW-oppdatering mens skanneren er åpen** (Q1-11).

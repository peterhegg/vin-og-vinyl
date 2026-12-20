# A — Funksjoner, mål og kode

**Økt:** A (analyse) · **Dato:** 2026-12-20 · **Modell:** Opus 5.5
**Skills:** `bugreview` (kun analysedelen) + `engineering:tech-debt`
**Grunnlag:** hele `src/`, `cloudflare-worker.js`, `vite.config.js`, `index.html`, CI-workflow,
`docs/PLAN.md`, `docs/ARCHITECTURE.md`, `BUG-REPORT.md`, `docs/OKTPLAN.md`.
Ingen app-kode er endret.

## Hvordan funnene er verifisert

| Metode | Hva |
|---|---|
| **Nettleser** | Dev-server på egen port (5181 → egen IndexedDB-origin, rører ikke andre økters data). Testdata med prefiks `A-`, slettet etterpå. |
| **Node** | Rene funksjoner (`createWine`, `createRecord`, `filterAndSort*`, `parseBackup`) kjørt direkte med testverdier. Skript i scratchpad, ikke i repo. |
| **Bygg** | `vite build` med dummy `VITE_PROXY_URL` til scratchpad: grønt, 215 kB JS, 8 precache-oppføringer. |
| **Grep** | Bruk av eksporter, felt og API-er på tvers av filer. |
| **Kodelest** | Logikk fulgt for hånd. Merket slik der det ikke lot seg kjøre (krever nøkler eller telefon). |

**Ikke tatt med på nytt** (kjent fra brief, `BUG-REPORT.md` eller `OKTPLAN.md`): søk feiler
live, vin-kort mangler ønskeliste-merke, filtre tar 35–40 % av skjermen, emoji 📷/🖼️,
«Lagre» lander på «Legg til», «Avspillinger» kan ikke tømmes, død gren i `VinylScreen.save`,
lange skjema, Vinmonopolet gir bare navn.

---

## 1. Funksjonsoversikt

| # | Funksjon | Hvor | Kort om hvordan |
|---|---|---|---|
| F1 | App-skall | `App.jsx`, `shared/useNav.js` | Segment Vin/Vinyl, tellelinje «N viner · M plater», bunn-nav (Samling · Legg til · Innstillinger). History API, så Android-tilbakeknappen virker. |
| F2 | Vin: navnesøk | `wine/components/WineSearch.jsx`, `useVinmonopolet.js` | Vinmonopolet via proxy. Gir bare navn + lenke. |
| F3 | Vin: strekkode | `WineSearch.jsx` + `shared/useBarcode.js` | BarcodeDetector (Chrome Android) → proxy `/barcode`. |
| F4 | Vin: skjema | `WineForm.jsx` | Én lang side: status, navn, produsent, årgang, type, land, region, druer, alkohol, volum, pris, korker, notater, matpar, kjøpt hos, «vil ha igjen», antall, drikkevindu, plassering, etikettbilde. |
| F5 | Vin: liste, filter, sortering | `WineScreen.jsx`, `WineFilterBar.jsx`, `useWineDB.js` | Fritekst + status/sortering/type alltid synlig, 5 tekstfiltre bak «Flere filtre». |
| F6 | Vin: detalj | `WineDetail.jsx` | Bilde, korker, «Vil ha igjen»-knapp, tabell, Rediger, Slett med bekreftelse. |
| F7 | Vinyl: Discogs-søk | `RecordSearch.jsx`, `useDiscogs.js` | Søk → velg treff → release + cover hentes → skjema forhåndsutfylt. |
| F8 | Vinyl: strekkode | `RecordSearch.jsx` | Samme skanner → proxy `/discogs/barcode`. |
| F9 | Vinyl: skjema | `RecordForm.jsx` | Kort kjerne + «Flere detaljer». Goldmine for plate og omslag, format-chips. |
| F10 | Vinyl: liste, filter, sortering | `VinylScreen.jsx`, `RecordFilterBar.jsx`, `useRecordDB.js` | Fritekst + status/sortering, 7 filtre bak «Flere filtre», 6 sorteringer. |
| F11 | Vinyl: detalj | `RecordDetail.jsx` | Fullcover fra egen store, status-veksling Eier/Ønskeliste, tabell, Rediger, Slett. |
| F12 | Vurdering og notater | `shared/components/RatingInput.jsx` | 1–10 korker/plater, tastaturstyrt. Notater som fritekst. |
| F13 | Foto | `shared/components/PhotoCapture.jsx`, `shared/image.js` | Kamera eller galleri, nedskalert til 800 px JPEG. |
| F14 | Sikkerhetskopi | `shared/backup.js`, `ExportImport.jsx` | Én JSON-fil for alt, v1/v2-lesing, atomisk import, 64 MB-tak. |
| F15 | Offline/PWA | `sw.js`, `vite.config.js` | Precache av skallet, SPA-fallback, offline-banner. |
| F16 | Proxy | `cloudflare-worker.js` | Skjuler nøkler, CORS-allowlist, valgfri KV-rate-limit, Discogs-cache. |

**Ikke i appen i dag:** statistikk-visning (tallene regnes ut, men vises ikke, se K-17), lokalt
«har jeg den?»-oppslag, synk, foto-gjenkjenning, påminnelse om sikkerhetskopi.

---

## 2. Funksjonene mot de fire målene

Skala: **God** — dekker målet · **Delvis** — virker, men med klare hull · **Svak** — hjelper lite · **—** ikke relevant.

| Funksjon | Rask registrering | Oversikt | Oppslag i butikk | Vurdering og notater |
|---|---|---|---|---|
| F1 Skall | God: to trykk til «Legg til» | Delvis: bare totaltall | Svak: ingen snarvei til skanning | — |
| F2 Vin-søk | **Svak**: bare navnet fylles inn | — | Svak: treff merkes ikke «har»/«ønske» | — |
| F3 Vin-strekkode | **Svak**: Vinmonopolet-API-et har ikke EAN (K-04), og koden lagres ikke (K-03) | — | **Svak**: slår aldri opp i egen samling | — |
| F4 Vin-skjema | Svak: alt på én lang side | — | — | God: korker, notater, matpar, vil ha igjen |
| F5 Vin-liste | — | Delvis: søk dekker ikke land/type/årgang/plassering (K-08) | Delvis: fritekstsøk virker uten nett | — |
| F6 Vin-detalj | — | Delvis: status vises ikke (K-11) | Svak: ingen «kjøpt nå»-knapp | God |
| F7 Discogs-søk | **God**: autofyll med cover | — | Svak: treff merkes ikke, CD/kassett blandes inn (K-09) | — |
| F8 Vinyl-strekkode | God når proxyen virker | — | **Svak**: slår aldri opp i egen samling, og skannet kode kan gå tapt (K-02) | — |
| F9 Vinyl-skjema | God: kort kjerne | — | Svak: ingen duplikatadvarsel (K-02) | God: Goldmine x2, vurdering, notater |
| F10 Vinyl-liste | — | God: tiår, tilstand, sjanger, format | Delvis: søk dekker katalognr., ikke strekkode/år (K-08) | — |
| F11 Vinyl-detalj | — | God | Delvis: status-veksling finnes | God |
| F12 Vurdering | — | Delvis: sortering på vurdering | — | God |
| F13 Foto | Delvis: manuelt bilde, ingen gjenkjenning | — | — | — |
| F14 Sikkerhetskopi | — | — | — | — (men den eneste vernet mot datatap, se K-01) |
| F15 Offline | — | God: lista virker uten nett | God: lokal data er tilgjengelig i butikken | — |

**Sammendrag per mål**

- **Rask registrering — vinyl god, vin svak.** Discogs fyller inn nesten alt. Vin får bare et
  navn, og skjemaet er en lang side. Strekkode på vin virker ikke (K-04).
- **Oversikt — delvis.** Vinyl-filtrene er gode. Vin-søket finner ikke land, type eller årgang.
  Statistikk regnes ut i begge hooks, men vises ingen steder.
- **Oppslag i butikk — dårligst dekket.** Dette er det største hullet. Skanneren slår bare opp i
  Vinmonopolet/Discogs, aldri i egen samling. Søketreff sier ikke om du alt har eller ønsker
  deg varen. Duplikatadvarselen fra ADR-7 ble aldri laget. Vin lagrer aldri strekkoden, så et
  slikt oppslag kan heller ikke bygges for vinene som alt finnes. Data og offline-støtte er der;
  bare koblingen mangler.
- **Vurdering og notater — godt dekket** for begge samlinger.

---

## 3. Feil og mangler

Alvorlighet etter `bugreview`-skalaen: **Kritisk** (krasj/sikkerhet) · **Høy** (feil data, dårlig
brukeropplevelse) · **Medium** (kilde til fremtidige feil) · **Lav** (kvalitet/ytelse).
Ingen nye kritiske funn.

---

### K-01 [Datapersistering] Appen ber aldri om varig lagring, og minner ikke om sikkerhetskopi

**Fil:** `src/shared/idb.js` (linje 63–93), `src/main.jsx` (hele) — kallet mangler
**Alvorlighet:** Høy
**Status:** ✅ fikset 2026-12-20 — `src/shared/backupStatus.js`, `BackupReminder.jsx`,
`StorageStatus.jsx`. Ber om varig lagring ved første lagring, import, eksport og ved oppstart
når det finnes data. Innstillinger viser lagringsstatus og «sist sikkerhetskopiert». Lista viser
en påminnelse (med nedlasting med ett trykk) når det aldri er tatt sikkerhetskopi og samlingen
har minst 5 oppføringer, eller når det har kommet endringer og siste sikkerhetskopi er over 30
dager gammel. «Senere» skjuler påminnelsen i 7 dager.
**Verifisert:** grep etter `persist`/`storage.estimate` i `src/`: ingen treff. I nettleseren:
`navigator.storage.persisted()` → `false`.

All data ligger bare i IndexedDB på telefonen, uten konto og uten sky. Uten
`navigator.storage.persist()` regnes lagringen som «best effort», og Chrome kan slette den når
telefonen får lite plass. Chrome gir ofte varig lagring automatisk til installerte PWA-er, men
appen spør aldri og viser ikke status. Det eneste vernet er en manuell eksport som ingenting
minner om. Tapet kan ikke angres.

**Forslag:** Kall `navigator.storage.persist()` ved første lagring. Vis status og dato for siste
eksport i Innstillinger. Lagre `lastExportAt` (i `localStorage` med try/catch) og vis et diskret
varsel når samlingen har endret seg og det er mer enn 30 dager siden siste eksport.

---

### K-02 [Funksjon] «Har jeg den?» finnes ikke: skanning og søk ser aldri i egen samling

**Fil:** `src/wine/components/WineSearch.jsx` (19–23, 76–84),
`src/vinyl/components/RecordSearch.jsx` (25–43, 91–111), `src/vinyl/VinylScreen.jsx` (30–34),
`src/vinyl/useDiscogs.js` (46)
**Alvorlighet:** Høy (målet «oppslag i butikk»)
**Verifisert:** kodelest + grep. `discogsId` brukes i UI-et bare i `RecordForm.jsx:57` (for å
åpne «Flere detaljer»). Ingen kode sammenligner treff med `records` eller `wines`.

1. `handleBarcode` sender EAN rett til proxyen. Den slår aldri opp `barcode` i egen samling
   først. Det lokale oppslaget ville virket uten nett også.
2. Søketreff (Vinmonopolet og Discogs) merkes ikke med «I samlingen» eller «På ønskelista».
3. ADR-7 punkt 5 («advarsel ved lagring med en `discogsId` som allerede finnes») er ikke laget,
   selv om indeksen `discogsId` ble opprettet for nettopp dette (`idb.js:43`).
4. Ved strekkodeoppslag på vinyl kommer `barcode` fra Discogs' første identifikator
   (`cloudflare-worker.js:160–168`), ikke fra koden du skannet. Har utgivelsen flere koder,
   eller er barcode-feltet tomt, kan et senere oppslag på samme kode bomme.

**Forslag:** En delt `findLocalMatches({ ean, discogsId, vinmonopoletId, text })` over begge
samlinger. Skanneren viser lokale treff først («Du har denne · Eier · VG+» / «På ønskelista»),
deretter eksterne. Søkelister får merke. `RecordSearch.choose` setter `barcode: scannedEan` når
oppslaget kom fra skanning. Duplikatadvarsel før lagring.

---

### K-03 [Datamodell] Vin-strekkoden lagres aldri

**Fil:** `src/wine/components/WineSearch.jsx` (19–23), `src/wine/useVinmonopolet.js` (12–22),
`src/wine/components/WineForm.jsx` (ikke noe felt), `src/wine/wineSchema.js` (77)
**Alvorlighet:** Høy
**Verifisert:** kodelest + grep: `barcode` finnes i `wineSchema` og i ingen vin-komponent.

Feltet `barcode` finnes i vin-modellen, men den skannede EAN-en sendes ikke videre (`mapProduct`
har ikke feltet), og skjemaet har ikke noe felt for den. Alle viner har derfor
`barcode: null`. Selv når K-02 er løst, kan en vin ikke finnes igjen ved skanning.

**Forslag:** Ta vare på `ean` i `WineSearch` og send den med til `onSelect`/`onManual`
(`{ initial: { ...product, barcode: ean } }`). Legg et strekkodefelt under «Flere detaljer» i
vin-skjemaet. Når en skanning ikke gir treff hos Vinmonopolet, åpne skjemaet med strekkoden
ferdig utfylt, i stedet for bare «Legg til manuelt».

---

### K-04 [Worker] Vin-strekkoderuten bruker en parameter API-et ikke har

**Fil:** `cloudflare-worker.js` (402–408)
**Alvorlighet:** Høy
**Verifisert:** kodelest. Workerens egen kommentar sier at API-et ikke har noen EAN-parameter.
**Ikke verifisert live** (krever Vinmonopolet-nøkkelen). Overlatt til økt C.

`details-normal?ean=…&maxResults=25` uten `productShortNameContains`. Én av to ting skjer:
ingen treff, så skanning på vin aldri virker, eller API-et ignorerer den ukjente parameteren og
gir de 25 første produktene i katalogen. Da får brukeren 25 tilfeldige viner som «treff» for
flaska de holder i hånda. Det andre er verst, fordi det ser ut som det virker.

**Forslag:** Økt C sjekker svaret live med én skannet EAN. Inntil en ekte EAN-kilde finnes:
la vin-skanning bare slå opp lokalt (K-02) og åpne skjemaet med strekkoden ferdig utfylt
(K-03). Fjern eller deaktiver `/barcode` i Workeren.

---

### K-05 [React] Dobbelttrykk på «Lagre» lagrer to ganger og går to skjermer tilbake

**Fil:** `src/wine/components/WineForm.jsx` (15–23), `src/vinyl/components/RecordForm.jsx`
(73–82), `src/wine/WineScreen.jsx` (21–28), `src/vinyl/VinylScreen.jsx` (30–34),
`src/wine/useWineDB.js` (129–133)
**Alvorlighet:** Medium
**Verifisert i nettleser:**
- Vin, `form.requestSubmit()` to ganger: tellelinja viste «2 viner», to kort, men én rad i
  IndexedDB. React advarte om duplikatnøkkel (`Encountered two children with the same key`).
  Spøkelseskortet forsvinner først ved reload.
- Vinyl, samme test: begge lagringene kjørte `history.back()`, og appen havnet på **vin**-sidens
  «Legg til» (ett steg for langt, og i feil samling).
- Vin uten bilde, to klikk 120 ms fra hverandre: ingen feil. Skjemaet var alt borte.

Det er altså bare et problem når lagringen er treg. Den er treg på vinyl med cover:
`prepare()` lager miniatyren med canvas før `put`, og det tar merkbar tid på telefon. Årsaken:
skjemaet har ingen «lagrer»-tilstand, og `save` bruker `wines` fra closure, så andre kall tror
også at vinen er ny (`addWine` legger til i stedet for å erstatte i state).

**Forslag:** `saving`-tilstand i skjemaet som deaktiverer «Lagre» til `onSave` er ferdig. I
tillegg bør `addWine` gjøre upsert i state (`findIndex` slik `saveRecord` gjør), så state ikke
kan få duplikater.

---

### K-06 [React] Lagring, sletting og veksling har ingen feilhåndtering

**Fil:** `src/wine/WineScreen.jsx` (21–28, 36–40), `src/vinyl/VinylScreen.jsx` (30–34, 48–52),
`WineForm.jsx` (22), `RecordForm.jsx` (81)
**Alvorlighet:** Medium
**Verifisert:** kodelest. Ingen `try/catch` og ingen feil-UI på noen av skrivestiene.
`onSave(...)` kalles uten `await` fra skjemaene.

Feiler `put` (lagring full, `QuotaExceededError`, basen blokkert av en annen fane), blir det en
uhåndtert promise-avvisning. Skjemaet blir stående, og brukeren får ingen beskjed. Det samme
gjelder sletting og «Vil ha igjen»/status-veksling.

**Forslag:** `try/catch` i `save` og i slett/veksle-handlerne, med en melding med `role="alert"` i
skjemaet («Klarte ikke å lagre. Ingenting ble endret.»). Kombiner med K-05.

---

### K-07 [React] Laste- og feiltilstand fra databasen vises aldri

**Fil:** `src/wine/useWineDB.js` (110–122), `src/vinyl/useRecordDB.js` (179–195),
`src/wine/WineScreen.jsx` (70–86), `src/vinyl/VinylScreen.jsx` (92–109)
**Alvorlighet:** Medium
**Verifisert:** grep. `loading` og `error` fra hookene leses ingen steder.

Kan ikke `openDB()` åpne basen (privat modus, blokkert oppgradering, korrupt profil), viser
appen «Kjelleren er tom» og «Ingen plater ennå». Det ser ut som all data er borte, og kan få
brukeren til å importere på nytt eller gi opp. Ved kald oppstart vises tomtilstanden også i
øyeblikket før `getAll()` svarer (kodelest, ikke målt på telefon).

**Forslag:** Skjermene får `loading` og `error`. Vis ingenting eller en skjelett-liste mens det
lastes. Ved feil: «Fikk ikke åpnet samlingen. Dataene er trolig fortsatt der — lukk andre faner
med appen og last inn på nytt.»

---

### K-08 [Forretningslogikk] Fritekstsøket i samlingen dekker for få felt

**Fil:** `src/wine/useWineDB.js` (74–80), `src/vinyl/useRecordDB.js` (129–136)
**Alvorlighet:** Medium (målene oversikt og butikk)
**Verifisert i Node:** én vin med land «Italia», type «Rødvin», årgang 2019, plassering
«Hylle 3» og en strekkode gir **0 treff** på hvert av disse ordene. En plate med land «US»,
år 1959, hylleplass «Kasse 2» og strekkode gir 0 treff på hvert. Katalognummer gir treff.

**Forslag:** Ta med `country`, `type`, `vintage`, `cellarLocation`, `barcode`, `supplier` (vin) og
`country`, `releaseYear`, `originalYear`, `storageLocation`, `barcode` (vinyl) i søketeksten.
Normaliser bort diakritiske tegn, så «rose» finner «Rosévin».

---

### K-09 [Worker] Discogs-søket filtrerer ikke på vinyl

**Fil:** `cloudflare-worker.js` (430)
**Alvorlighet:** Medium (målet rask registrering)
**Verifisert:** kodelest. Søket sender bare `type=release`. Discogs' søke-API har en
`format`-parameter. Ikke kjørt live, fordi proxyen ikke virker ennå.

Søk på et album gir CD-, kassett- og digitale utgaver om hverandre med vinylen, alle 25 treff
fra samme liste. Brukeren må lese formatlinja på hvert treff for å finne LP-en.

**Forslag:** Legg til `&format=Vinyl` på både søk og strekkodeoppslag. Fall tilbake til et søk
uten filter hvis det gir null treff.

---

### K-10 [Worker/UI] Feiltyper skilles ikke: alt blir «Fikk ikke kontakt»

**Fil:** `cloudflare-worker.js` (413), `src/wine/components/WineSearch.jsx` (56–63),
`src/vinyl/components/RecordSearch.jsx` (6–9, 76–85)
**Alvorlighet:** Medium (gjør live-feilen vanskelig å feilsøke)
**Verifisert:** kodelest.

- Vinmonopolet-ruten sender oppstrøms status rett videre (`json(..., res.status)`). En
  ugyldig `VINMONOPOLET_KEY` gir derfor **401 til klienten**, akkurat som et feil app-token.
  Bare feltet `error` skiller dem (`upstream_error` mot `unauthorized`). Discogs-ruten gjør det
  riktig og mapper til 502 (`upstreamFailure`).
- Klienten viser samme melding for 401 (feil token), 429 (rate-limit), nettverksfeil og
  oppstrøms nede. Brukeren kan ikke se forskjell på «prøv igjen» og «feil oppsett».
- `RecordSearch` tolker alle 503-svar som «ikke satt opp».

**Forslag:** Vinmonopolet-ruten mapper 401/403 til 502 `upstream_auth`, som Discogs-ruten.
Klienten viser egne meldinger for `unauthorized` (oppsett), 429 (vent litt) og nettverk.
Legg til en liten diagnoselinje i Innstillinger (proxy konfigurert ja/nei, siste feilkode).
Den ville spart tid i økt C.

---

### K-11 [UI] Vin-detaljen viser ikke status og kan ikke flytte en vin fra ønskeliste

**Fil:** `src/wine/components/WineDetail.jsx` (14–112), `src/wine/WineScreen.jsx` (30–42)
**Alvorlighet:** Medium
**Verifisert:** kodelest. Ingen rad og ingen kontroll for `status` eller `tastedAt`.

Vinyl-detaljen har Eier/Ønskeliste-veksling. Vin-detaljen viser verken om vinen er «smakt» eller
«ønske», eller når den ble smakt. Står du i butikken og kjøper en ønskevin, må du gjennom hele
redigeringsskjemaet for å endre status. Henger sammen med det kjente funnet om ønskeliste-merke
på vin-kortet.

**Forslag:** Samme `SegmentedToggle` som i `RecordDetail`, og en rad «Smakt: dato».

---

### K-12 [Validering] Ugyldige tall forkastes uten beskjed

**Fil:** `src/wine/wineSchema.js` (17, 70, 89–90), `src/vinyl/recordSchema.js` (51–64),
`WineForm.jsx` (65–71), `RecordForm.jsx` (120–139)
**Alvorlighet:** Lav
**Verifisert i Node:** årgang `202` → `null`, «drikk innen» `30` → `null`, utgivelsesår `2031` →
`null`. Skjemaet viser verdien mens du skriver, men lagrer tomt uten et ord.

**Forslag:** Sett `min`/`max` på feltene og vis en feilmelding ved feltet før lagring. Ikke la
saneringen i skjemaet stå som eneste kontroll.

---

### K-13 [Ytelse] Vinetiketter ligger inline i fullstørrelse og brukes som listeminiatyr

**Fil:** `src/wine/useWineDB.js` (35–38), `src/wine/components/WineCard.jsx` (9–10),
`docs/ARCHITECTURE.md` ADR-4
**Alvorlighet:** Lav nå (lite brukt), Medium med 100+ viner med bilde
**Verifisert:** kodelest. Bevisst valg i ADR-4.

Hver `getAll()` ved oppstart henter alle etikettbilder (80–140 kB hver), og lista tegner
800 px-bilder i 56 px-ruter. Vinyl løste dette med miniatyr og egen store.

**Forslag:** Når skjemaet uansett får v3 (se K-18): `labelThumbBase64` inline + `labels`-store,
etter mønsteret fra `covers`. Krever et migreringstrinn v2→v3, som stigen i `idb.js` støtter.

---

### K-14 [Import] To hjørnetilfeller i lesingen av sikkerhetskopier

**Fil:** `src/shared/backup.js` (168–184), `src/wine/wineSchema.js` (104–107)
**Alvorlighet:** Lav
**Verifisert i Node:**
- `{"wines":[],"records":[{"artist":"a"}]}` uten `version` → tolkes som v1, plater ignoreres →
  «Sikkerhetskopien er tom». Fila har data. Rammer bare håndredigerte filer.
- `normalizeWine({})` godtar en vin uten navn. `normalizeRecord({})` avviser en plate uten
  artist og tittel. En import kan derfor lage tomme «Uten navn»-viner.

**Forslag:** Uten `version`, men med `records`-liste → les som v2. `normalizeWine` avviser rader
uten `name`, som vinyl gjør.

---

### K-15 [UX] Filtrene nullstilles ved bytte mellom Vin og Vinyl

**Fil:** `src/wine/WineScreen.jsx` (16), `src/vinyl/VinylScreen.jsx` (15)
**Alvorlighet:** Lav
**Verifisert:** kodelest. `filters` er lokal state i skjermkomponenten, som avmonteres ved bytte.

**Forslag:** Løft `filters` per samling opp i `App` (eller i en liten `useState` i `useNav`).

---

### K-16 [PWA] Skriftene caches ikke for offline

**Fil:** `index.html` (18–20), `src/sw.js` (7–8)
**Alvorlighet:** Lav
**Verifisert:** byggets precache-liste har 8 oppføringer, ingen fra `fonts.googleapis.com` eller
`fonts.gstatic.com`, og `sw.js` har ingen runtime-rute for dem.

Offline faller Cormorant og IBM Plex tilbake til systemfonten. Hører sammen med ny visuell
identitet (økt D/F): velg fonter og legg dem i `public/` (self-host) samtidig.

---

### K-17 [Kodekvalitet] Død og duplisert kode

**Fil:** se under. **Alvorlighet:** Lav. **Verifisert:** grep (brukes bare i egen fil).

- Ubrukt: `getWine`, `getRecord`, `queryWines`, `queryRecords`, `dbGetWine`, `dbGetRecord`,
  `resetDBCache` («test hook» uten tester), `WINE_KEYS`, `RECORD_KEYS`, og `stats` i begge
  hooks. `stats` er et ferdig grunnlag for statistikk-funksjonen. Behold det, men koble det til.
- Like funksjoner: `dbAddWine` = `dbUpdateWine` (`useWineDB.js:11–23`), `addRecord` =
  `updateRecord` = `saveRecord` (`useRecordDB.js:211–212`).
- `tastedAt`-regelen står to steder: `WineForm.jsx:17–21` og `WineScreen.jsx:22–24`.
- `eslint-disable`-kommentar i `BarcodeScanner.jsx:18`, men prosjektet har ingen linter.

---

### K-18 [Avhengigheter/infrastruktur] Vedlikeholdsgjeld

**Alvorlighet:** Lav. **Verifisert:** `npm outdated`, `git ls-files`, `package.json`.

- `gh-pages` er en ubrukt devDependency. Deploy går via Actions.
- `vite-plugin-pwa` 2.0 og React 19 er ute (major). Ingen hast, men vent ikke for lenge med
  vite-plugin-pwa, siden den følger Vite.
- `shot-corks-a11y.png` og `shot-form-full.png` ligger sporet i repo-roten.
- Ingen automatiske tester eller linter (bevisst i ADR). Hver fase har verifisert med en
  harness som så ble slettet. Rene funksjoner (`create*`, `filterAndSort*`, `parseBackup`,
  `splitCombinedTitle`) kan testes i Node uten oppsett, slik denne analysen gjorde.

---

## 4. Hva koden tåler av de ønskede nye funksjonene

(Bare kodens beredskap. Løsning og kostnad utredes i økt H.)

| Funksjon | Beredskap | Hva som finnes | Hva som mangler |
|---|---|---|---|
| **Statistikk** | Høy | All data ligger i minnet (`getAll`). `stats` regnes alt ut i begge hooks. Rene filterfunksjoner. Felt for pris, verdi, år, tilstand, avspillinger, korker. | Visning. `ratingOf(entry)`-hjelper (ADR-7). Vin-status er norske strenger. `purchaseDate` er fritekst på vin (`purchasedAt` er et *sted*, ikke dato). |
| **Foto-registrering** | Middels | `PhotoCapture` + `compressImage` gir JPEG-data-URL. `proxyClient` + Worker-mønsteret kan få en ny rute med API-nøkkel som Worker-secret. CSP tillater bare proxyen, som er riktig. Skjemaene tar `initial` fra hva som helst via `onOpenForm`. | Proxy-rute, nøkkel, kostnadstak. Workeren har ingen rate-limit live før KV er satt opp, og token i bundelen er ikke autentisering, så en betalt bilde-API bak proxyen trenger et hardt tak. |
| **Synk mellom enheter** | Lav | UUID-id-er. Import er upsert-merge. Cover i egen store (sparer båndbredde). Én atomisk skrivevei i `backup.js`. | `updatedAt` per post (finnes ikke, bare `addedAt`). Sletting er hard (ingen tombstones), så en slettet post kommer tilbake fra den andre enheten. Ingen ekte brukeridentitet (delt token i bundelen). Ingen lagring på serversiden. |

---

## 5. Rangert tiltaksliste

Prioritet etter `tech-debt`-modellen: **(Effekt + Risiko) × (6 − Innsats)**, hver 1–5.
Størrelse: **S** < ½ dag · **M** ½–2 dager · **L** > 2 dager.

| # | Tiltak | Løser | Eff. | Risk | Inns. | Prio | Str. |
|---|---|---|---|---|---|---|---|
| 1 | **Varig lagring + påminnelse om sikkerhetskopi** (`storage.persist()`, «sist eksportert», varsel etter 30 dager) | K-01 | 3 | 5 | 1 | 40 | S |
| 2 | **Skjema: «lagrer»-tilstand + feilmelding** (deaktiver Lagre, try/catch, upsert i `addWine`) | K-05, K-06 | 3 | 4 | 1 | 35 | S |
| 3 | **Laste-/feiltilstand i stedet for falsk «tom samling»** | K-07 | 3 | 4 | 1 | 35 | S |
| 4 | **Bredere samlingssøk** (land, type, år, plassering, strekkode, uten aksenter) | K-08 | 4 | 2 | 1 | 30 | S |
| 5 | **«Har jeg den?»**: skanning og søk ser i egen samling først, merker på søketreff, duplikatadvarsel, lagre skannet EAN på vin og vinyl | K-02, K-03 | 5 | 3 | 3 | 24 | M |
| 6 | **Vin-strekkode: avklar live og slå av den eksterne ruten** til en ekte kilde finnes (sammen med økt C) | K-04 | 3 | 3 | 2 | 24 | S |
| 7 | **Skill feiltyper** i Worker og UI + diagnoselinje i Innstillinger | K-10 | 3 | 3 | 2 | 24 | S |
| 8 | **Discogs `format=Vinyl`** med fallback | K-09 | 3 | 1 | 1 | 20 | S |
| 9 | **Vin-detalj: status-veksling og «smakt»-dato** (+ ønskeliste-merke på kortet, kjent) | K-11 | 3 | 1 | 1 | 20 | S |
| 10 | **Feltvalidering med beskjed** for år og tall | K-12 | 2 | 2 | 1 | 20 | S |
| 11 | **Kortere vin-skjema** (kjerne + «Flere detaljer», som vinyl). Koordiner med økt B/F | kjent | 4 | 1 | 2 | 20 | M |
| 12 | **Minimale tester for rene funksjoner** (Node, ingen nettleser nødvendig) før større endringer | K-18 | 2 | 3 | 2 | 20 | M |
| 13 | **Grunnlag for synk:** `updatedAt` på alle skrivinger + myk sletting (tombstones). Gjøres før synk-arbeidet starter | §4 | 2 | 3 | 3 | 15 | M |
| 14 | **Rydd død kode**, dupliserte save-grener, `gh-pages`, skjermbilder i roten | K-17, K-18 | 1 | 1 | 1 | 10 | S |
| 15 | **Filtre bevares** mellom samlingene | K-15 | 1 | 1 | 1 | 10 | S |
| 16 | **Selvhostede fonter** i precache (samme økt som ny identitet) | K-16 | 1 | 1 | 1 | 10 | S |
| 17 | **Import-hjørnetilfeller** (v2 uten versjon, vin uten navn) | K-14 | 1 | 1 | 1 | 10 | S |
| 18 | **Vin-miniatyrer** (thumb + egen store, migrering v3), helst i samme v3-trinn som nr. 13 | K-13 | 2 | 2 | 4 | 8 | L |

**Foreslått rekkefølge for økt E** (fikser fra A, etter at C har fått søket til å virke):
nr. 1–4 og 6–10 er alle S og kan tas i én økt. Nr. 5 er den viktigste funksjonelle gevinsten
og fortjener egen innsats etterpå. Nr. 13 og 18 hører sammen (ett v3-trinn i `idb.js`) og bør
planlegges sammen med synk i økt H/I, ikke tas alene. Nr. 11 venter på designvalget (D/F).

### De tre viktigste

1. **K-01 Varig lagring og sikkerhetskopi.** Det eneste funnet som kan koste hele samlingen, og
   det kan ikke angres.
2. **K-02/K-03 «Har jeg den?».** Ett av fire mål er nesten ikke dekket. Data, skanner og
   offline-støtte finnes allerede; bare oppslaget mangler.
3. **K-05/K-06/K-07 Skrivestier uten tilstand.** Dobbel lagring, stille feil og en falsk
   «tom samling» undergraver tilliten til at data faktisk er lagret.

## 6. Oppsummering

| Alvorlighet | Antall | Funn |
|---|---|---|
| Kritisk | 0 | — |
| Høy | 4 | K-01, K-02, K-03, K-04 |
| Medium | 7 | K-05, K-06, K-07, K-08, K-09, K-10, K-11 |
| Lav | 7 | K-12, K-13, K-14, K-15, K-16, K-17, K-18 |
| **Sum** | **18** | |

Verifisert i nettleser: K-01, K-05. I Node: K-08, K-12, K-14. Bygg: K-16. Grep/kodelest: resten.
Ikke verifisert live (krever nøkkel): K-04, K-09.

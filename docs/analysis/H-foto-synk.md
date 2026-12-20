# H — Foto-registrering og synk mellom enheter

**Status:** Foreslått · **Dato:** 2026-12-20 · **Økt:** H (Opus 5.5) · **Avgjøres av:** Peter Hegg
**Grunnlag:** `docs/analysis/A-funksjoner.md` §4, `docs/ARCHITECTURE.md` (ADR-1…8), `docs/DEPLOY.md`,
`cloudflare-worker.js`, `src/shared/{proxyClient,backup,idb,image}.js`, `PhotoCapture.jsx`.
Priser og API-fakta for Claude er hentet fra platform.claude.com 2026-12-20 (kilder nederst), ikke fra hukommelsen.

Bare utredning. Ingen appkode er endret.

---

## 0. Kort fortalt

| | Anbefaling | Størrelse | Gratis og uten nye nøkler? |
|---|---|---|---|
| **H1 Foto-registrering** | Claude via Workeren, med strukturert svar, og deretter oppslag mot Vinmonopolet/Discogs med det som ble lest. Hardt tak i tre lag. | **M** | **Nei.** Krever Anthropic-konto, kreditt og API-nøkkel. Venter på ditt ja. |
| **H2 Datamodell for synk** (`updatedAt`, slettemerker, enhets-id) | Gjøres først. Forutsetning for all synk. Bakoverkompatibel, rører ikke `wines`. | **M** | **Ja.** Kan bygges i oppgave I. |
| **H3 Synk, trinn 1** | Flett-import av sikkerhetskopi + «Send til annen enhet» via Android-delingsarket. | **S** (oppå H2) | **Ja.** Kan bygges i oppgave I. |
| **H3 Synk, trinn 2** | Automatisk synk via en Durable Object i den Workeren du alt har, med synkkode og ende-til-ende-kryptering. | **M–L** | Ingen ny konto eller betalt tjeneste, men krever Worker-deploy (ditt ja). |

Pris for foto-registrering med standardmodellen (Claude Opus 5.5) og bildet appen lager i dag:
**under 0,5 øre (Haiku 5.5) til ca. 16 øre (Opus 5.5) per bilde**. Se §1.4.

---

## 1. Foto-registrering

### 1.1 Kontekst

Målet er «rask registrering»: ta bilde av vinetikett eller plateomslag, og få feltene fylt ut.

Det som finnes i dag:

- `PhotoCapture` gir én JPEG-data-URL, skalert med `compressImage` til **maks 800 px bredde, kvalitet 0,7** (`image.js`). Canvas-omkodingen fjerner EXIF, også GPS-posisjon.
  - Vinetikett, stående 3:4: **800 × 1067 px**, ca. 100–140 kB som base64.
  - Plateomslag, kvadrat: **800 × 800 px**.
- Skjemaene tar `initial` fra hva som helst via `onOpenForm`, så et tolket bilde kan åpne et ferdig utfylt skjema.
- Workeren tar bare `GET` i dag, og CORS tillater bare `GET, OPTIONS`.
- **Ingen rate-limit er aktiv live.** `RATE_LIMIT_KV` er ikke bundet (`wrangler.toml`), så `overRateLimit` returnerer alltid `false`.
- **App-tokenet er ikke autentisering.** `VITE_APP_TOKEN` ligger i bundelen, og hvem som helst kan hente det ut. En betalt bilde-API bak Workeren må derfor ha et tak som holder selv om noen andre har både URL og token.
- Strekkode er fortsatt raskeste vei for vin (Open Food Facts) og vinyl (Discogs). Foto er for det strekkoden ikke dekker: viner uten EAN eller med ukjent EAN, eldre plater uten strekkode, og ønskeliste-ting man ser i butikk.

### 1.2 Alternativer

**A. Claude vision via Workeren.** Appen sender bildet til en ny Worker-rute `POST /vision/label`. Workeren holder API-nøkkelen og kaller Claude med et JSON-skjema (`output_config.format`, `type: "json_schema"`). Svaret er felt, ikke fritekst.

**B. Gratis OCR i nettleseren (Tesseract.js).** WASM-OCR på telefonen, uten nett og uten kostnad. Gir rå tekst. Feltene må gjettes ut av teksten med egne regler.

**C. Oppslag etterpå mot Vinmonopolet/Discogs.** Ikke en leser i seg selv, men et steg etter A eller B. Det som ble lest (produsent + navn + årgang, eller artist + tittel + katalognummer) går inn i søket som finnes alt. Treffet gir de rike feltene: pris, land, distrikt, varenummer; eller pressing, plateselskap og cover.

Vurdert og forkastet:

- **Chrome sin innebygde `TextDetector`** (Shape Detection API). Står bak et eksperimentelt flagg på Android og kan ikke brukes i en vanlig PWA.
- **Chrome sin innebygde KI (Gemini Nano).** Ikke tilgjengelig for nettsider på Android-telefoner generelt.
- **Google Cloud Vision eller Gemini.** Ville vært en ny konto hos en ny leverandør, med samme kostnadstak-problem som A. Gir ingenting A ikke gir.

| | A: Claude via Worker | B: Tesseract.js lokalt | C: Oppslag etterpå (med A eller B) |
|---|---|---|---|
| Nøyaktighet, vinetikett | **Høy.** Leser stilisert skrift, buet etikett, gotisk og kursiv. Skiller produsent, cuvée og appellasjon. | **Lav.** Vanlig OCR feiler på dekorative fonter, buede flater og gull-på-mørkt. Gir tekstbiter, ikke felt. | Løfter A fra «lest» til «verifisert». Med B blir det ofte for få ord til et treff. |
| Nøyaktighet, plateomslag | **Middels til høy.** Leser artist og tittel når de står på forsiden. Kan ikke lese det som ikke står der. | **Svært lav.** Omslag er ofte bilde uten tekst eller med kunstnerisk typografi. | Katalognummer fra platelabel eller rygg gir eksakt pressing på Discogs. |
| Kostnad | Se §1.4. Fra ca. 0,04 til 1,46 USD per 100 bilder. | 0 | 0 (Vinmonopolet: egen nøkkel du har. Discogs: ditt token, 60 søk/min.) |
| Offline | Nei | Ja | Nei |
| Ny pakke/nedlasting | `@anthropic-ai/sdk` i Workeren (ikke i appen) | `tesseract.js` + språkdata, flere MB som må lastes ned eller precaches | Ingen |
| Nye nøkler/kontoer | Anthropic Console-konto, kreditt, API-nøkkel | Ingen | Ingen |
| Personvern | Bildet sendes til Anthropic (se §1.6) | Bildet forlater ikke telefonen | Bare søketekst går ut, som i dag |
| Kompleksitet | Middels: ny rute, tak, skjema, gjennomgangsskjerm | Middels: tung pakke, tekstheuristikk som aldri blir god | Lav: søkene finnes allerede |
| Størrelse | M | M | S |

### 1.3 Avveining

- B er gratis, men løser ikke oppgaven. En vinetikett er laget for å være vakker, ikke maskinlesbar. Rå OCR-tekst som brukeren må plukke felt ut av, er tregere enn å skrive navnet i søkefeltet. B legger dessuten flere MB til en app som i dag er liten.
- A er den eneste som gir **felt** direkte. Kostnaden per bilde er lav nok til at den ikke er det avgjørende, med ett forbehold: taket må være hardt, fordi Workeren i praksis er åpen (§1.5).
- C skal alltid være med. Det Claude leser kan være riktig, men Vinmonopolets data er fasit for pris og varenummer, og Discogs er fasit for pressing og cover. C gjør også at et halvveis lest bilde blir nyttig: «Barolo 2019 Vietti» er nok til et treff.

### 1.4 Kostnad per bilde, regnet ut fra bildet appen faktisk sender

**Bildetokens.** For Claude 4.7 og nyere (alle tre modellene under) koster et bilde
`⌈bredde / 28⌉ × ⌈høyde / 28⌉` tokens. Bilder over 2 576 px langside eller 4 784 tokens skaleres ned først.

| Bilde | Regnestykke | Bildetokens |
|---|---|---|
| Vinetikett i dag, 800 × 1067 | 29 × 39 | **1 131** |
| Plateomslag i dag, 800 × 800 | 29 × 29 | **841** |
| Eventuell analysekopi, 1200 × 1600 | 43 × 58 | 2 494 |

**Antakelser for resten av kallet:** ca. 500 tokens systemprompt og JSON-skjema (anslått, nyere tokenizer), og ca. 400 tokens ut (JSON-svar pluss tenking på lav effort; anslått, må måles). Sum inn for en etikett i dag: ca. 1 650 tokens.

**Priser** (platform.claude.com, 2026-12-20): Haiku 5.5 $0,10 / $0,50 per million tokens inn/ut (under 100 000 tokens per kall, som vi alltid er). Sonnet 5.5 $2 / $10. Opus 5.5 $4 / $20.

| Modell | Per bilde (800 px) | Per 100 | Per 1 000 | Per 1 000 med 1200 px-kopi |
|---|---|---|---|---|
| Claude Haiku 5.5 (`claude-haiku-5-5`) | $0,00037 | $0,04 | **$0,37** | ca. $0,50 |
| Claude Sonnet 5.5 (`claude-sonnet-5-5`) | $0,0073 | $0,73 | **$7,30** | ca. $10 |
| **Claude Opus 5.5** (`claude-opus-5-5`, standard) | $0,0146 | $1,46 | **$14,60** | ca. $20 |

I kroner, med antatt kurs 11 kr/USD: Opus 5.5 ca. 16 øre per bilde, 160 kr per 1 000. Haiku 5.5 under 0,5 øre per bilde.

Til sammenligning: en personlig samling på 300 viner og 300 plater, alt registrert med foto, koster ca. $9 med Opus 5.5 og ca. $0,20 med Haiku 5.5. Det er engangskostnaden for hele samlingen.

**Verste tilfelle per kall** (styrer taket): Workeren skalerer ikke, men avviser bilder over 1,5 MB, og Claude skalerer ned til maks 4 784 bildetokens. Med `max_tokens: 2000` blir verste kall for Opus 5.5: 5 300 × $4/M + 2 000 × $20/M ≈ **$0,06**. For Haiku 5.5 ≈ $0,0015.

**Modellvalg.** Prosjektets standard er Opus 5.5. Haiku 5.5 er 40 ganger billigere, men om den leser etiketter godt nok er ikke testet. Valget er ditt. Forslag: oppgave I lager et lite testsett (20 egne etikettbilder + 10 omslag med fasit), kjører begge, og legger tallene fram før du velger. Det koster under $0,50.

Lav pris betyr også at en større analysekopi (1200 px) er et rimelig grep hvis 800 px viser seg å være for lite for småskrift som årgang og appellasjon. Testsettet avgjør det også.

### 1.5 Hardt kostnadstak

Workeren er åpen for alle som henter URL og token ut av bundelen. Taket kan derfor ikke stole på klienten. Tre uavhengige lag, så ett feil ikke er nok:

| Lag | Hva | Gratis? | Hvorfor |
|---|---|---|---|
| **1. Anthropic-kontoen** | Forhåndsbetalt kreditt (min. $5) **uten automatisk påfyll**, pluss en månedlig spend limit i Console (f.eks. $5). Når grensen nås, svarer API-et med feil til neste måned. | Ja (innstilling) | Det absolutte taket. Kan ikke omgås fra Workeren eller appen. |
| **2. Workeren, eksakt teller** | En Durable Object (SQLite, finnes på Workers Free) teller kall per døgn og per måned, f.eks. maks 30/døgn og 300/måned. Over grensen: `429 vision_quota`, før Claude kalles. | Ja (Workers Free: 100 000 kall/døgn) | KV er ikke eksakt (eventually consistent), og Cloudflares rate-limit-binding er bare omtrentlig og per lokasjon. En Durable Object er én tråd, så telleren er eksakt. |
| **3. Per kall** | Bare `POST`, `Content-Type: image/jpeg`, maks 1,5 MB, JPEG-signatur sjekkes. `max_tokens` fast. Ingen fritekst-prompt fra klienten; prompt og skjema ligger i Workeren. Per-IP-grense (KV når den bindes). | Ja | Gjør verste kall kjent ($0,06 med Opus 5.5) og hindrer at ruten brukes som en generell Claude-proxy. |

Med 300 kall/måned og verste kall på $0,06 kan Workeren aldri bruke mer enn $18 i måneden med Opus 5.5. Spend limit på $5 stopper det lenge før. Normal bruk er noen få kroner.

Merk: hvis Cloudflare-kontoen din er på **Workers Paid** ($5/mnd), faktureres overforbruk på Cloudflare-siden i stedet for å stoppe. På **Workers Free** stopper alt ved grensen. Sjekk hvilken plan kontoen står på (Cloudflare-dashbordet → Workers → Plans).

### 1.6 Personvern

- Bildet sendes til Anthropic via din Worker. Ifølge Anthropics dokumentasjon brukes bilder sendt til API-et ikke til trening, og innhold i API-kall lagres ikke som standard (sjekk vilkårene for kontoen din). Opus 5.5, Sonnet 5.5 og Haiku 5.5 står ikke på listen over modeller som krever 30 dagers lagring.
- Ingen EXIF eller GPS følger med: `compressImage` tegner på canvas og koder om.
- Bakgrunnen i bildet kan vise ting man ikke tenkte på (ansikter, kvitteringer, dokumenter). Gjennomgangsskjermen bør si «Bildet sendes til Claude for å lese teksten».
- Workeren skal ikke logge bildet eller svaret. Bare status og tokenbruk.
- Det som lagres lokalt, er det samme som i dag: bildet du tok, i posten (vin) eller `covers` (vinyl).

### 1.7 Anbefaling — ADR-H1: Foto-registrering

**Beslutning (foreslått):** A + C. Claude vision bak Workeren med strukturert svar, så automatisk søk mot Vinmonopolet/Discogs med det som ble lest. B forkastes.

Flyt i appen:

1. «Legg til» → **«Fra bilde»** (ved siden av «Skann strekkode» og søk).
2. `PhotoCapture` tar bildet (samme komponent, samme 800 px-kopi som lagres).
3. Appen sender kopien til `POST /vision/label?kind=wine|record`.
4. Workeren sjekker taket (§1.5), kaller Claude og returnerer bare feltene i skjemaet.
5. Appen søker automatisk mot Vinmonopolet (vin) eller Discogs (vinyl, med ditt token) med det som ble lest.
6. Brukeren ser **treffene øverst og det som ble lest under**, og velger. Ingenting lagres uten et trykk på «Lagre».
7. Velges et treff, åpnes skjemaet som i dag fra søk. Velges «Bruk det som ble lest», åpnes skjemaet med de leste feltene. Bildet følger med i begge tilfeller.

Workerens kall til Claude (detaljer avgjøres i oppgave I, med `claude-api`-skillen):

- Offisiell SDK `@anthropic-ai/sdk` i Workeren (ny pakke: krever ditt ja).
- Modell: `claude-opus-5-5` som standard, eller den du velger etter testsettet.
- Strukturert svar med `output_config: { format: { type: "json_schema", schema } }`. Ikke tvungen verktøybruk (`tool_choice: any/tool` gir 400 på Opus 5.5).
- `output_config.effort: "low"`. Tenking kan ikke slås av på Opus 5.5; lav effort er kontrollen.
- Sjekk `stop_reason` før svaret leses: `refusal` og `max_tokens` gir ingen gyldig JSON.
- Server-side fallback ved avslag (`fallbacks: "default"` med beta `server-side-fallback-2026-07-01`) for Opus 5.5/Sonnet 5.5. Finnes ikke for Haiku 5.5.
- Skjemaet har bare felt appen allerede har, alle valgfrie: vin (`producer`, `name`, `vintage`, `country`, `region`, `subregion`, `grapes`, `type`, `alcoholPct`, `volumeLitre`) og vinyl (`artist`, `title`, `label`, `catalogNumber`, `releaseYear`, `country`). Pluss `confidence` per felt (`high|low`), så usikre felt kan markeres.
- Svaret går gjennom `normalizeWine`/`normalizeRecord` (sanering) før det når skjemaet, akkurat som en importfil.

**Konsekvenser**

- Lettere: registrering av vin uten strekkode og eldre plater på 2–3 trykk.
- Vanskeligere: første betalte avhengighet. Workeren går fra «bare GET» til også `POST`; CORS og token-port må utvides med omhu. Ny Durable Object-klasse i `wrangler.toml`.
- Å revidere: modellvalget etter testsettet; om 800 px er nok.

**Størrelse: M.** Worker-rute + DO-teller + skjema (S–M), app: «Fra bilde»-flyt og gjennomgangsskjerm (M), testsett (S).

### 1.8 Dette må du gjøre eller godkjenne — foto

| # | Hva | Type | Kostnad |
|---|---|---|---|
| 1 | **Godkjenne** at appen tar i bruk Claude API (betalt tjeneste). | Ja/nei | — |
| 2 | Opprette konto i **Claude Console** (platform.claude.com). Det er en egen konto, ikke det samme som claude.ai. | Ny konto | Gratis |
| 3 | Kjøpe kreditt (minimum $5). **Slå av automatisk påfyll.** | Betaling | $5 |
| 4 | Sette **månedlig spend limit** (f.eks. $5) under Spend limits i Console. | Innstilling | — |
| 5 | Lage en **API-nøkkel** og legge den i Workeren selv: `wrangler secret put ANTHROPIC_API_KEY`. Nøkkelen skal aldri inn i repoet, i appen eller i chatten. | Nøkkel | — |
| 6 | **Godkjenne** ny pakke `@anthropic-ai/sdk` i Workeren. | Ja/nei | Gratis |
| 7 | **Godkjenne** Worker-deploy med Durable Object-teller. | Ja/nei | Gratis på Workers Free |
| 8 | Sjekke at Cloudflare-kontoen er på **Workers Free** (ellers kan overforbruk faktureres i stedet for å stoppe). | Sjekk | — |
| 9 | **Velge modell** etter testsettet: Opus 5.5 (standard) eller billigere Haiku 5.5. | Valg | Testsett < $0,50 |

**Gratis og uten nye nøkler (kan bygges i oppgave I mens du er borte):** ingenting av selve foto-tolkningen. Tesseract (B) er gratis, men er en ny pakke og anbefales ikke. Oppgave I lar foto vente.

---

## 2. Synk mellom enheter

### 2.1 Kontekst

Målet: samme samling på flere enheter, Android først. I dag ligger alt i IndexedDB `vinkjeller-db` v2 på én enhet.

Det koden har, og mangler (A §4):

| Har | Mangler |
|---|---|
| UUID-id-er på alt | `updatedAt` per post. Bare `addedAt` finnes, så «hvem er nyest» kan ikke avgjøres. |
| Import er upsert på `id` i én transaksjon (`backup.js`) | Slettemerker. Sletting er hard (`useRecordDB` sletter fra `records` og `covers`), så en slettet post kommer tilbake fra den andre enheten. |
| Fullbilde av cover i egen store `covers` (ADR-4) | En måte å vite om et cover er endret uten å sammenligne hele bildet. |
| Vin-etikett inline i posten (`labelImageBase64`, 80–140 kB) | Ekte brukeridentitet. App-tokenet er delt og offentlig. |
| Sikkerhetskopi v2 med lesing av v1 | Lagring på serversiden. |

Bindende rammer: `wines` migreres ikke (ADR-3). `DB_NAME` endres ikke. Eksportformatet må være bakoverkompatibelt. Appen skal virke offline som før.

### 2.2 ADR-H2: Datamodell for synk (forutsetning for alle alternativer)

**Beslutning (foreslått):** Tre tillegg, alle additive.

1. **`updatedAt` på hver post.** `createWine`/`createRecord` får `updatedAt: safeIsoDate(partial.updatedAt, addedAt)`. Hver lagring setter den. Gamle poster uten feltet regnes som `updatedAt = addedAt` **ved lesing**; ingen post skrives om. `wines`-storen og indeksene røres ikke.
   - Klokkeskjevhet mellom telefoner: tidsstempelet settes til `max(nå, største updatedAt sett + 1 ms)`. Da taper aldri en redigering mot en eldre fordi klokka gikk feil.
2. **Ny store `tombstones`** (IDB v3): `{ id, collection: "wine"|"record", deletedAt }`. Sletting skriver slettemerket i **samme transaksjon** som slettingen. Ingen opprydding: et merke er under 100 byte, og opprydding etter X dager betyr at en enhet som har vært av lenger, gjenoppliver slettede poster.
3. **Ny store `meta`** (IDB v3): `deviceId` (UUID, lages én gang) og synktilstand (`lastSyncAt`, server-markør).

Oppgraderingsstigen i `idb.js` får ett trinn til, etter samme mønster som v1 → v2:

```
v2 → v3   opprett "tombstones" og "meta"   (rører ikke "wines", "records", "covers")
```

**Flettregel** (én ren funksjon, brukes av alle transportene under): for hver `id`, sammenlign lokal post, innkommende post og slettemerker. Nyest `updatedAt`/`deletedAt` vinner; likt tidspunkt avgjøres av `deviceId` (leksikalsk), så alle enheter kommer til samme svar. Hele posten vinner, ikke enkeltfelt: det er én bruker, og samtidig redigering av samme vin på to telefoner er sjelden. Regelen er idempotent og uavhengig av rekkefølge, så den tåler at samme data kommer to ganger.

**Cover og etikettbilder:** posten får `coverHash`/`labelHash` (SHA-256 av data-URL-en, via WebCrypto). Endres bildet, endres hashen og `updatedAt`. Transporten sender bilder bare når hashen er ukjent hos mottakeren. Lokalt lagres bildene som i dag; vin-etiketten blir liggende inline (ADR-4 gjelder fortsatt).

**Sikkerhetskopifilen:** blir `version: 2` med to **valgfrie** tillegg: `updatedAt` i postene og en `tombstones`-liste på toppnivå. En eldre app leser fila som før og hopper over det den ikke kjenner. (Å heve til `version: 3` ville fått eldre apper til å avvise fila: `parseBackup` avviser høyere versjoner.)

**Import får to moduser:**
- **Gjenopprett** (dagens): fila overskriver, upsert på `id`.
- **Slå sammen** (ny): flettregelen over. Nyere vinner, slettemerker respekteres.

**Størrelse: M.** Berører `idb.js`, begge skjemaer, `useWineDB`, `useRecordDB`, `backup.js`, import-UI. Krever test mot en base som står på v2 med ekte data (samme krav som ADR-3 satte for v1 → v2).

**Gratis og uten nye nøkler: ja.** Kan bygges i oppgave I.

### 2.3 Alternativer for transport

**A. Cloudflare, i Workeren du har.** En Durable Object (SQLite) per synkgruppe lagrer krypterte poster og bilder. Identitet med en **synkkode**: en tilfeldig 256-bits hemmelighet laget på første enhet, vist som QR-kode og tastekode, og lagt inn på neste enhet. Workeren ser bare en hash av koden. Innholdet krypteres på telefonen (AES-GCM, nøkkel avledet fra synkkoden med HKDF i WebCrypto), så Cloudflare lagrer bare chiffertekst.

**B. Ferdig tjeneste: Firebase (Firestore + Firebase Auth) eller Supabase (Postgres + Auth).** Innlogging med Google eller e-postlenke, databasen i skyen, SDK i appen.

**C. Filbasert via sikkerhetskopien.**
- **C1 manuelt:** «Send til annen enhet» lager sikkerhetskopien og åpner Android-delingsarket (`navigator.share` med fil). Du sender den med Quick Share, Google Drive, e-post eller hva du vil. På den andre enheten: «Importer → Slå sammen».
- **C2 automatisk via Google Drive:** appen skriver og leser en fil i Drive-mappen `appDataFolder` (skjult, bare appen ser den) med Google-innlogging i nettleseren. Fletting skjer på telefonen med samme regel.

Vurdert og forkastet: **Cloudflare Access** som innlogging foran Workeren. Innloggingen hviler på en informasjonskapsel på Worker-domenet. Fra `peterhegg.github.io` er det en tredjeparts-informasjonskapsel, som Chrome i økende grad blokkerer, og innloggingssiden fungerer dårlig i en installert PWA. **Cloudflare R2** for bilder: ikke nødvendig når bildene er 10–140 kB og passer i Durable Object-lagringen, og R2 krever trolig betalingskort for å aktiveres (ikke bekreftet på prissiden).

| | A: Cloudflare Durable Object + synkkode + E2E | B: Firebase / Supabase | C1: Fil via delingsark | C2: Google Drive `appDataFolder` |
|---|---|---|---|---|
| **Konfliktløsning** | Flettregelen (§2.2) på telefonen. Serveren beholder nyeste `updatedAt` per post (tidsstempel i klartekst i konvolutten), resten er kryptert. | Firestore: siste skriving vinner per dokument, uten vår regel med mindre vi skriver den selv. Offline-cachen er en *andre* lokal database ved siden av vår. | Flettregelen ved import. | Flettregelen på telefonen. Drive har ingen transaksjoner, men regelen er idempotent, så et kappløp rettes ved neste synk. |
| **Cover/bilder** | Egne krypterte rader per bilde-hash. Sendes bare når hashen mangler. | Firestore-dokument maks 1 MiB, holder for 140 kB. **Cloud Storage for Firebase krever nå Blaze (betalingskort).** Supabase: 1 GB fillagring gratis. | Med i fila (som i dag). Hele fila hver gang. | Egne filer per bilde-hash, eller med i fila. |
| **Innlogging/identitet** | Synkkode (256 bit). Ekte hemmelighet per bruker, ikke i bundelen. Første enhet som tar en gruppe, eier den. Mistes koden, lages en ny gruppe fra en enhet som har dataene. | Google-konto/e-post. Kjent problem: Firebase sin `signInWithRedirect` virker dårlig i nettlesere som deler opp tredjepartslagring, når appen ikke ligger på Firebase Hosting. | Ingen. Du er identiteten. | Google-konto via Google Identity Services. Tilgangstoken varer 1 time; ny stille innlogging ved behov. |
| **Kostnad, gratisnivå** | Workers Free: 100 000 kall/døgn; Durable Object SQLite: 5 GB, 100 000 skrevne rader/døgn. Stopper ved grensen, fakturerer ikke. Langt over behovet. | Firestore: 1 GiB, 50 000 lesinger og 20 000 skrivinger per døgn. Supabase Free: 500 MB database, 1 GB filer, **prosjektet pauses etter ca. en uke uten aktivitet**. | 0 | 0 (bruker din Drive-kvote) |
| **Nye kontoer/nøkler** | Ingen. Cloudflare-kontoen og Workeren finnes. | Ny Firebase- eller Supabase-konto og prosjekt. Konfig i appen. | Ingen | Google Cloud-prosjekt + OAuth-klient-ID (gratis, uten kort). Samtykkeskjerm i testmodus med deg som testbruker. |
| **Nye pakker** | Ingen i appen (WebCrypto er innebygd). | Firebase-SDK (stor) eller `supabase-js`. | Ingen | Googles innloggingsskript fra `accounts.google.com` (lastes fra tredjepart, svekker CSP). |
| **Migrering fra `vinkjeller-db`** | Bare H2. Første synk laster opp alt. | H2 + kopiering til ny modell; to lokale databaser å holde i takt. | Bare H2. | Bare H2. |
| **Offline** | Uendret: lokalt først. Synk ved åpning, når nettet kommer tilbake og på knapp. | Firestore har egen offline-cache, men den erstatter ikke vår. | Fullt offline; synk når du vil. | Som A. |
| **Personvern** | Cloudflare ser bare chiffertekst og tidsstempler. | Data i klartekst hos Google eller Supabase. | Fila går dit du sender den. | Data i din egen Google Drive, ukryptert (kan krypteres som A). |
| **Automatisk?** | Ja | Ja | Nei, to trykk per enhet | Ja |
| **Størrelse** | M–L | L | S | M |

### 2.4 Avveining

- **B passer dårlig.** Den bringer inn en ny leverandør, en stor SDK, en ny lokal database ved siden av vår, og egne svakheter: Supabase pauser et lite brukt prosjekt (du har sagt at appen er lite brukt ennå), og Firebase krever nå betalingskort for fillagring. Ingenting B gir, får man ikke billigere med A eller C2.
- **C1 er nesten gratis å lage** når H2 er på plass, virker i dag, og er alltid en reservevei. Men den er manuell. For to enheter man bruker av og til, kan det være nok.
- **A og C2 er de to automatiske.** Begge bruker samme flettregel på telefonen; forskjellen er bare transporten.
  - A bruker infrastruktur du allerede har, legger ikke til tredjepartsskript, og krever ingen ny konto. Med E2E-kryptering er personvernet på høyde med Drive. Ulempen er at synkkoden må tas vare på (QR fra enhet til enhet, og gjerne i en passordbehandler).
  - C2 gir en «ekte» innlogging med Google-konto og null serverkode, men krever et Google Cloud-prosjekt, et tredjepartsskript i appen, og innloggingsdialoger som er klønete i en installert PWA.
- **Kostnadstaket** er innebygd i A: Workers Free stopper i stedet for å fakturere. Misbruk (noen med app-tokenet lager egne synkgrupper og fyller lagringen) begrenses med maks antall grupper og maks størrelse per gruppe (f.eks. 200 MB), håndhevet eksakt i Durable Object.

### 2.5 Anbefaling — ADR-H3: Synk

**Beslutning (foreslått):** i tre trinn, der hvert trinn er nyttig alene.

| Trinn | Hva | Størrelse | Krever |
|---|---|---|---|
| **1** | H2 (datamodell) + C1: «Slå sammen»-import og «Send til annen enhet» via delingsarket. | M + S | Ingenting fra deg |
| **2** | A: automatisk synk via Durable Object, synkkode med QR, E2E-kryptering. Bruker samme flettregel. | M–L | Ditt ja til Worker-deploy |
| (alternativ til 2) | C2: Google Drive `appDataFolder`, hvis du heller vil logge inn med Google enn å ta vare på en synkkode. | M | Google Cloud-prosjekt + OAuth-klient-ID |

Protokoll for trinn 2 (skisse, detaljer i oppgave I):

- `POST /sync/claim` (første enhet): registrerer `hash(synkkode)`; svarer `409` hvis gruppen alt finnes.
- `GET /sync/pull?since=<markør>`: krypterte konvolutter `{ id, updatedAt, seq, ciphertext }` endret etter markøren.
- `POST /sync/push`: konvolutter endret lokalt siden forrige synk. Durable Object beholder raden med nyest `updatedAt` og gir den et nytt `seq`.
- `GET/PUT /sync/blob/<hash>`: krypterte bilder, bare når de mangler.
- Rekkefølge hver gang: pull → flett lokalt → push. Én Durable Object per gruppe gjør det til én tråd uten kappløp på serveren.
- Alt bak token-porten som i dag, pluss synkkoden i en egen header. Workeren logger aldri innhold eller kode.

Android: en PWA får ikke pålitelig bakgrunnssynk (periodisk bakgrunnssynk krever installert app og er ikke garantert). Synk skjer derfor når appen åpnes, når den kommer i forgrunnen, når nettet kommer tilbake, og på knappen «Synk nå». Status vises i Innstillinger («Sist synket 14:02 · 2 enheter»).

**Konsekvenser**

- Lettere: samme samling på telefon og nettbrett. Sikkerhetskopien blir også en flettbar synkfil.
- Vanskeligere: IDB v3 og en ny Worker-del med egen tilstand. Sletting må gå gjennom én funksjon som skriver slettemerke.
- Å revidere: hvis felt-nivå-fletting blir ønsket (to personer redigerer samme samling), må posten få `updatedAt` per felt. Ikke nå.

### 2.6 Dette må du gjøre eller godkjenne — synk

| # | Hva | Trinn | Type | Kostnad |
|---|---|---|---|---|
| 1 | Ingenting. | 1 | — | Gratis |
| 2 | **Godkjenne** Worker-deploy med Durable Object for synk (ny klasse og migrering i `wrangler.toml`). | 2 | Ja/nei | Gratis på Workers Free |
| 3 | Sjekke at Cloudflare-kontoen er på **Workers Free**. | 2 | Sjekk | — |
| 4 | Ta vare på **synkkoden** (QR fra telefon til telefon, og gjerne i passordbehandleren). Mistes den, lages en ny gruppe fra en enhet med dataene; ingenting går tapt lokalt. | 2 | Rutine | — |
| 5 | *Bare hvis du velger Drive i stedet:* opprette Google Cloud-prosjekt og OAuth-klient-ID, og godkjenne Googles innloggingsskript i appen. | 2-alt. | Ny konto/prosjekt | Gratis |

**Gratis og uten nye nøkler (kan bygges i oppgave I mens du er borte):** hele trinn 1 — H2 (`updatedAt`, slettemerker, enhets-id, IDB v3), «Slå sammen»-import og «Send til annen enhet». Trinn 2 kan skrives og testes lokalt, men ikke deployes uten ditt ja.

---

## 3. Til oppgave I

Rekkefølge mens du er borte:

1. **H2** med test mot en v2-base med ekte data (viner med etikett, plater med cover) før og etter oppgradering. Eksport fra ny app skal kunne leses av gammel app, og omvendt.
2. **Trinn 1 av synk:** «Slå sammen»-import, «Send til annen enhet». Test fletting begge veier, sletting på én enhet, og samme fil importert to ganger.
3. Stopp der. Foto og synk trinn 2 venter på ditt svar på §1.8 og §2.6.

Når du har svart på §1.8: lag testsettet (§1.4) før modellen låses.

---

## Kilder

Claude (lest 2026-12-20):

- Vision: bildetokens `⌈w/28⌉ × ⌈h/28⌉`, høyoppløsningsnivå for Claude 4.7 og nyere (2 576 px / 4 784 tokens), bilder brukes ikke til trening — https://platform.claude.com/docs/en/build-with-claude/vision
- Priser: Haiku 5.5 $0,10/$0,50, Sonnet 5.5 $2/$10, Opus 5.5 $4/$20 per million tokens — https://platform.claude.com/docs/en/about-claude/pricing
- Strukturert svar (`output_config.format`, `json_schema`) — https://platform.claude.com/docs/en/build-with-claude/structured-outputs
- Spend limits per organisasjon og workspace; kreditt stopper kall når den er brukt opp — https://platform.claude.com/docs/en/api/rate-limits, https://platform.claude.com/docs/en/manage-claude/workspaces
- Datalagring og modeller som krever 30 dagers lagring — https://platform.claude.com/docs/en/manage-claude/api-and-data-retention
- Haiku 5.5 (tenking, ingen server-side fallback) — https://platform.claude.com/docs/en/models/haiku-5-5/overview

Cloudflare (lest 2026-12-20):

- Workers Free: 100 000 kall/døgn, 10 ms CPU per kall — https://developers.cloudflare.com/workers/platform/limits/
- Durable Objects på Workers Free (bare SQLite): 5 GB, 100 000 skrevne rader/døgn, stopper ved grensen — https://developers.cloudflare.com/durable-objects/platform/pricing/
- D1 Free: 5 GB, stopper ved grensen — https://developers.cloudflare.com/d1/platform/pricing/
- R2: 10 GB gratis — https://developers.cloudflare.com/r2/pricing/
- Rate-limit-binding er omtrentlig og per lokasjon — https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/

Andre:

- Cloud Storage for Firebase krever Blaze — https://firebase.google.com/docs/storage/faqs-storage-changes-announced-sept-2024
- Supabase Free (500 MB, pause etter inaktivitet) — https://supabase.com/pricing, https://supabase.com/docs/guides/platform/free-project-pausing

Antakelser som ikke er målt: tokens for prompt/skjema (ca. 500) og svar (ca. 400), kurs 11 kr/USD, Tesseract sin treffsikkerhet på etiketter (vurdert, ikke testet), og at R2 krever betalingskort.

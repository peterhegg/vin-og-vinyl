# Vin og vinyl

Personlig samlings-PWA for **vin og vinyl** på ett sted. Alt lagres lokalt på enheten i IndexedDB — ingen konto, ingen server.

- **Vin:** søk opp viner fra Vinmonopolet (eller skann strekkode / legg inn manuelt), gi din egen vurdering og smaksnotater, hold styr på lageret ditt og ønskelista.
- **Vinyl:** registrer plater du eier og plater på ønskelista, med data fra Discogs (artist, album, år, trykk, plateselskap, katalognr, format), tilstands­grading og egne notater.

> **Status:** live på GitHub Pages, Workeren er deployet. Hva som er gjort, hva som
> ikke er testet, og hva som venter på deg: **[`docs/SLUTTRAPPORT.md`](docs/SLUTTRAPPORT.md)**.
> Oppsett fra bunnen: **[`docs/DEPLOY.md`](docs/DEPLOY.md)**.

## Stack

- React + Vite
- PWA (offline app-shell via `vite-plugin-pwa`)
- IndexedDB for all lagring
- GitHub Pages for hosting (base-URL `/vin-og-vinyl/`)
- Cloudflare Worker som proxy mot Vinmonopolet- og Discogs-API-ene

## Kom i gang lokalt

```bash
npm install
npm run dev
```

Åpne http://localhost:5173/vin-og-vinyl/

## Vinmonopolet-API og proxy

Vinmonopolets produkt-API krever en abonnementsnøkkel (`Ocp-Apim-Subscription-Key`) og tillater ikke direkte kall fra nettleseren (CORS). Derfor går alle API-kall gjennom en **Cloudflare Worker** som holder nøkkelen skjult og legger på riktige CORS-headere.

### 1. Skaff gratis API-nøkkel

1. Gå til https://developer.vinmonopolet.no
2. Opprett bruker og logg inn
3. Abonner på produkt-API-et («Vinmonopolet API»)
4. Kopier `Ocp-Apim-Subscription-Key`

### 2. Sett opp proxy

Nøkkelen legges **aldri** i `.env` i dette prosjektet — den bor kun i Workeren:

```bash
# i proxy-mappa (egen Worker)
wrangler secret put VINMONOPOLET_KEY   # lim inn API-nøkkelen
wrangler secret put CLIENT_TOKEN       # samme verdi som VITE_APP_TOKEN under
wrangler deploy
```

Workeren videresender til `https://apis.vinmonopolet.no/products/v0/details-normal`. Den slipper bare inn telefoner med egen nøkkel (`npm run koble-telefon`, se [`docs/DEPLOY.md`](docs/DEPLOY.md) §10). Til den første nøkkelen er laget, godtar den `CLIENT_TOKEN` (`LEGACY_TOKEN`, skal fjernes).

### 3. Klient-miljø

Kopier `.env.example` til `.env` og fyll inn:

```
VITE_PROXY_URL=https://vin-og-vinyl-proxy.DITTBRUKERNAVN.workers.dev
VITE_APP_TOKEN=<samme token som CLIENT_TOKEN i Workeren>
```

`.env` er git-ignorert. I GitHub Actions settes `VITE_PROXY_URL` og `VITE_APP_TOKEN` som repository secrets.

## Discogs-API

Vinyl-oppslag går gjennom **samme** Worker-proxy som vin. Ingen ny variabel i klienten.
Legger du inn ditt eget Discogs-token under **Mer**, søker telefonen direkte mot
`api.discogs.com` i stedet. Det tokenet blir bare på telefonen og er aldri med i
sikkerhetskopien eller fila du sender til en annen enhet.

### 1. Skaff token

1. Logg inn på https://www.discogs.com/settings/developers
2. «Generate new token» under *Personal access token*
3. Kopier verdien

### 2. Legg den i Workeren

```bash
wrangler secret put DISCOGS_TOKEN
wrangler deploy
```

Uten secreten svarer Discogs-rutene `503 discogs_not_configured`, mens vin-søket fortsetter å virke.

### Strekkodeoppslag for vin

`GET /barcode?ean=` slår opp strekkoden hos vinmonopolet.no og svarer `{ found, product? }`.
Endepunktet er **ikke** del av det åpne API-et, og API-vilkårene forbyr upubliserte API-er.
Det er bare til privat bruk. Produsent, alkohol, druer, «passer til», leverandør, smaksbeskrivelse og eventuell årgang leses fra den
offentlige produktsiden. To kall per oppslag, uten nøkkel og cookies; treff
mellomlagres 24 t, bom 1 t. Ved sperre (403/429/botsjekk) svarer Workeren
`upstream_blocked` og appen går videre til Open Food Facts. Slå av med
`BARCODE_LOOKUP = "off"` i `wrangler.toml` og `wrangler deploy`.

### Ruter

| Rute | Gir |
|------|-----|
| `GET /discogs/search?q=` | `{ results: [...] }` — inntil 25 treff |
| `GET /discogs/search?catno=` | samme form, oppslag på katalognummer |
| `GET /discogs/versions/<id>?page=` | vinylutgavene av én plate (Discogs «master»), eldste først |
| `GET /discogs/barcode?ean=` | samme form, oppslag på strekkode |
| `GET /discogs/release/<id>` | én utgivelse, trimmet til faste felt |
| `GET /discogs/cover/<id>` | coverbildet som bytes |
| `GET /device-key` | `{ deviceKeys: true, valid }` — om nøkkelen som sendes er gyldig (401 når den ikke er det) |
| `GET /features` | `{ vision }` — om bildeoppslag er slått på |
| `POST /vision/record` | `{ images: [base64 JPEG] }` (1–3) → `{ record }`: artist, tittel, katalognummer, strekkode m.m. lest av Claude. Krever `ANTHROPIC_API_KEY`, koster penger, har tak per døgn og måned ([`docs/DEPLOY.md`](docs/DEPLOY.md) §9) |

### Hvorfor det er bygget slik

- **Klienten sender aldri en URL.** Den sender en release-id, og Workeren bygger hver
  oppstrøms-URL selv av validerte siffer. Det finnes ingen kodesti som henter en adresse
  klienten har bestemt, så proxyen kan ikke brukes som åpent relé.
- **Coverbildet** hentes fra URL-en *Discogs selv* returnerte, og først etter at verten er
  sjekket mot en allowlist, protokollen er https og redirects er avvist.
- **`DISCOGS_TOKEN` går til `api.discogs.com` og ingen andre steder** — aldri til bilde-CDN-en,
  aldri tilbake til klienten, aldri i en feilmelding.
- **Svar trimmes** til en fast feltliste før de når klienten. En release krymper fra ~150 kB
  til ~1 kB, og ingenting uventet fra Discogs videreformidles.
- **Caching i Workeren** (søk 1 t, release 1 døgn, cover 30 dager) holder oss innenfor
  Discogs' grense på 60 kall i minuttet.

Hver telefon har sin egen nøkkel, en secret `DEVICE_KEY_<NAVN>` i Workeren. Det gamle `CLIENT_TOKEN`
kan hentes ut av klient-bundelen, og godtas bare så lenge ingen slik nøkkel finnes. Se ADR-11 i
[`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Datamodell

- Én vin følger `src/wine/wineSchema.js`: Vinmonopolet-felter, egne smaksnotater og lagerstyring (`quantity`, `cellarLocation`, `drinkFrom` / `drinkBy`).
- Én plate følger `src/vinyl/recordSchema.js`: Discogs-felter, Goldmine-tilstand for plate og cover, egne notater og kjøpsdata.
- Arkitekturen bak oppdelingen står i `docs/ARCHITECTURE.md`.

## Eksport / import

Under **Mer**:

- **Last ned sikkerhetskopi:** hele samlingen i én JSON-fil (`vin-og-vinyl-eksport-YYYY-MM-DD.json`), med bilder som base64.
- **Send til annen enhet:** samme fil via delingsmenyen (som `.txt` der Chrome ikke deler `.json`).
- **Hent fra fil:** viser hva som skjer før noe skrives. *Slå sammen* lar den nyeste endringen vinne på hver oppføring, og slettinger følger med. *Gjenopprett* lar fila erstatte oppføringene her og sletter ingenting. Erstattes eller slettes noe, lastes en sikkerhetskopi av det du har ned først. Formatet og flettregelen står i `docs/ARCHITECTURE.md` (ADR-6, ADR-9).

## Deploy

Push til `main` → GitHub Actions bygger og publiserer til GitHub Pages automatisk
(`.github/workflows/deploy.yml`). Workflowen avbryter hvis `VITE_PROXY_URL` eller
`VITE_APP_TOKEN` mangler som repo-secret.

Førstegangsoppsett — Discogs-token, Worker-secrets, repo-secrets, Pages-innstilling:
**[`docs/DEPLOY.md`](docs/DEPLOY.md)**.

`VITE_PROXY_URL` skrives inn i appens `connect-src`-CSP ved bygging, så et
produksjonsbygg uten den avbryter i stedet for å produsere en bundel der alle
proxy-kall blir blokkert av nettleseren.

## Dokumentasjon

| Fil | Innhold |
|---|---|
| `docs/PLAN.md` | Faseplan og status — enkeltkilde for hvor prosjektet står |
| `docs/ARCHITECTURE.md` | ADR-1 … ADR-9, den bindende arkitekturen |
| `docs/THEME.md` | Tema og tokens, «B · Lys Etikett» (erstattet «Kjeller og grafitt» 20.12.2026) |
| `docs/ICON_PHILOSOPHY.md` | Ikonspråk og hvordan PNG-ene rasteres fra SVG |
| `docs/DEPLOY.md` | Sjekkliste for å få appen live |
| `BUG-REPORT.md` | Sikkerhets- og buggjennomgang fra Fase 9 |

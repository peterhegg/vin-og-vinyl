# U – Egen adresse for appen (Q1-02)

**Status 2026-12-21:** Forberedt. Ny adresse er live: **https://vin-og-vinyl.pages.dev/**.
Gammel adresse (`peterhegg.github.io/vin-og-vinyl/`) virker som før. Ingenting er slått av
eller slettet. Flyttemeldingen på gammel adresse er **av** til du slår den på (steg 3).

## Hvorfor

På `peterhegg.github.io` deler appen lagring med Språkappen og Meditering. «Slett
nettstedsdata» for den adressen tar samlingen også, og et sikkerhetshull i en av de andre
appene kan lese samlingen og Discogs-tokenet (Q1-02 i `Q1-kvalitet.md`).

## Valgt rute: Cloudflare Pages (`vin-og-vinyl.pages.dev`)

| Rute | Kostnad | Dine steg | Vurdering |
|---|---|---|---|
| **Cloudflare Pages** | Gratis | 1 token + 1 secret (for automatisk oppdatering) | **Valgt.** Cloudflare-kontoen finnes (Workeren). `pages.dev` står på Public Suffix List, så hvert prosjekt er en egen origin. |
| Eget domene på GitHub Pages | Domene ca. 150 kr/år | Kjøpe domene, DNS, Pages-innstilling | Flere steg og løpende kostnad. |
| Ny GitHub-konto/org | Gratis | Ny konto, flytte repo, secrets på nytt | Mest arbeid, ny konto å holde ved like. |

Uansett rute: ny adresse = ny lagring. Data følger ikke med av seg selv, appen må installeres
på nytt fra ny adresse, og samlingen flyttes med sikkerhetskopi (eksport → import).

## Hva som er gjort

- **Samme kode, to adresser.** `vite.config.js` leser `APP_BASE` (standard `/vin-og-vinyl/`,
  Cloudflare bygger med `/`). `start_url`, `scope`, ikoner i `index.html` og
  service workerens reserveside (`src/sw.js`, nå relativ til egen scope) følger med.
- **Byggejobb for Cloudflare** i `.github/workflows/deploy.yml` (`cloudflare-pages`), egen jobb
  ved siden av GitHub Pages-jobben. Den bygger alltid, og deployer når secret
  `CLOUDFLARE_API_TOKEN` finnes. Uten den: bare en melding i loggen, ingen feil.
- **Cloudflare Pages-prosjektet `vin-og-vinyl`** er opprettet, og første versjon (commit
  `73f61d7`) er deployet fra CI-bygget.
- **Workeren** godtar begge adresser (`ALLOWED_ORIGINS` i `wrangler.toml`) og er deployet.
  Vinsøk fra ny adresse er testet og virker.
- **Flyttemelding på gammel adresse** (`src/shared/components/MovedNotice.jsx`): «Appen har
  flyttet til vin-og-vinyl.pages.dev», med nummererte steg, knappen **Last ned
  sikkerhetskopi** (vanlig eksport med bilder) og lenke til ny adresse. Vises bare når
  repo-variabelen `MOVED_TO_URL` er satt, og aldri på ny adresse.
- **Lagringsteksten i Mer** advarer om `peterhegg.github.io` bare på gammel adresse.

## Testet

- `npm test` (alle grønne) og `npm run build` med dummy `VITE_PROXY_URL`; begge varianter bygget
  og sjekket (manifest, ikoner, service worker).
- To lokale adresser side om side i nettleserpanelet (gammel på `/vin-og-vinyl/`, ny på `/`):
  - en syntetisk sikkerhetskopi på **131 MB** (20 viner, 180 plater med bilder på 735 KB hver)
    ble lest inn på gammel adresse, eksportert igjen fra flyttemeldingen (131 MB, alle 180
    omslag med), og lest inn på ny adresse: 180 plater og 180 bilder vises. Ingen feil i konsollen.
  - service worker registreres med riktig scope på begge, og flyttemeldingen vises bare på gammel.
- Live: `vin-og-vinyl.pages.dev` svarer, vinsøk (Vinmonopolet) via Workeren virker, CORS
  avviser ukjente adresser. Gammel adresse er uendret, uten flyttemelding.

## Ikke testet

- Ekte telefon og installert PWA (hjemskjerm) på ny adresse.
- Flytting av dine ekte data.
- Service worker på de to live-adressene: nettleserpanelet kan ikke registrere service worker
  fra eksterne adresser (feiler likt på gammel, uendret adresse), så offline på ny adresse er
  bare testet lokalt.
- Automatisk deploy til Cloudflare fra GitHub (venter på steg 1).
- Filer over 256 MB avvises av importen. 131 MB gikk fint på Mac; en telefon med lite minne
  er ikke prøvd.

## Dette gjør du (nummerert, kort)

**1. Automatisk oppdatering av ny adresse** (ellers står den på dagens versjon)

1. Gå til https://dash.cloudflare.com/profile/api-tokens → **Create Token**.
2. Nederst: **Create Custom Token** → **Get started**.
3. Navn: `vin-og-vinyl GitHub`. Under *Permissions*: **Account** → **Cloudflare Pages** → **Edit**.
4. **Continue to summary** → **Create Token** → kopier tokenet.
5. I terminalen, i appmappa: `gh secret set CLOUDFLARE_API_TOKEN` → lim inn → Enter.
6. Neste push oppdaterer begge adressene. Vil du teste med en gang:
   `gh workflow run deploy.yml`.

**2. Prøv ny adresse på telefonen**

1. Åpne https://vin-og-vinyl.pages.dev/ i Chrome.
2. Søk etter en vin og en plate. Ikke legg inn noe ennå.

**3. Slå på flyttemeldingen på gammel adresse**

1. I terminalen: `gh variable set MOVED_TO_URL --body https://vin-og-vinyl.pages.dev/`
2. Så: `gh workflow run deploy.yml`. Etter ca. ett minutt: åpne gammel app, trykk
   **Oppdater** når den spør.

**4. Flytt samlingen (på hver enhet som har data: telefon, telefon 2, Mac)**

1. Åpne **gammel** app. Øverst i lista: **Last ned sikkerhetskopi**. Vent til den er lastet ned.
2. Trykk **Åpne vin-og-vinyl.pages.dev**. Chrome-meny (⋮) → **Legg til på startskjermen** /
   **Installer app**.
3. I **ny** app: **Mer** → **Hent fra fil** → **Velg fil** → velg fila fra steg 1 (i Nedlastinger)
   → **Slå sammen**.
4. Sjekk at antall viner og plater stemmer med gammel app.
5. Legg inn Discogs-tokenet på nytt: **Mer** → **Discogs-søk** → **Lagre token**.
   Har du koblet til telefonen med en nøkkel, må den nye appen også kobles til: kjør
   `npm run koble-telefon` på Macen og skann koden under **Mer** → **Tilkobling**. Nøkkelen følger
   aldri med i sikkerhetskopien. Bruker du samme navn som før, slutter den gamle appen å søke.
6. Har du flere enheter: gjør 1–5 på hver, eller flytt én og bruk **Del fila** → **Slå sammen**
   som før.

**5. Etterpå (først når alt er flyttet og sjekket – ikke haster)**

1. Fjern gammel app fra hjemskjermen. **Ikke** slett nettstedsdata for `peterhegg.github.io`
   før du er helt sikker; den gamle kopien er en ekstra sikkerhetskopi.
2. Be Claude om å rydde: sett `APP_URL` i `scripts/koble-telefon.mjs` til ny adresse, ta `peterhegg.github.io` ut av `ALLOWED_ORIGINS`, og eventuelt slå av
   GitHub Pages-jobben.

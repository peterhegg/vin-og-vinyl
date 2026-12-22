# Deploy — hva som gjenstår for «Vin og vinyl»

## Hvor det står nå (sjekket 2026-12-20)

**Appen er live: https://peterhegg.github.io/vin-og-vinyl/**

| | Status |
|---|---|
| Appen på GitHub Pages | ✅ live, bygger automatisk på push til `main` |
| Repo-secrets `VITE_PROXY_URL` + `VITE_APP_TOKEN` | ✅ satt, peker på `vin-og-vinyl-proxy` |
| Workeren `vin-og-vinyl-proxy` | ✅ deployet, har `CLIENT_TOKEN`, `DISCOGS_TOKEN` og `VINMONOPOLET_KEY` |
| Vinsøk (Vinmonopolet) | ✅ virker live («barolo» → 25 treff) |
| **Vinylsøk (Discogs)** | ⏳ **venter på ett steg: Discogs-token inn i appen** — se [8. Discogs-token i appen](#8-discogs-token-i-appen) |
| Ratebegrensning i Workeren | ⏳ ligger i `wrangler.toml` (`[[ratelimits]]`), virker etter neste `wrangler deploy` — se [6](#6-rate-limiting) |
| Personlig nøkkel per telefon | ⏳ Worker og app er klare. Du kobler til telefonen når du vil — se [10](#10-koble-til-telefonen) |

Steg 1–5 og 7 under er gjort. Det som gjenstår er **steg 6** (én `wrangler deploy`) og
**steg 8**, som gjøres på telefonen, ikke i terminalen. Etter steg 8: ta Discogs-tokenet ut
av Workeren (slutten av steg 2).

Hvorfor vinylsøket trenger et token i appen: Discogs gir hver IP-adresse 60 søk i
minuttet. Cloudflare-Workeren deler IP-adresse med mange andre Workers, og kvoten var brukt
opp før vårt første søk (`wrangler tail` viste `429` med 0 av 60 igjen). Med ditt eget
token søker telefonen rett mot Discogs og har kvoten for seg selv. Uten token prøver appen
via Workeren som før, feiler stort sett, og foreslår da å legge inn token. «Legg til
manuelt» virker uansett.

---

## Hva som virker uten hvert steg

Det er ikke alt-eller-ingenting. Hopper du over et steg, mister du bare det steget:

| Uten dette | Konsekvens |
|---|---|
| `DISCOGS_TOKEN` | Discogs-søk via Workeren svarer `503`. Med Discogs-token i appen (steg 8) merkes det ikke: telefonen søker selv, og coverbildene (`/discogs/image`) trenger ikke tokenet. |
| `VINMONOPOLET_KEY` | Vinsøk virker ikke. Vin kan legges inn manuelt; vinyl er upåvirket. |
| Worker i det hele tatt | Begge søk faller ut. Alt annet — registrering, filtrering, sikkerhetskopi, offline — virker. |
| Repo-secrets | **Bygget feiler med vilje.** Ingenting publiseres. |

Dataene dine ligger uansett bare på enheten, i IndexedDB.

---

## 1. Repo-navnet

Gjort allerede (`gh repo rename vin-og-vinyl`, remote oppdatert, GitHub sin redirect
fra det gamle navnet er aktiv). Sjekk at det stemmer:

```bash
git remote -v
```

Skal peke på `github.com/peterhegg/vin-og-vinyl`. Gjør den ikke det:

```bash
gh repo rename vin-og-vinyl
git remote set-url origin https://github.com/peterhegg/vin-og-vinyl.git
```

## 2. Discogs-token

1. Logg inn på https://www.discogs.com/settings/developers
2. Under *Personal access token* → **Generate new token**
3. Kopier verdien. Den vises bare én gang.

Tokenet er personlig. Det skal **aldri** inn i dette repoet (alt i repoet ender i appen på
GitHub Pages, der hvem som helst kan lese det) eller i en `.env`. Det ligger i Workeren (steg 3) og,
for at vinylsøket skal virke, i appen på telefonen (steg 8). Samme token kan brukes begge
steder.

**Ta det ut av Workeren når steg 8 virker.** App-tokenet som slipper inn i Workeren ligger
i den offentlige bundelen, så alt Workeren har av nøkler kan i praksis brukes av andre,
innenfor ratebegrensningen i steg 6. Telefonen søker selv med sitt eget token, så Workeren
trenger ikke ditt Discogs-token lenger. Når vinylsøket er testet på telefonen:

```bash
wrangler secret delete DISCOGS_TOKEN
```

Coverbildene virker fortsatt etterpå; `/discogs/image` bruker ikke tokenet.

## 3. Legg hemmelighetene i Workeren

Fra prosjektmappa:

```bash
wrangler secret put DISCOGS_TOKEN
```

Lim inn tokenet fra steg 2 når den spør.

De to andre må settes på nytt selv om de finnes på den gamle Workeren — **secrets følger
Workeren, ikke kontoen**, og `vin-og-vinyl-proxy` er en ny Worker:

```bash
wrangler secret put VINMONOPOLET_KEY
wrangler secret put CLIENT_TOKEN
```

- `VINMONOPOLET_KEY` er *Primary key* på abonnementet ditt (det heter «vinkjeller», på
  produktet «Open») under https://api.vinmonopolet.no/profile → *Subscriptions* → **Show**
- `CLIENT_TOKEN` **må være samme verdi som repo-secreten `VITE_APP_TOKEN` allerede har**
  (satt 2026-07-10). Bruk den gamle verdien hvis du har den lagret — da slipper du å røre
  `VITE_APP_TOKEN` i steg 5. Har du den ikke, lag en ny med `openssl rand -hex 32` og
  oppdater `VITE_APP_TOKEN` til den samme.

Sjekk hva som ligger der:

```bash
wrangler secret list
```

## 4. Deploy Workeren under det nye navnet

```bash
wrangler deploy
```

`wrangler.toml` sier allerede `name = "vin-og-vinyl-proxy"`, så den publiseres på

```
https://vin-og-vinyl-proxy.<ditt-workers-subdomene>.workers.dev
```

Noter URL-en `wrangler` skriver ut — den trengs i neste steg.

**Den gamle `vinkjeller-proxy`-Workeren blir liggende.** Den er ikke i veien, men når du
har bekreftet at den nye virker, kan du slette den for å slippe å ha to sett hemmeligheter
i live: `wrangler delete --name vinkjeller-proxy`.

Rask røyktest — skal svare `401 device_key_required` (det betyr at Workeren lever og at
token-porten virker):

```bash
curl -i https://vin-og-vinyl-proxy.<ditt-subdomene>.workers.dev/discogs/search?q=test
```

Og med token (bare så lenge ingen `DEVICE_KEY_*` finnes) — skal gi JSON med `results`:

```bash
curl -s -H "Authorization: Bearer <CLIENT_TOKEN>" \
  "https://vin-og-vinyl-proxy.<ditt-subdomene>.workers.dev/discogs/search?q=talk+talk" | head -c 400
```

## 5. Repo-secrets på GitHub

Begge finnes allerede, men **`VITE_PROXY_URL` peker på den gamle Workeren og må
oppdateres.** Settings → Secrets and variables → **Actions**:

| Navn | Verdi | Må endres? |
|---|---|---|
| `VITE_PROXY_URL` | Worker-URL-en fra steg 4, uten skråstrek på slutten | **Ja** — står nå på `vinkjeller-proxy` |
| `VITE_APP_TOKEN` | Nøyaktig samme verdi som `CLIENT_TOKEN` i steg 3 | Bare hvis du lagde et nytt `CLIENT_TOKEN` |

Eller fra terminalen:

```bash
gh secret set VITE_PROXY_URL
gh secret set VITE_APP_TOKEN
```

**`VITE_PROXY_URL` må være riktig.** Den skrives inn i appens `connect-src`-CSP ved
bygging. Er den feil, blokkerer nettleseren alle proxy-kall — og eneste sporet er en
CSP-melding i konsollen. Mangler den helt, feiler bygget med vilje i stedet.

## 6. Rate limiting

Ligger ferdig i `wrangler.toml` som tre `[[ratelimits]]`-bindinger (Cloudflares innebygde
ratebegrensning, gratis). Ingenting å opprette, bare deploy:

```bash
wrangler deploy
```

Hver IP får 30 kall i minuttet som bruker en nøkkel (søk, utgivelse, cover via Workerens
Discogs-token), 30 coverbilder fra Discogs' bildeserver, og 10 avviste kall (feil app-token).
Tallene står i `wrangler.toml`. Tellingen er omtrentlig og gjelder per Cloudflare-lokasjon,
så den stopper misbruk, ikke ett kall for mye.

Bruk **ikke** Workers KV til dette, slik en tidligere versjon av denne guiden sa. KV tåler
én skriving i sekundet per nøkkel, og to raske søk fra samme telefon fikk den gamle
KV-telleren til å kaste en feil.

Sjekk etter deploy at bindingene kom med. `wrangler deploy` lister dem som
`env.RL_API`, `env.RL_IMG` og `env.RL_AUTH`. Mangler en, eller feiler den, skriver
Workeren `{"rateLimiter": "RL_…", "problem": "unbound" | "failed"}` i `wrangler tail` og
slipper kallene gjennom.

**Lokal utvikling:** `ALLOWED_ORIGINS` slipper bare inn `https://peterhegg.github.io`.
Mot en lokal Worker:

```bash
wrangler dev --var ALLOWED_ORIGINS:http://localhost:5173
```

## 7. GitHub Pages og første kjøring

Pages er allerede satt opp riktig (*Source* = **GitHub Actions**) og siste kjøring er
grønn — det bekrefter seg selv ved at appen er live.

Men **`VITE_PROXY_URL` bakes inn i bundelen ved bygging**, så en endring av secreten i
steg 5 får ingen effekt før appen bygges på nytt:

```bash
gh workflow run "Deploy til GitHub Pages" --ref main
```

Eller: Actions-fanen → **«Deploy til GitHub Pages»** → **Re-run all jobs** på siste kjøring.

Kjøringen skal være grønn. Blir den rød på steget «Validate required secrets», mangler en
av secretsene fra steg 5.

Åpne https://peterhegg.github.io/vin-og-vinyl/ når kjøringen er ferdig — hardlast
(Ctrl/Cmd+Shift+R) første gang, service workeren serverer ellers den gamle bundelen.

## 8. Discogs-token i appen

Gjøres på telefonen, én gang per enhet. Tokenet blir liggende når appen oppdateres; det
forsvinner bare hvis nettleserdata for appen slettes eller appen installeres på nytt.

1. Logg inn på https://www.discogs.com/login
2. Gå til https://www.discogs.com/settings/developers og trykk **Generate new token**
   (eller bruk det samme tokenet som ligger i Workeren, hvis du har det tatt vare på).
   Kopier verdien — den vises bare én gang.
3. Åpne appen → **Innstillinger** → **Discogs-søk**. Lim inn tokenet og trykk
   **Lagre token**.
4. Appen sjekker tokenet hos Discogs før det lagres. Går det bra, står det
   «Vinylsøket går rett fra denne telefonen til Discogs som *brukernavnet ditt*».
   Står det «Discogs godtok ikke tokenet», er det kopiert feil eller ugyldig — lag et nytt.
5. Prøv **Vinyl → Legg til → søk** på f.eks. «kind of blue». Velg et treff og sjekk at
   coveret kommer med.

Ser du ikke feltet i Innstillinger, viser telefonen en eldre versjon: lukk appen helt og
åpne den igjen.

Hvor tokenet ender opp: bare i telefonens lokale lagring (`localStorage`), og det sendes
bare til `api.discogs.com` — aldri til Workeren, og det er ikke med i sikkerhetskopien.
Coverbildene hentes fortsatt via Workeren (`/discogs/image`), fordi Discogs' bildeserver
ikke slipper nettleseren til direkte; det koster ingenting av søkekvoten. Vil du fjerne
tokenet: **Innstillinger → Fjern Discogs-token**.

## 9. Finn plata fra bilde (valgfritt, koster penger)

«Legg til plate» får knappene **Ta bilde** og **Velg bilder** når Workeren har en
Anthropic-nøkkel. Uten nøkkel vises de ikke, og ingenting koster noe.

1. Lag konto på https://platform.claude.com. API-bruk faktureres for seg, ikke over
   chat-abonnementet. Har du Max, kan du hente den inkluderte API-kreditten på claude.ai under
   *Settings → Billing*. Ellers kjøper du kreditt i Console under *Billing*.
2. Sett en månedlig forbruksgrense i Console, og la automatisk påfyll være av.
3. Lag en nøkkel på https://platform.claude.com/keys/api-keys, gjerne i et eget workspace.
4. Fra prosjektmappa, og lim inn nøkkelen når den spør:

```bash
wrangler secret put ANTHROPIC_API_KEY
```

5. Lukk appen og åpne den igjen.

**Lagring:** Opus 5.6 krever at Anthropic lagrer data fra kallet i 30 dager.

**Kostnad (anslag):** 15–20 øre per bilde med `claude-opus-5-6` (samme pris som 5.5), under 1 øre med
`claude-haiku-5-5` (bytt `VISION_MODEL` i `wrangler.toml`).

**Tak:** til telefonen er koblet til (steg 10), kan andre i prinsippet kalle ruten med tokenet i bundelen. Derfor
teller Workeren oppslagene og stopper på `VISION_DAILY_LIMIT` (20 i døgnet) og
`VISION_MONTHLY_LIMIT` (150 i måneden), med UTC-dato. Verste tilfelle er altså 150 oppslag
i måneden.

**Slå av:** `wrangler secret delete ANTHROPIC_API_KEY`, eller sett `VISION_LOOKUP = "off"` i
`wrangler.toml` og kjør `wrangler deploy`.

## 10. Koble til telefonen

Hver telefon får sin egen nøkkel til Workeren. Til den første nøkkelen er laget, virker alt som før.
**Fra da av virker søk og AI bare på telefoner som er koblet til.** Samlingen virker uansett.

1. **På telefonen:** Åpne appen. Trykk **Oppdater** hvis den spør. Gå til **Mer**. Se at
   «Tilkobling» er der.
2. **På Macen:** Åpne **Terminal**-appen (ikke terminalen i Claude). Gå til prosjektmappa og kjør:

```bash
npm run koble-telefon
```

3. Svar **j** når den spør. En kode vises på skjermen.
4. **På telefonen:** Trykk **Skann koblingskode** og hold telefonen mot koden.
5. Telefonen sier «Koblet til». Trykk **Enter** på Macen, så er koden borte.

**Flere enheter:** gi hver sitt navn, og gjør steg 1–5 på hver:

```bash
npm run koble-telefon -- nettbrett
```

**Mistet en telefon?** Lag en ny nøkkel med samme navn, så slutter den gamle å virke. Eller slett den
(bytt ut `TELEFON` med navnet):

```bash
npx wrangler@4.176.1 secret delete DEVICE_KEY_TELEFON --name vin-og-vinyl-proxy
```

Sletter du den **siste** nøkkelen, godtar Workeren det gamle, offentlige tokenet igjen.

**Sier den at du ikke er logget inn?** Kjør dette, logg inn i nettleseren, og prøv på nytt:

```bash
npx wrangler@4.176.1 login
```

Nøkkelen vises aldri som tekst, og er aldri med i sikkerhetskopien. Bytter appen adresse, eller sletter
du nettstedsdata, må telefonen kobles til på nytt.

---

## Sjekk at det virker

- [ ] Sida laster og viser Vin/Vinyl-segmentet *(virker allerede i dag)*
- [ ] **Vin → Legg til → søk** på f.eks. «barolo» gir treff (bekrefter `VINMONOPOLET_KEY`
      på den **nye** Workeren — dette er testen på at du ikke mistet vinsøket i flyttingen)
- [ ] **Vinyl → Legg til → søk** på f.eks. «talk talk» gir treff med cover (bekrefter tokenet fra steg 8)
- [ ] Ingen røde CSP-meldinger i nettleserkonsollen (bekrefter `VITE_PROXY_URL`)
- [ ] Legg inn én plate, gå til **Innstillinger → Last ned sikkerhetskopi**, sjekk at fila
      inneholder `"version": 2` og både `wines` og `records`
- [ ] På Android: «Legg til på startskjermen» i Chrome-menyen — appen skal installere seg
      med det nye ikonet og åpne uten nettleserramme
- [ ] Slå på flymodus og åpne appen — samlingen skal fortsatt vises, med
      «Uten nett nå»-banneret øverst

## Hvis noe ryker

| Symptom | Sannsynlig årsak |
|---|---|
| Bygget feiler på «Validate required secrets» | Repo-secret mangler (steg 5) |
| Søk gjør ingenting, CSP-melding i konsollen | `VITE_PROXY_URL` ≠ Worker-URL-en |
| «Discogs-søk er ikke satt opp ennå» | Ingen token i appen og `DISCOGS_TOKEN` mangler i Workeren (steg 3 / 8) |
| Sida er blank / 404 | Pages-kilden står på «branch» i stedet for «GitHub Actions» |
| Gammel versjon vises etter deploy | Service workeren har cachet den. Last hardt (Ctrl/Cmd+Shift+R) eller lukk og åpne PWA-en |
| Vinsøk sluttet å virke etter flyttingen | `VINMONOPOLET_KEY` ble ikke satt på den nye Workeren (steg 3) — secrets følger Workeren, ikke kontoen |
| Vinylsøk gir `not_found` i stedet for treff | `VITE_PROXY_URL` peker fortsatt på `vinkjeller-proxy`, som ikke har Discogs-ruter |
| «Discogs tar ikke imot flere søk akkurat nå … Tips: legg inn ditt eget Discogs-token» | Ingen token i appen; Workerens delte IP har brukt opp Discogs-kvoten. Gjør steg 8 |
| «Discogs godtar ikke tokenet som er lagt inn under Innstillinger» | Tokenet i appen er slettet eller ugyldig hos Discogs. Lag et nytt og legg det inn igjen (steg 8) |
| «Discogs avviste søket» med token lagt inn | Tokenet er trolig ugyldig, eller du har søkt over 60 ganger på ett minutt. Vent et minutt; hjelper ikke det, nytt token |
| «Vinmonopolet-søk er ikke satt opp ennå» | `VINMONOPOLET_KEY` mangler på Workeren (steg 3) |
| «Vinmonopolet godtar ikke nøkkelen …» | Nøkkelen er feil eller abonnementet er ikke aktivt. Hent *Primary key* på nytt (steg 3) |
| «Telefonen er ikke koblet til» | Telefonen har ingen nøkkel, eller nøkkelen er byttet ut. Gjør steg 10. Er det ikke laget noen nøkler ennå: `VITE_APP_TOKEN` ≠ `CLIENT_TOKEN` (steg 3 og 5) |
| «… tar ikke imot flere søk akkurat nå» etter mange raske søk | Workerens egen grense (30 i minuttet per IP, steg 6). Vent et minutt |
| Søk fra `npm run dev` blokkeres av CORS | Produksjonsworkeren slipper ikke inn `localhost`. Bruk `wrangler dev --var ALLOWED_ORIGINS:http://localhost:5173` (steg 6) |

Feilkodene Workeren svarer med er dokumentert i `README.md` under *Discogs-API*, og
sikkerhetsvalgene bak dem i `BUG-REPORT.md`.

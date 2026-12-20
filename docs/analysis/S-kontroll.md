# S — Sikkerhets- og feilkontroll, runde 2

Økt S, 20.12.2026. Grunnlag: `main` `2f4efb0` (runde 2 bygd: egne bilder, tre vinlister, strekkodeoppslag hos Vinmonopolet, bildelesing av plater, «Planlegg kvelden»). Forrige kontroll: `J-sluttkontroll.md`. Lest i sin helhet: `cloudflare-worker.js`, `eveningWorker.js`, `visionWorker.js`, `productPage.js`, `aiClient.js`, `aiRequest.js`, `session.js`, `plan.js` (valg av vin og plater), `backup.js`, `merge.js`, `idb.js`, `photos.js`, `photoStore.js`, `useWineDB.js`, `useRecordDB.js`, `PhotoGallery.jsx`, `PhotoPicker.jsx`, `Reorder.jsx`, `EveningScreen.jsx`, `useNav.js`, `useBarcode.js`. Rendering av eksterne tekster og lenker er sjekket i hele `src`.

Ingen skannede strekkoder, nøkler eller private data står i denne fila.

## Sammendrag

| | Antall | Rettet | Rapportert, ikke rettet |
|---|---|---|---|
| Kritisk | 0 | – | – |
| Høy | 0 | – | – |
| Middels | 4 | 4 | – |
| Lav | 4 | 4 | – |
| Krever ditt valg | 3 | – | 3 |

## Middels (alle rettet)

### S-01 MIDDELS: vinsøket i «Legg til vin» ga 422 på søk med mellomrom

- **Fil:** `useVinmonopolet.js`.
- **Problem:** hele frasen ble sendt til Vinmonopolets søk, som avviser mellomrom. R løste det bare i kveldsplanen (`aiClient.js`).
- **Fiks:** ny `vinmonopoletSearch.js` med `searchPlan`, `narrowHits` og `searchPhrase`. En frase søkes ett ord om gangen, lengste først, høyst tre kall, og treffene snevres inn til de som har alle ordene. Stopper ved første ord som gir treff. Både «Legg til vin» og kveldsplanen bruker nå samme kode. Å bare ta det lengste ordet (R sin løsning) kunne gi null treff: søket gir høyst 25 treff per ord, så «Chablis Premier Cru» fant ofte ingen vin med alle tre ordene blant de 25 første «chablis».
- **Test:** `skontroll.test.js` («a phrase search asks Vinmonopolet one word at a time …»).

### S-02 MIDDELS: cachen i Workeren kunne omgås, og kostet Discogs- og Vinmonopolet-kvoten

- **Fil:** `cloudflare-worker.js`.
- **Problem:** cache-nøkkelen var stien og hele spørrestrengen slik de kom. `GET /barcode?ean=…&x=1`, `&x=2` og en sti med prefiks (`/a/discogs/release/1`, rutene matches på siste segmenter) ga hver sin nøkkel og dermed hvert sitt kall mot Discogs-tokenet (60 per minutt for hele tokenet) og mot Vinmonopolets uoffisielle endepunkt. Klient-tokenet ligger i den offentlige bundelen, og grensen per IP (30 per minutt) stopper bare én IP.
- **Fiks:** `cacheKey.js`: nøkkelen bygges av rutenavn og id, og bare de parameterne ruten leser, i fast rekkefølge.
- **Test:** `skontroll.test.js` (nøkkelen er lik uansett ekstra parametere og sti, og /barcode treffer cachen med `&bust=1` og en sti med prefiks, ett kall oppstrøms).

### S-03 MIDDELS: `/features` hadde ingen grense

- **Fil:** `cloudflare-worker.js`.
- **Problem:** ruten svarte før grensene og leser budsjett-objektet (Durable Object) hver gang. Den som har det offentlige tokenet kunne dermed bruke opp Durable Object-kvoten. Da feiler budsjettet lukket (ingen betalte kall slipper gjennom), men KI-funksjonene slutter å virke for deg.
- **Fiks:** ruten går gjennom `RL_API` (per IP) som de andre rutene.
- **Test:** `eveningWorker.test.js`.

### S-04 MIDDELS: et kall som aldri nådde modellen brukte opp av 10 per dag og 40 per måned

- **Fil:** `anthropicFailure.js`, `visionWorker.js`, `cloudflare-worker.js`.
- **Problem:** budsjettet teller før kallet. Feil nøkkel, tom konto, rate limit hos Anthropic eller en forbindelse som ikke åpnet seg kostet likevel et av de 40 kallene i måneden. Fire slike feil og dagen var over.
- **Fiks:** `failure()` sier nå om kallet ble avvist før noe ble generert (`refund`). Da gir Workeren kallet tilbake (`refundBudget`, best effort, aldri kast). Et kall som kan være betalt (tidsavbrudd, avvisning fra modellen, avkuttet svar, 5xx) teller fortsatt. Det er den trygge siden for kostnaden.
- **Samtidige kall:** budsjettet er ett Durable Object, så tellingen er nøyaktig også ved samtidige kall. `RL_EVENING` (3 per minutt per IP) er ekstra.
- **Test:** `eveningWorker.test.js` og `visionWorker.test.js` (tre 401-feil beholder alle plassene; en avvisning teller).

## Lave funn

| # | Rettet | Funn og fiks |
|---|---|---|
| S-05 | Ja | **Hele forespørselen leses før størrelsen sjekkes.** `/vision/record` og `/evening/plan` sjekket bare `Content-Length`. En oppdelt (chunked) opplasting har ingen, og `request.json()` leste alt inn i minnet. Ny `bodyLimit.js` (`readTextLimited`) teller bytene underveis og gir opp over taket (6 MB og 60 kB). Test: 8 MB oppdelt forespørsel gir 400 og ingenting telles. |
| S-06 | Ja | **`energyOf` ga NaN for en stil eller sjanger som het «constructor», «toString» eller «__proto__».** Oppslaget i `STYLE_ENERGY` fant `Object`-egenskaper. Nå bare egne nøkler. Kan bare skje fra en håndlaget fil, men ga NaN i hele planen. Test i `skontroll.test.js`. |
| S-07 | Ja | **Dobbel lagring av en foreslått vin.** To raske trykk på «Til ønskelisten», eller en vin som allerede lå i biblioteket, ga to like ønskevin-rader. Nå sjekkes biblioteket på Vinmonopolet-id, og trykket låses mens lagringen pågår. Det samme gjelder «Legg til vin» fra Vinmonopolet-søket i planen. |
| S-08 | Ja | **Tilgjengelighet i veiviseren.** Fokus ble stående på «Neste», så en skjermleser leste ikke det nye spørsmålet. Spørsmålet (`h1`) får nå fokus ved hvert steg. I `Reorder` sier en usynlig statuslinje «Avslappet flyttet til plass 2 av 2» etter flytting (tastatur og dra). Sjekket i nettleseren: fokus på `h1` på alle ni steg, og statuslinja fikk teksten etter pil ned. |

## Det som ble sjekket og er greit

| Tema | Resultat |
|---|---|
| **Hvem kan kalle Worker-rutene** | Klient-tokenet er offentlig, så det er en kvotegrind, ikke innlogging. Alt som koster penger har fire lag: Origin-sjekk (stopper nettlesere fra andre sider, men kan forfalskes utenfor nettleser), grense per IP (`RL_VISION` 5/min, `RL_EVENING` 3/min), det nøyaktige Durable Object-budsjettet (20/dag og 150/mnd for bilder, 10/dag og 40/mnd for planer, hver for seg) og `max_tokens`. Verste utfall for en som har tokenet er derfor at den bruker opp dagens plasser, ikke at regningen vokser. Se V-01. |
| **Kostnad per kall** | Plan: inntil 60 kB inn, `effort: low`, 8000 tokens ut. Bilder: tre JPEG, 4000 tokens ut. Taket per måned er 40 planer og 150 bildeoppslag. |
| **Prompt-injeksjon** | Matfritekst, artister og vin- og plattenavn går inn som JSON-data, og systemprompten sier at tekst i dataene ikke er instruksjoner. Svaret er tvunget til et skjema, id-er må være sendt inn, tekst er kuttet til 140 og 300 tegn, og foreslåtte viner vises bare hvis Vinmonopolets offisielle søk finner dem. Navn og lenke kommer fra Vinmonopolet, aldri fra modellen. Bildelesing: strekkoden må bestå kontrollsifferet, og tekst i bildene er merket som data. En lur tekst kan i verste fall gi en dårligere plan eller en kort tekst, ikke en handling. |
| **Svar fra Vinmonopolet og Discogs** | Projiseres til faste felt med typesjekk og lengdetak i Workeren, og normaliseres på nytt i appen. Produktsiden hentes bare fra `/Land/…/p/<tall>` på vinmonopolet.no uten redirect. |
| **XSS** | Ingen `dangerouslySetInnerHTML` eller `innerHTML` i `src`. KI-tekster og eksterne tekster vises som React-tekst. Alle `target="_blank"` har `rel="noopener noreferrer"`. Lenker fra lagrede data går gjennom `safeExternalUrl` (bare http og https, ingen innlogging i adressen), butikklenker bygges med `encodeURIComponent`, bilder gjennom `safeImageDataUrl`. |
| **Datatap ved oppgradering** | v3→v4 legger bare til lageret `photos`. Hvert trinn er vokta og kan kjøres på nytt, ingen rad skrives om. Gamle plater har `energy = null`: `createRecord` gir `null` på begge sider, så «Slå sammen» ser dem som like og `energyOf` faller tilbake på stil og sjanger. Testet også med 200 kombinasjoner av stygge svar og skadde økter. |
| **Slå sammen og gjenopprett med bilder** | Regelen er ren og dekket av tester. En fil uten bilder rører ikke telefonens bilder, id-er uten data droppes, og bilderadene skrives i samme transaksjon som oppføringen. Sikkerhetskopien før import gjelder også når bare bilder byttes ut. |
| **Egne bilder** | Hver endring leser oppføringen på nytt fra databasen i samme operasjon, så en gammel kopi i minnet kan ikke overskrive bildene. Tak på 10 per oppføring, nedskalert til 800 px. Lagring som går over kvoten avbrytes og gir en feilmelding, og ingenting vises som lagret. |
| **Tilbake-knapp og gammel historikk** | En historikkoppføring med den fjernede «search»-fanen faller tilbake til listen. Planen ligger i `sessionStorage`, og en plan som peker på slettede viner eller plater bygges likevel (se testen). |
| **Offline** | Planen virker uten nett. KI-kortet husker siste svar fra Workeren. Vinsøk og KI viser en forståelig feil. |

## Krever ditt valg (ikke rettet)

- **V-01 Origin-sjekken kan forfalskes.** Den stopper andre nettsteder, men ikke skript. Den som har det offentlige tokenet kan bruke opp dagens 10 planer og 20 bildeoppslag. Skade: KI virker ikke resten av dagen, ingen ekstra kostnad. Fiks ville vært innlogging (egen nøkkel per telefon) eller Cloudflare Turnstile. Det er en avveining mot enkelheten og trenger ditt valg. Appens egen kjerne virker uansett.
- **V-02 Sikkerhetskopien kan bli for stor til å leses tilbake.** `readBackupFile` avviser filer over 256 MB, men `createBackupBlob` lager dem uten advarsel. Et bilde er ca. 60 til 150 kB, så det tar rundt 1800 bilder. Med opptil 10 per oppføring kan en stor samling nå det. Å nekte eksport ville tatt fra deg sikkerhetskopien; å heve taket gir minnefeil på telefonen. Valget er mellom en advarsel ved eksport («filen er over 256 MB og kan ikke leses inn igjen; fjern noen bilder») og at bilder tas ut til en egen fil.
- **V-03 «Slå sammen» beholder bare den nyeste oppføringen sine bilder.** Legger du ulike bilder til samme vin på to telefoner, vinner den nyeste endringen, og bildene til den andre slettes. Sikkerhetskopien før import (J-01) har dem. Union av bildene er mulig, men gir bilder du kanskje hadde slettet med vilje. Valget er ditt.

## Verifisering

- `npm test`: 127 av 127 grønne (116 før, 11 nye: kropp-tak, cache-nøkkel, frasesøk, energi, gammel økt, tilbakebetaling x2, `/features`-grense).
- `vite build` (plassholder-URL, utdata i scratchpad): grønt, 10 filer i precache.
- Nettleser (egen dev-server, ingen data skrevet): Kveld-fanen, alle ni veiviser-steg, fokus på spørsmålet ved hvert steg, pil ned flytter stemningen og sier det.

**Ikke testet:** Worker mot ekte Anthropic, Discogs og Vinmonopolet (testene bruker falske svar), en fil på over 100 MB, kamera og skanning, TalkBack, dra med finger på telefon, Android-tilbakegest i installert PWA, oppgradering fra v3 i en ekte nettleser med gamle data, flere faner samtidig.

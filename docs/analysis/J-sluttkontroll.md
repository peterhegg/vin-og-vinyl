# J — Sluttkontroll, runde 3

Økt J, 20.12.2026. Grunnlag: `main` `79bcbf5`. Hovedvekt på synk trinn 1 (`4ad1e27`: database v2→v3, «Slå sammen», «Send til annen enhet»), strekkodeskanneren og foto-registreringen. Hele appen er også gått gjennom én gang mot de fire målene og designkravet. Skills: `bugreview`, `sikkerhetsanalyse` (sjekklista hennes er brukt på synk og deling), `code-review`.

Designkravet, ordrett: «Jeg ønsker ikke "typisk" KI-layout. Dette skal se proff ut og ikke hjemmesnekret vibekoding. Pass på å bruke farger og font som proffe tilsvarende apper bruker. Samme med struktur»

## Sammendrag

| | Antall | Rettet |
|---|---|---|
| Kritisk | 0 | – |
| Høy | 0 | – |
| Middels | 1 | 1 |
| Lav (nye) | 2 | 0 |
| Lav fra Q2 | 4 | 4 |

## 1. Synk trinn 1: datatap og token

| Kontroll | Resultat |
|---|---|
| Oppgradering v2→v3 | Bare nye lagre (`tombstones`, `meta`). `wines`, `records` og `covers` røres ikke, og ingen rad skrives om. En gammel fane får `versionchange`, lukker tilkoblingen og får feil ved neste skriving. Ingen stille tap. |
| Lagring og sletting | Rad og gravstein skrives i samme transaksjon (`commitStores`), og løftet holdes først ved commit. Klokka går aldri bakover forbi stempler den har sett. |
| Slå sammen | Ren regel (`merge.js`), 21 tester grønne. Uavgjort beholder telefonens versjon. En fil uten omslag fjerner aldri telefonens omslag. Hele importen skrives i én transaksjon. |
| Gjenopprett | Sletter ingenting. Gjenopprettede oppføringer beholder filas eldre stempel, så en annen enhets nyere versjon overskrives ikke ved neste sammenslåing. Dette er bevisst. |
| Token | `createBackupBlob` leser bare IndexedDB og en tilfeldig enhets-id. Discogs-tokenet ligger i `localStorage` og leses aldri der. Verifisert: falskt token satt i `localStorage`, fila bygget, verken tokenet eller ordet «token» står i den. |
| Sikkerhetskopi før import | Se J-01. |

### J-01 MIDDELS: sikkerhetskopien ble valgt ut fra forhåndsvisningen, ikke planen som skrives (rettet)

- **Fil:** `ExportImport.jsx` (`confirmImport`) og `backup.js` (`applyImport`).
- **Problem:** om sikkerhetskopi trengtes, ble avgjort på forhåndsvisningens plan. Kopien ble bygget fra React-tilstanden. `applyImport` lager planen på nytt ved skriving. Endres databasen i mellomtiden (en annen fane eller et annet vindu), kan importen erstatte eller slette uten kopi, eller kopien kan mangle rader som ikke var lastet inn i tilstanden.
- **Fiks:** `applyImport(incoming, mode, { beforeReplace })`. Kopien lages fra nøyaktig de radene planen ble laget mot, og bare når den planen erstatter eller sletter noe. Feiler kopien, skrives ingenting.
- **Verifisert:** sammenslåing med én erstattet plate ga én nedlasting (`vin-og-vinyl-for-import-…json`). En kopi som feiler, stopper importen: verken den nye vinen eller den endrede plata ble skrevet.

## 2. Lave funn fra Q2 (alle rettet)

| Q2 | Fiks | Verifisert |
|---|---|---|
| Q2-10 `role="status"` på seksjoner med knapper | Rollen er fjernet fra `UpdatePrompt` og `DuplicateNotice`. En `sr-only`-statuslinje som alltid er montert, annonserer i stedet: i `App.jsx` for ny versjon og `DuplicateStatus` i begge skjemaene. Teksten settes 150 ms etter montering. | Duplikat via strekkode: merknaden har ingen rolle, og statuslinja får teksten. |
| Q2-12 Oppdateringslinja manglet i feiltilstanden | `CollectionList` viser `notices` også ved feil. `App.jsx` kjører `registration.update()` når appen kommer i forgrunnen, høyst én gang i timen og bare på nett. | Bygget er grønt. Feiltilstanden og service workeren er ikke kjørt i nettleseren (se §5). |
| Q2-13 Tom skjerm etter sletting på første oppføring | Ny `leaveDetail()` i `useNav`: på dybde 0 blir oppføringen lista. Med arkets pad oppå venter den til arket har tatt paden bort, og tar den bort selv om den blir liggende. Brukes også av «finnes ikke lenger». | Detalj på dybde 0 → slett → lista på dybde 0. Detalj på dybde 1 → slett → lista. |
| Q2-14 `%VITE_PROXY_URL%` i dev-CSP | En Vite-plugin som bare gjelder `serve`, fjerner plassholderen. Produksjonsbygget stopper fortsatt hvis variabelen mangler. | CSP i dev: `connect-src 'self' https://api.discogs.com …`, og konsollen er tom. |

## 3. Nye lave funn (ikke rettet)

- **J-02 LAV:** sikkerhetskopien før import er en nedlasting uten kvittering. Chrome kan be om lov til «flere nedlastinger», og importen fortsetter likevel. Dette er eldre enn J. Må testes på telefonen. Blokkeres den, bør kopien bli et eget trykk før «Slå sammen».
- **J-03 LAV:** vin-id-er fra før Fase 9 kan i teorien være tall. Lagring gjør dem om til tekst, og da kan det oppstå en duplikatrad. Det er usannsynlig, for appen var lite brukt da. Ikke rettet.

## 4. Hele appen mot målene og designkravet

- **Rask registrering:** pluss-knappen åpner skanneren direkte, med «Ta bilde» og «Skriv tallene» som reserve. Kontrollsifferet sjekkes (feil kode avvises), og en gyldig kode slås først opp i egen samling.
- **Oppslag i butikk:** en kjent strekkode gir «Du har denne fra før» uten nettkall. Søket gjelder begge samlingene.
- **Oversikt:** listene, filter og statistikk virker. «Snittvurdering» får plass på 375 px.
- **Vurdering og notater:** vurdering, notat og status kan endres rett fra detaljsiden.
- **Foto-registrering:** dagens foto er etikett- og omslagsbilde (`PhotoCapture`, nedskalert til 800 px). Bildegjenkjenning (ADR-H1) er ikke bygget og venter på deg.
- **Designkravet (B kap. 11):** ingen gradient (bare den funksjonelle fyllstreken i vurderingsglideren), ingen `backdrop-filter`, kursiv, versaler med sperring, `scale`-trykk, emoji eller tegn brukt som ikon. Ingen tankestrek i UI-tekst. All tekst bruker skalaen med seks størrelser. Tre `style={{…}}` gjenstår, alle med dataverdier (stolpebredde og -høyde, glider). Lys flate, Lora på navn og M3-segmenter. Aksentfargen brukes bare på hovedhandlingen og aktiv fane. Kravet er oppfylt.
- **Dokumentasjon:** «Kjeller og grafitt» er merket som historikk i `PLAN.md` og byttet ut i `README.md`. README er også oppdatert om «Mer», synk og eget Discogs-token.

## 5. Verifisering

- `npm test`: 21 av 21. `vite build` (med plassholder-URL og utdata i scratchpad) er grønt, og precache har 10 filer.
- Nettleser: egen dev-server på port 5178, fordi 5177 var opptatt av en annen økt. Det er en egen origin, så ekte data er ikke rørt. Testet er sletting (dybde 0 og 1), gravsteiner, «Slå sammen» med forhåndsvisning og kopi, kopi som feiler, deling uten token, strekkode (feil og gyldig), duplikat og statistikk. Alle testposter og gravsteiner er slettet (0 igjen).
- `code-review` på egen diff fant ett viktig funn: en pad kunne bli liggende ved sletting på dybde 0. Det er rettet.

**Ikke testet:** ekte kamera og skanning (kameraet er blokkert i nettleserpanelet), Android-delingsark, Android-tilbakegest i installert PWA, skjermleser, service worker-oppdatering (kjører ikke i dev) og vinsøk (feiler på localhost, som ventet).

## Venter på deg

1. **Test skanneren på telefonen.** Lukk appen helt og åpne den to ganger først. Leser den ikke, ta skjermbilde av «Diagnostikk».
2. **Test synk mellom to enheter:** Mer → Del samlingen, og på den andre enheten Mer → Hent fra fil → Slå sammen. Sjekk at sikkerhetskopien før import faktisk lastes ned (J-02).
3. **Discogs-token i appen:** Mer → Discogs-søk.
4. **Q1-02:** flytt appen til egen adresse. I dag deler den lagring med Språkappen og Meditering.
5. **Selvhostede fonter (Q2):** last ned Lora og Google Sans Flex (`.woff2`).
6. **Foto-gjenkjenning (H, ADR-H1):** Anthropic-konto, kreditt, `ANTHROPIC_API_KEY` som Worker-secret og ditt ja til Worker-deploy. Sjekk om Cloudflare-kontoen er Free eller Paid.
7. **Automatisk synk (H, trinn 2):** ditt ja og en Worker-deploy.

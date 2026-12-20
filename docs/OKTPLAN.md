# Øktplan — Vin og vinyl (analyse + forbedring)

**Hjerteslag (hovedøkten):** 2026-12-20 01:32
**Appmappe:** `/Users/peterhegg/Documents/Jobb/Apper/Vin og vinyl`
**Live:** https://peterhegg.github.io/vin-og-vinyl/

Levende dokument. Hovedøkten oppdaterer status, hjerteslag og endringslogg. Planen følges; endringer logges nederst.

## Dine valg (2026-12-20)

| Tema | Valg |
|---|---|
| Omfang | Analyse **og** fikse |
| Publisering | Push til `main` (live) etter grønn bygg/test, uten å spørre |
| Mål | Rask registrering, oversikt, oppslag i butikk, vurdering/notater |
| Enhet | Android (PWA) |
| Søket som feiler | Claude feilsøker og deployer; brukeren skriver selv inn nøkler |
| Nøkler | Har dem, ikke lagt inn |
| Design | Ny visuell identitet; HTML-mockups før koding; vis bredde (mørk, lys, fargerik) |
| Irritasjon | Lite brukt ennå |
| Nye funksjoner | Foto-registrering, statistikk/oversikt, synk mellom enheter |
| Språk | Norsk UI, engelsk kode/kommentarer |
| Kvote | Maks kvalitet |
| Samtidige økter | 2 |
| Omstart ved grense | Timer i hovedøkten + planlagt oppgave som reserve |
| Leveranse | Markdown i prosjektet + privat nettside |

I tillegg: jobb automatisk, spør bare ved noe veldig alvorlig.

## Funn fra kartleggingen

1. Både vin- og vinylsøk feiler på live-appen. `vin-og-vinyl-proxy` er deployet (svarer 401 uten token), årsak ukjent.
2. Vin-kort viser ikke at en vin står på ønskelista (vinylkort gjør).
3. Søk og filtre tar ca. 35–40 % av mobilskjermen før lista starter.
4. Emoji (📷, 🖼️) står igjen selv om appen ellers bruker egne SVG-ikoner.
5. Vinsøk gir bare navn (begrensning i Vinmonopolets API) — bremser «rask registrering».
6. Lange skjema (ca. to skjermhøyder).
7. Ingen statistikk, foto-gjenkjenning eller synk.

## Økter

Maks 2 samtidig. Bare **én** økt skriver app-kode om gangen. Alle jobber i samme mappe og committer kun egne filer.

| ID | Oppgave | Modell / effort | Skills | Venter på | Leverer | Status |
|---|---|---|---|---|---|---|
| A | Analyse: funksjoner, mål, kode, feil | Opus 5.5 / high | `bugreview`, `engineering:tech-debt` | — | `docs/analysis/A-funksjoner.md` | **ferdig** (rapport + K-01, `d04ae7c`) |
| B | Analyse: design, farger, brukervennlighet | Fable 5.2 / high | `design:design-critique`, `design:accessibility-review`, `design:ux-copy` | — | `docs/analysis/B-design.md` | **ferdig** (`f4167f5`) |
| C | Feilsøk søket, fiks og deploy Worker | Opus 5.5 / high | `engineering:debug`, `engineering:deploy-checklist` | A | Fungerende søk | **kjører** (i A-økten) |
| D | Mockups: 3 visuelle identiteter | Fable 5.2 / high | `anthropic-skills:theme-factory`, `design:design-system` | B | `docs/mockups/` + privat side | **kjører** (i B-økten) |
| H | Utredning: foto-registrering og synk (løsning, kostnad, nøkler) | Opus 5.5 / high | `engineering:architecture`, `claude-api` | A | `docs/analysis/H-foto-synk.md` | venter |
| E | Fikse funksjonsfunn fra A | Opus 5.5 / high | `engineering:code-review` | A, C | Commits på `main` | venter |
| F | Bygge valgt identitet og ny layout | Fable 5.2 / high | `design:design-handoff`, `design:accessibility-review` | D + ditt valg, E | Commits på `main` | venter |
| G | Statistikk/oversikt | Opus 5.5 / high | `dataviz` | F | Commits på `main` | venter |
| I | Bygge foto-registrering og synk | Opus 5.5 / xhigh | `claude-api`, `engineering:testing-strategy` | H + ditt valg, G | Commits på `main` | venter |
| J | Sluttkontroll: feil, sikkerhet, test | Opus 5.5 / xhigh | `sikkerhetsanalyse`, `bugreview`, `code-review` | alt over | Rapport + fikser | venter |
| Hoved | Samle `docs/ANALYSE.md` og privat side; styre øktene | denne økten | — | A, B | Helhetlig analyse | analysen samlet; styrer øktene |

Rekkefølge: A + B → C + D → H + E → F → G → I → J.

Stopper du ved et valg (D, H) går øktene videre med det som ikke venter på valget.

## Faste regler for underøktene

- Les aldri `.env`-filer. Skriv aldri nøkler eller tokens inn noe sted; gi brukeren kommandoen.
- Kode, kommentarer på engelsk. UI-tekst på norsk.
- Liten skjerm og Android/Chrome først.
- Ikke ødelegg eksisterende data: IndexedDB `vinkjeller-db` og eksportformatet må være bakoverkompatible.
- `git add` med eksplisitte stier. Aldri `git add -A`. Push kun etter grønn bygg og verifisering.
- Ingen nye betalte tjenester eller kontoer uten brukerens ja.

## Designkrav fra deg (bindende)

> «Jeg ønsker ikke "typisk" KI-layout. Dette skal se proff ut og ikke hjemmesnekret vibekoding. Pass på å bruke farger og font som proffe tilsvarende apper bruker. Samme med struktur»

Gjelder B, D, F, G, I og J. Sitatet tas med ordrett i hver brief.

- Farger, typografi og struktur begrunnes i proffe, tilsvarende apper (vin, vinyl/samling, Material 3 på Android), med kilde.
- Mønstre kan lånes; merkevare, logo og grafikk kopieres ikke. Fonter med fri lisens.
- B lister «KI-typiske» trekk som er forbudt. D viser mockups mot den lista, F bygger etter den, J kontrollerer den.

## Kvotegrense og omstart

- 5-timers grense fornyes kl. 05:40 (20.12). Ukesgrensen fornyes mandag 21.12 kl. 08:00 (52 % brukt ved start).
- Timer i hovedøkten: hver time kl. xx:25 (CronCreate `0ee48723`). Fortsetter stoppede økter.
- Reserve: planlagte oppgaver `vin-vinyl-vakt-1` (20.12 kl. 05:52) og `vin-vinyl-vakt-2` (21.12 kl. 08:12). Gjør ingenting hvis hjerteslaget er under 90 minutter gammelt; ellers vekker de hovedøkten `local_5b4915a0-097b-459d-9dcd-fd0a55f0e4a7`, eller tar over.
- Krever at Claude-appen er åpen og Mac-en våken.

## Endringslogg

- 2026-12-20 01:05 — Første versjon.
- 2026-12-20 01:11 — A (Opus 5.5, high) og B (Fable 5.2, high) startet og jobber. Du har gitt tillatelse til at hovedøkten velger modell og effort per økt uten å spørre.
- Nye økter kan bare startes rett etter din melding eller når en underøkt melder seg ferdig. Ellers fortsettes eksisterende økter, og nye foreslås som kort.
- 2026-12-20 01:12 — Vaktene satt opp (timer + to planlagte oppgaver) etter ditt ja.
- 2026-12-20 01:14 — Nytt designkrav fra deg: proff uttrykk, ingen «KI-layout». Sendt til B (ligger i kø til den er ledig), låst for D, F, G, I og J.
- 2026-12-20 01:25 — Vaktrunde: A leverte rapporten (18 funn, 0 kritiske, 4 høye) og fikser nå K-01 (varig lagring + sikkerhetskopi-påminnelse) etter din melding der. A teller som kodeskriver til den er ferdig, så C og E venter. B leverte rapporten. Ingen nye økter startet (to kjører).
- Til briefen for C: Workeren sender Vinmonopolets 401 videre uendret, så feil Vinmonopolet-nøkkel ser ut som feil app-token (skilles på feltet `error`). Se også K-04 og K-09 i A-rapporten.
- 2026-12-20 01:32 — A og B ferdige. C gis til A-økten og D til B-økten, fordi de sitter på bakgrunnen (samme modell og effort som planlagt). Samlet analyse i `docs/ANALYSE.md` og privat side: https://claude.ai/artifact/7MSHNqsNe1bpARH8eWvZfp
- Neste når en plass blir ledig: H (utredning foto/synk), så E.

## Øktlenker

| ID | Sesjon |
|---|---|
| A | **ferdig** (rapport + K-01, `d04ae7c`) |
| B | **ferdig** (`f4167f5`) |

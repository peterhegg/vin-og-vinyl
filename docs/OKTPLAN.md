# Øktplan — Vin og vinyl (analyse + forbedring)

**Hjerteslag (hovedøkten):** 2026-12-20 — Runde 2 er startet (egne bilder, tre vinlister, «Planlegg kvelden»)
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

Én oppgave = én økt. Maks 2 aktive. Bare én skriver app-kode om gangen.

| ID | Oppgave | Økt | Modell / effort | Venter på | Status |
|---|---|---|---|---|---|
| A, C | Analyse funksjoner; søk og Worker | `local_23116b90-847d-4591-90a7-19de00d879ff` | Opus / high | — | ferdig |
| B, D | Designanalyse; mockups | `local_fc78a359-ef01-4adc-aee6-cf6b574e30e6` | Fable / high | — | ferdig, valgt B · Lys «Etikett» |
| E | Fikse funksjonsfunn | samme økt som K | Opus / xhigh | — | ferdig (`05fb619`) |
| K | Strekkodeskanner (topp prioritet) | `local_46d0be5e-5859-4143-8f99-6aecc1562bf1` | Opus / xhigh | — | **ferdig** og publisert (`8c937e3`, `972d93c`); leser strekkoder på telefonen din |
| Q1 | Sikkerhet og bug, runde 1 | `local_381fc2dd-df65-4258-96c9-1bab16c28616` | Opus / xhigh | fiks: K ferdig | **ferdig** (`1df98ed`, `d667565`); røyktestet live av hovedøkten |
| H | Utredning foto/synk | `local_b67ad815-0aad-4d74-a61f-d3533ecd63b2` | Opus / high | — | **ferdig** (`e7b322d`) |
| F | Nytt design | `local_1356b7e8-d411-4841-b059-e606b2c9f7b7` | Fable / high | Q1-fiks | **ferdig** og publisert (`30a570e`); kontrollert live av hovedøkten |
| G | Statistikk/oversikt | `local_014f02f1-0401-4758-b0bb-a82f1dcaa8be` | Sonnet / high | F | **ferdig** og publisert (`302d28e`); kontrollert live av hovedøkten |
| Q2 | Sikkerhet og bug, runde 2 | `local_342fed80-b22e-431d-ab8f-848e72541dc3` | Opus / high | G | **ferdig** og publisert (`f2a6176`); røyktestet live av hovedøkten |
| I | Synk uten nye nøkler: datamodell, «Slå sammen»-import, «Send til annen enhet» | `local_9aa47a0f-732c-439e-98b1-e049ad3c16e8` | Opus / xhigh | H, Q2 | **ferdig** og publisert (`4ad1e27`); røyktestet live av hovedøkten |
| J | Sluttkontroll (inkl. runde 3) | `local_c6b2c37e-783e-4617-8f13-e884fc22f2a5` | Opus / xhigh | I | **ferdig** og publisert (`f8b017a`); røyktestet live av hovedøkten |
| L | Strekkodekilde for vin (undersøkelse) | `local_091ff0f6-29b8-470b-b595-e0a4c5cc2431` | Sonnet / medium | ditt valg | **ferdig** og publisert (`ef4cf66`): skannet vin slås opp hos Vinmonopolet |

Rekkefølge: K (Q1-analyse og H samtidig) → Q1-fiks → F → G → Q2 → I → J.

**Status:** alle økter er ferdige. Sluttrapport: `docs/SLUTTRAPPORT.md`. Vaktene (cron og planlagte oppgaver) er slettet. Det som gjenstår, står under «Venter på deg».

## Runde 2 — «Planlegg kvelden», tre vinlister, egne bilder

Bestilling og dine 20 valg: `docs/analysis/R2-valg.md`.

| ID | Oppgave | Økt | Venter på | Status |
|---|---|---|---|---|
| M | Vinyl uten strekkode | `local_644ac675-38c7-41c4-937c-6caf7d493c8e` | — | **ferdig**; virker på telefonen din |
| P | Platekompaniet og Big Dipper (undersøkelse) | `local_ca5ddf45-c021-4e9c-8d08-e83777497f56` | — | **ferdig** (`f13debb`): søkelenker først |
| N | Egne bilder på vin og plate | `local_58b7d288-d07d-4b29-8ee8-7bee3900fa67` | — | **ferdig** og publisert (`0c26d16`) |
| Q | Design av «Planlegg kvelden» | `local_92c0901f-2234-4792-9802-9fd53e787148` | P (butikklenker) | **ferdig**; skissene (`85f1f7e`) er godkjent av deg |
| O | Tre vinlister | `local_2481cb07-a0d0-4622-8cd5-3c690fb49edc` | N | **ferdig** og publisert (`1b8fbbe`) |
| R | Bygge «Planlegg kvelden» | `local_9dff0e6b-027e-4c1a-be4e-c3b17dd00d28` | — | **ferdig** og publisert (`03e736d`, Worker deployet, 116 tester) |
| S | Sikkerhet og feil i runde 2 | `local_7e17d0ed-68d9-4ce4-9ee6-bf9fde6c741e` | R | **ferdig** og publisert (`1e3e021`, Worker deployet, 127 tester); tre valg til deg (V-01 til V-03) |
| T | Vinyl: rullgardin for filter (artist, sjanger, tiår; Platetilstand sist) | `local_0ac9807e-0944-4677-a83d-8c04a37340c5` | — | **ferdig** og publisert (`f371317`, 152 tester) |
| U | Egen adresse for appen (Q1-02): utredning og forberedelser, ingen overgang | `local_21e5347d-69b6-4204-ae09-82376c200526` | — | **ferdig** (`73f61d7`, `b9015f9`): ny adresse live, flyttingen gjenstår hos deg |
| V | Vin: filter-rullgardin som på Vinyl | `local_ede9c5ff-907a-4d9e-b9ee-7659b1ec0038` | T | **ferdig** og publisert (`598ada5`, 176 tester) |

## Styring

- Bare hovedøkten starter økter og deler ut oppgaver. Ingen økt tar over en annen økts oppgave.
- Neste økt får «Kjør» først når forrige er sjekket: commit i `git log`, ingen ucommittede filer fra den, grønt bygg.
- Spar token: sluttrapport på maks 10 linjer; hovedøkten sjekker git framfor øktlogger; ingen meldinger til ferdige økter.

## Faste regler for underøktene

- Les aldri `.env`-filer. Skriv aldri nøkler eller tokens inn noe sted; gi brukeren kommandoen.
- Kode, kommentarer på engelsk. UI-tekst på norsk.
- Liten skjerm og Android/Chrome først.
- Ikke ødelegg eksisterende data: IndexedDB `vinkjeller-db` og eksportformatet må være bakoverkompatible.
- `git add` med eksplisitte stier. Aldri `git add -A`. Push kun etter grønn bygg og verifisering.
- Ingen nye betalte tjenester eller kontoer uten brukerens ja.
- Hver byggeøkt kjører `code-review` på egen diff før push.
- Delt mappe: ingen `git stash`, `--autostash`, `reset`, `checkout`/`restore` eller `clean`.
- Kritiske og høye funn i en sikkerhets-/bugrunde rettes før neste byggeøkt starter. QA-økten er alltid en annen enn den som skrev koden.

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

## Alenearbeid (mens du er borte)

- **Stående ja** til deploy og modellvalg: ikke spør, gjør det og meld etterpå. Planen og øktene kan endres underveis.
- Ingen spørsmål og ingen venting. Forsiktigste fornuftige valg noteres i endringsloggen.
- Parkeres: nye pakker/nedlastinger (utover `zxing-wasm`), nøkler, kontoer, betalte tjenester, stoppet Worker-deploy, endringer utenfor prosjektmappa.
- Valg etter H (foto/synk): I bygger bare det som er gratis og uten nye nøkler; resten venter.

## Venter på deg

- **Prøv runde 2 på telefonen** (bilder, tre vinlister, «Planlegg kvelden»). Lukk appen helt og åpne den to ganger. Oppdater begge telefonene før du sender filer mellom dem.
- Svar på tre valg fra S (V-01 til V-03). Se `docs/SLUTTRAPPORT.md` punkt 13.
- Discogs-token i appen: Mer → Discogs-søk.
- **Skanne en plate på telefonen** (vin leses). Leser den ikke: skjermbilde av «Diagnostikk».

- **Flytte til ny adresse** https://vin-og-vinyl.pages.dev/ (Q1-02, klar). Dine steg står i `docs/analysis/U-egen-adresse.md`: Cloudflare-token og `gh secret set CLOUDFLARE_API_TOKEN`, prøv ny adresse på telefonen, slå på flyttemeldingen, flytt samlingen med sikkerhetskopi, legg inn Discogs-token på nytt.

- Foto-registrering (fra H): Anthropic-konto, kreditt og `ANTHROPIC_API_KEY` som Worker-secret, `@anthropic-ai/sdk`, deploy. Sjekk om Cloudflare-kontoen er Free eller Paid.
- Automatisk synk (fra H): Worker-deploy og ditt ja.
- Slette gammel Worker `vinkjeller-proxy` (svarer fortsatt, gammel kode uten sperre; appen bruker den ikke). Krever ditt ja.
- Selvhostede fonter: krever nedlasting (hentes nå fra Google Fonts).
- Vite-oppgradering til 8.1.7+ (Q1-07): krever nedlasting; berører bare utviklingsserveren.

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
- 2026-12-20 01:38 — C: vinsøk mangler `VINMONOPOLET_KEY` på `vin-og-vinyl-proxy`; vinylsøk får 429 fra Discogs (årsak ikke påvist). Auto-modus blokkerte `wrangler deploy`.
- 2026-12-20 01:38 — E startet (Opus 5.5, high) i ledig plass, før H: feilretting er viktigere enn utredning. H kommer etter.
- 2026-12-20 01:39 — Worker `vin-og-vinyl-proxy` er deployet (01:36, av C) etter ditt ja. A/C tester søket live.
- 2026-12-20 01:48 — Du har gjort strekkodeskanneren til topp prioritet (du sluttet å bruke appen på grunn av den). Ny oppgave K, lagt til E-økten rett etter det den holder på med (xhigh). Går foran F, G, H og I.
- 2026-12-20 01:49 — Du har godkjent Open Food Facts for ukjente vin-strekkoder; sendt til E-økten (oppgave K). A/C har bygd Discogs-søk rett fra telefonen (`1d21902`); tokenet legger du inn under Innstillinger. E-fiksene er committet (`05fb619`), D-mockups ligger i `docs/mockups/`.
- 2026-12-20 01:53 — D ferdig: mockups i `docs/mockups/` og privat side https://claude.ai/artifact/4R6Yjxeq98WeRjw9dZMGiW. F venter på ditt valg. Du godkjente `zxing-wasm` til skanneren.
- 2026-12-20 01:54 — Du valgte **B · Lys «Etikett»**. Du ba om sikkerhets- og buganalyse med fiks i flere omganger: Q1 (nå), Q2 (etter layout og statistikk), Q3 (etter foto og synk) og J til slutt.
- 2026-12-20 01:56 — Du vil ikke spørres om nye økter eller modeller. Stående ja for Sonnet, Opus og Fable. Videre arbeid gis til økter som alt har riktig modell.
- 2026-12-20 01:58 — Du går fra Mac-en. Alenearbeid-regler sendt til E og Q1; Mac-en holdes våken mens øktene jobber.
- 2026-12-20 02:00 — `VINMONOPOLET_KEY` er lagt inn (bekreftet i Workeren). H kjører i A-økten (du ba den fortsette). Tre økter samtidig, mot to du valgte: H skriver bare et dokument.
- 2026-12-20 02:01 — H fikk egen økt (Opus 5.5, high), startet av A. Rammer for alenearbeid sendt.
- 2026-12-20 02:06 — Omorganisert på din beskjed: én økt per oppgave, bare hovedøkten starter økter. F, G, Q2, I og J opprettet med egne briefer. Runde 3 slått sammen med J for å spare token.
- 2026-12-20 02:07 — Q1 retter Worker-funnene parallelt med K (ingen felles filer); UI-funnene tas etter K.
- 2026-12-20 02:07 — H ferdig. Foto-registrering krever betalt API og venter på deg; I bygger bare den gratis synk-delen.
- 2026-12-20 02:07 — Du sa ja til Worker-deploy. **Gjenstår:** når Q1 har committet Worker-rettelsene (del 2a), går hovedøkten gjennom diffen, kjører `npx wrangler deploy`, tester live (rollback: `npx wrangler rollback`).
- 2026-12-20 02:08 — Stående tillatelse til deploy og modeller. F, G, Q2, I og J er bare opprettet og bruker ingenting før «Kjør»; maks 2 jobber samtidig.
- 2026-12-20 02:14 — K ferdig. Worker deployet av hovedøkten (rollback: `npx wrangler rollback`), testet: vinsøk og sperre virker. Q1 del 2b startet.
- 2026-12-20 02:24 — Q1 ferdig. Hovedøkten røyktestet live (lagring, ulagret-vakt, advarsel): ok. F startet. Lagt til forhåndsvisning `vin-og-vinyl` (port 5177) i `Apper/.claude/launch.json`.
- 2026-12-20 02:59 — F ferdig. Kontrollert live: nytt design, skanner-skjerm og lagring virker. Femtimerskvoten er 94 %, så G venter til 05:40. (Service worker lar seg ikke registrere i hovedøktens nettleserrute, heller ikke for andre apper: miljøet, ikke appen.)
- 2026-12-20 05:44 — Kvoten nullstilt (0 %, uke 63 %). G startet.
- 2026-12-20 05:49 — G ferdig og kontrollert live. Q2 startet.
- 2026-12-20 05:58 — Q2 ferdig og røyktestet live (tilbake lukker ark, appen blir). I startet.
- 2026-12-20 06:13 — I ferdig og røyktestet live (database v2→v3, lagring, del/hent). J startet.
- 2026-12-20 06:26 — J ferdig og røyktestet live (lagre, slette, tom liste). Vaktene slettet. Planen er avsluttet.
- 2026-12-20 — Telefontest: skanneren leser. K: skannet kode huskes gjennom navnesøk (`972d93c`, publisert). L: fant ingen tillatt kilde med strekkoder for vin; venter på deg.
- 2026-12-20 — L: du valgte å bygge oppslaget. Publisert (`ef4cf66`, Worker `674bbbbc`). Av-bryter: `BARCODE_LOOKUP` i `wrangler.toml`.
- 2026-12-20 — Runde 2 bestilt og planlagt. N, P, Q startet; O, R, S venter på «Kjør».
- 2026-12-20 — M og P ferdige. Du vil se skissene før R bygger.
- 2026-12-20 — N ferdig og kontrollert. O startet. Q: skisser til godkjenning https://claude.ai/artifact/5dKdUvs5qVV5PAz5RcAWhX
- 2026-12-20 — O ferdig og kontrollert. Q tegnet om etter tilbakemeldingen din; R venter på godkjenning.
- 2026-12-20 — Du godkjente de reviderte skissene. «Kjør» sendt til R. S starter når R er ferdig og kontrollert.
- 2026-12-20 — R ferdig og kontrollert: Pages grønn, 116 tester, Worker-rute `/evening/plan` har grenser 10/dag og 40/mnd, egen rate limit og Origin-sjekk. Ikke gjort: «Hent spor og spilletid» (spec 6b/25). S startet; får også 422-feilen i vinsøket (flerords).
- 2026-12-20 — S ferdig og kontrollert (`1e3e021`): 127 tester, Pages grønn, Worker deployet. 8 funn rettet (vinsøk med mellomrom, cache-nøkkel, `/features`-grense, KI-budsjett gis tilbake ved avvisning, størrelsestak, stilnavn, dobbel lagring, tilgjengelighet). V-01 til V-03 venter på deg. Runde 2 er ferdig.
- 2026-12-21 — «Hent spor og spilletid» ferdig og kontrollert (R, `6887864`): 136 tester, Pages grønn, Worker uendret. Ikke prøvd mot ekte Discogs. Ingen økter igjen; resten er dine punkter.
- 2026-12-21 — Ny oppgave T fra deg: rullgardin med alle filtermåter på Vinyl-siden (artist, sjanger, tiår), Platetilstand sist, Samling/Ønskeliste-knappene beholdes. Egen økt (Sonnet 5.5, high) startet.
- 2026-12-21 — T ferdig og kontrollert (`f371317`): rullgardin «Filtrer på» (Artist, Sjanger, Stil, Plateselskap, Format, Tiår, Platetilstand sist) med flervalg og antall. Ikke prøvd på telefon.
- 2026-12-21 — Du sa ja til U (egen adresse) og V (Vin-filter). U forbereder bare; selve overgangen og alt som krever konto, domene eller DNS gjør du etter veiledning.
- 2026-12-21 — V ferdig og kontrollert (`598ada5`): «Filtrer på» på Vin-siden (Type, Land, Region, Drue, Produsent, Leverandør, Årgang, Tiår; Vurdering og Pris sist), delt kode i `src/shared/facets.js`. 176 tester, Pages grønn.
- 2026-12-21 — U ferdig og kontrollert (`73f61d7`, `b9015f9`): ny adresse https://vin-og-vinyl.pages.dev/ er live (manifest og start_url riktige), Worker godtar begge adresser, gammel adresse uendret. U opprettet Cloudflare Pages-prosjektet `vin-og-vinyl` i kontoen din og deployet første versjon. Automatisk oppdatering av ny adresse venter på `CLOUDFLARE_API_TOKEN`. Flyttemeldingen er av til du sier fra. Ikke prøvd på ekte telefon.
- 2026-12-21 — Opprydding i sidepanelet etter din beskjed: alle ferdige økter (A–T og V, H, og de gamle byggefasene fra september) er arkivert og kan gjenopprettes fra Arkivert-lista. U står igjen fordi flyttingen til ny adresse ikke er fullført.

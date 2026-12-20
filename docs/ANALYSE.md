# Vin og vinyl — samlet analyse

20.12.2026. Detaljer: [funksjoner og kode](analysis/A-funksjoner.md) og [design, farger og bruk](analysis/B-design.md). Gjennomføring: [øktplan](OKTPLAN.md).

## Stemmer appen med målet?

**Delvis.** Grunnmuren er god: lokal lagring, offline, sikkerhetskopi, ingen kritiske feil. Men ett av fire mål er nesten ikke dekket, og uttrykket er laget for stemning mer enn tempo.

| Mål | Dom | Viktigste grunn |
|---|---|---|
| Rask registrering | Vinyl god når søket virker, vin svak | Vinsøk gir bare navnet; begge søk feiler live |
| Oversikt | Delvis | Bare totaltall; statistikk regnes ut, men vises ikke |
| Oppslag i butikk | Svak | Skanning og søk sjekker aldri egen samling |
| Vurdering og notater | God funksjon, tung vei dit | 5 trykk og tre rulleetapper |

## Funksjoner

Virker: to samlinger (eier/ønskeliste), Vinmonopolet- og Discogs-oppslag, strekkodeskanner, foto, filtre og sortering, vurdering og notater, Goldmine-grading, sikkerhetskopi, offline, installerbar PWA.

Mangler: «har jeg den?», statistikk, synk mellom enheter, foto-gjenkjenning.

## Feil

18 funn: 0 kritiske, 4 høye, 7 middels, 7 lave.

| Nr. | Alvor | Funn | Status |
|---|---|---|---|
| K-01 | Høy | Samlingen kunne slettes av nettleseren, uten påminnelse om sikkerhetskopi | **Fikset** (`d04ae7c`) |
| K-02 | Høy | «Har jeg den?» finnes ikke | Økt E |
| K-03 | Høy | Strekkoden på vin lagres aldri | Økt E |
| K-04 | Høy | Vin-strekkode bruker en parameter API-et ikke har (ikke sjekket live) | Økt C |
| K-05 | Middels | Dobbelttrykk på «Lagre» lagrer to ganger | Økt E |
| K-06 | Middels | Ingen beskjed når lagring eller sletting feiler | Økt E |
| K-07 | Middels | Databasefeil vises som «Kjelleren er tom» | Økt E |
| K-08 | Middels | Søk i samlingen finner ikke land, type, år, plassering eller strekkode | Økt E |
| K-09 | Middels | Discogs-søket filtrerer ikke på vinyl | Økt C |
| K-10 | Middels | Alle søkefeil gir samme melding | Økt C |
| K-11 | Middels | Vin-detaljen viser ikke status, og en vin kan ikke flyttes fra ønskelista | Økt E |

## Design

- Første vin i lista starter 350 px ned på en skjerm på 800 px. Med alle filtre åpne: 526 px.
- Mørkt på mørkt: flater skiller seg fra bakgrunnen med bare 1,09–1,25:1.
- Vin og vinyl ser nesten like ut (aksentene 1,16:1, flatene 1,01:1).
- 16 av 20 trekk som kjennetegner «KI-layout»: gradienter, frostet glass, kort på alt, emoji som ikon, kursiv stemningsskrift, gull på alt.
- Referanseappene (Vivino, CellarTracker, InVintory, Discogs, CLZ Music) er i hovedsak lyse og flate, har én aksentfarge og lar bildene bære fargen.

Behold: fargetokens med bytte per samling, 48 px trykkflater, egne strekikoner, gode feiltekster, tydelig sletteflyt.

## Farger og kontrast

Teksten har god kontrast (5–16:1). Dette feiler:

| Element | Målt | Krav |
|---|---|---|
| Plassholdertekst i felt | 3,5:1 | 4,5:1 |
| Fokus på tekstfelt | 1,2:1 | 3:1 |
| Fylt kork mot tom kork | 1,6–1,9:1 | 3:1 (eneste signal) |
| Aktiv mot inaktiv fane | 1,3:1 | 3:1 (eneste signal) |

## Brukervennlighet

- Registrere vin: 4–5 trykk og rulling forbi hele skjemaet. Mål: 3 trykk uten rulling.
- Vurdere noe som alt er registrert: 5 trykk. Mål: 2, direkte i detaljvisningen.
- Søkefeltet ligger øverst og «Lagre» langt nede, begge utenfor tommelens rekkevidde.
- 20 tekstforslag, for eksempel «Nyest tilsatt» → «Sist lagt til», og én betegnelse for vurdering.

## Rekkefølge videre

1. **C:** få søket til å virke live (K-04, K-09, K-10).
2. **D:** mockups i tre retninger. **Du velger.**
3. **E:** skrivefeil-vern, bredere søk, vin-status og «har jeg den?».
4. **F:** bygge valgt identitet.
5. **H, G, I:** statistikk, foto-registrering og synk.
6. **J:** sluttkontroll.

## Forbehold

- Ikke testet på en fysisk Android-telefon.
- Referanseappene er sett som skjermbilder i Google Play og målt på nettsidene, ikke brukt på telefon.
- K-04 og K-09 er ikke bekreftet mot de ekte API-ene.

# Runde 2 — bestilling og valg (2026-12-20)

Felles underlag for øktene i runde 2. Hovedøkten eier fila.

## Bestillingen

- Ny funksjon «Planlegg kvelden»: en kveld med vinyl og vin, eller bare én av delene, ut fra biblioteket.
  Appen spør om bl.a. antall personer, hvor mye vin som skal kjøpes inn, mat, antall timer og musikksmak.
- Plater: kun fra samlingen og ønskelisten. Vis gjerne om de finnes hos Platekompaniet eller Big Dipper.
- Vin deles i tre: **Vinkjelleren** (på lager), **Dine viner** (vurdert, i biblioteket), **Ønskeliste**.
  Planen bruker Vinkjelleren, anbefalinger fra Vinmonopolet og egne viner med høy score.
- Egne bilder på vin og plate, vist i oversikten og på siden til vinen/plata.

## Valgene

| # | Spørsmål | Valg |
|---|---|---|
| 1 | Plassering | Egen fane nederst |
| 2 | Spørsmål | Veiviser, ett per skjerm, kan hoppe over |
| 3 | Planen inneholder | Tidslinje, handleliste, servering (temperatur, lufting, rekkefølge), snacks/tilbehør |
| 4 | Lagring av plan | Bare vises, lagres ikke |
| 5 | Musikkspørsmål | Sjanger, stemning/energi, tiår, artister gjestene liker |
| 6 | Ønskelisteplater | Kan være med, merket «må kjøpes», havner på handlelisten |
| 7 | Butikkinfo | På ønskelisten og i kveldsplanen |
| 8 | Musikkoppsett | Rekkefølge med tider (side A/B utover kvelden) |
| 9 | Kjeller → Dine viner | «Åpnet en flaske»: teller ned, ber om vurdering; vises begge steder så lenge det er flasker igjen |
| 10 | Eksisterende viner | Appen sorterer: har flasker → Vinkjelleren, vurdert → Dine viner, ønske → Ønskeliste |
| 11 | «Høy score» | Bare toppkarakter |
| 12 | Mat | Velg fra liste + fritekst |
| 13 | Anbefalinger | AI foreslår viner, appen sjekker navnet i Vinmonopolets offisielle søk. Pris er usikker; ikke uoffisielt søk |
| 14 | Pris | Spør hver gang |
| 15 | AI | Faste regler gir gratis plan (virker uten nett); knapp «Forbedre med AI» |
| 16 | Mengde vin | Brukeren sier antall flasker, appen velger hvilke |
| 17 | Egne bilder | Flere per vin/plate, ett hovedbilde |
| 18 | Visning | Miniatyr i oversikten + stort på detaljsiden |
| 19 | Alkoholfritt | Nei |
| 20 | Rekkefølge | Bilder og tre vinlister først, så kveldsplanen |

## Faste regler for alle øktene i runde 2

- Kode på engelsk, UI på norsk, design «B · Lys Etikett»; proft uttrykk som sammenlignbare apper, ikke typisk KI-layout.
- Les aldri `.env*`; skriv aldri inn eller vis nøkler.
- Delt mappe: `git add` bare egne filer; ingen `git stash/reset/checkout/restore/clean`.
- Ikke start andre økter. Ikke rør `docs/OKTPLAN.md`, `docs/SLUTTRAPPORT.md` eller denne fila.
- `docs/analysis/L-vinoppslag.md` committes ikke (repoet er offentlig). Ikke commit brukerens bilder.
- Commit, push og `wrangler deploy` (etter `docs/DEPLOY.md`) har stående tillatelse. Kontroller live.
- Ingen datatap: endringer i IndexedDB, eksport/import og «Slå sammen» testes med gamle data.
- Avslutt med kort rapport: hva virker, commit, hva er ikke testet.

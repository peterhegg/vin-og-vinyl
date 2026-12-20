# Mockups – tre designretninger

HTML-mockups av «Vin og vinyl» i tre retninger, bygget etter `docs/analysis/B-design.md` kap. 10–12.
Åpne `index.html` (trenger nett for skriftene). Ingen app-kode er endret.

**Valgt retning (20.12.2026): B · Lys «Etikett».** Økt F bygger etter denne.
Tokens står i `themes.css` under `.mk[data-dir="b"]`, komponentene i `mockup.css`.
A og C er ikke valgt. Om A skal bli kveldsmodus er ikke avgjort.

| Retning | Kort | Skrift |
|---|---|---|
| B · Lys «Etikett» | Hvit bunn, serif på navn, én dempet aksent per samling | Lora + Google Sans Flex |
| A · Mørk «Hi-fi» | Samme struktur i mørk drakt, lyse knapper | Google Sans Flex |
| C · Fargerik «Platebar» | Fargeflate øverst, antall som overskrift, svarte knapper, rutenett | Lexend Deca |

**Planlegg kvelden (20.12.2026):** `kveld.html` viser veiviser, plan, AI-ark og butikklenker i B. Egne filer `kveld.css` og `kveld.js`; resten gjenbrukes. Spesifikasjon: `docs/analysis/Q-kveld-spec.md`.

## Filer

| Fil | Innhold |
|---|---|
| `index.html` | Sammenligningssiden: hver skjerm i de tre retningene |
| `themes.css` | Tokens per retning og samling. En retning er bare denne filen |
| `mockup.css` | Komponenter (knapp, merke, rad, ark, bunnlinje, felt). Leser bare tokens |
| `page.css` | Siden rundt mockupene |
| `icons.js` | Én strekikon-familie, tegnet for mockupene |
| `art.js` | Tegnede plassholdere for etiketter og omslag |
| `data.js` | Testinnhold (kap. 12.4) |
| `screens.js` | Skjermmalene |
| `app.js` | Bygger siden og holder retningene i takt |

## Skjermer

Liste vin · liste vinyl · detalj · vurdering og notat · legg til (kamera og treff) · hurtigskjema · filter · søk i begge samlinger · mer · påminnelse om sikkerhetskopi · tom samling · feil og uten nett · slettebekreftelse.

Fra commit `d04ae7c` er påminnelsen om sikkerhetskopi i listen og «Lagring på denne telefonen» under Mer tatt med.

## Målt i mockupene (360 × 800)

| | Lys | Mørk | Fargerik | I dag |
|---|---|---|---|---|
| Første rad, vin | 134 px | 174 px | 198 px | 350 px |
| Hele rader, vin | 5 | 5 | 5 | 4 |
| Første rad, vinyl | 134 px | 194 px | 197 px | 293 px |
| Hele rader / omslag, vinyl | 6 | 6 | 9 | 3 |

Minste tekst er 12 px. Knapper og ikonknapper er 48 px høye.

## Ikke med

- Ekte bilder. Etiketter og omslag er tegnet, og er ikke kopier av virkelige.
- Bevegelse og trykk-tilstander. Skjermene er stillbilder.
- Ikke prøvd på en ekte Android-telefon.

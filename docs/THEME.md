# Tema og handoff: B · Lys «Etikett»

Erstatter «Kjeller og grafitt». Valgt av brukeren 20.12.2026 (`docs/mockups/README.md`).
Begrunnelse og kilder: `docs/analysis/B-design.md` kap. 10–12. Kilden for verdiene er
`:root` i `src/styles/index.css`. Mørk modus finnes ikke.

## Oversikt

Én person, egen samling, Android-telefon (PWA), 360 × 800 som smaleste skjerm.
Lys, flat flate. Bildene og serif-navnene bærer uttrykket. Én aksent per samling.

## Layout

- Én kolonne, maks 560 px, sentrert. Marg 16 px (`--gutter`).
- Dokumentet ruller. Topplinje i underskjermer er `sticky`, bunnlinje og handlingslinje er `fixed`.
- Hovedskjermer (Vin, Vinyl, Søk, Mer) har bunnlinje. Underskjermer (detalj, skjema, legg til) har topplinje med lukk/tilbake og egen handlingslinje nederst.
- Ingen brekkpunkter. 412 px gir bare mer luft i radene. Rutenettet i vinyl er alltid tre kolonner.

## Tokens

| Token | Verdi | Bruk |
|---|---|---|
| `--bg` | `#faf8f5` | Sidebakgrunn, topplinje, handlingslinje. Også `theme-color` |
| `--surface` | `#ffffff` | Rader, felt, ark, bunnlinje |
| `--surface-2` | `#f1eee8` | Bildeflate, varsler, trykket rad |
| `--line` | `#e4dfd6` | Hårstrek mellom rader og seksjoner |
| `--field-border` | `#8a8178` | Kant på felt, merker og sekundærknapp (3,6:1) |
| `--text` | `#1c1a18` | All tekst, ikoner, fokusring, valgt segment (16,4:1) |
| `--text-soft` | `#655f58` | Metatekst, etiketter (5,9:1) |
| `--accent` | vin `#7a1f3d` · vinyl `#0f5c63` · felles `#1c1a18` | Primærknapp, hevet pluss, aktivt ikon i bunnlinjen |
| `--accent-tint` | vin `#f3e3e8` · vinyl `#dcedee` · felles `#f1eee8` | Statusmerke, valgt filtermerke, indikator i bunnlinjen |
| `--danger` / `--success` | `#b3261e` / `#1e6b3a` | Feiltekst, sletteknapp / bekreftelse |
| `--font-name` | Lora 600 | Skjermtittel, navn i liste og detalj, seksjonstittel |
| `--font-ui` | Google Sans Flex | Alt annet |

Samlingsbytte: `.app[data-collection="wine" | "vinyl" | "none"]` bytter bare `--accent`,
`--on-accent` og `--accent-tint`. Søk og Mer er `none`.

Typeskala (Material 3, uendret): 32/40 tall · 24/32 skjermtittel · 22/28 navn i detalj ·
16/24 navn i liste og brødtekst · 14/20 metatekst og knapp · 12/16 etikett og merke.
Minste tekst er 12 px. Ingen versaler med sperring, ingen kursiv.

Radius: 8 px på knapper, felt og merker, 3 px på bilder, 16 px øverst på ark.
Skygge bare på ark og den hevede plussknappen. Ingen gradient, ingen uskarphet.

## Komponenter

| Komponent | Variant | Merknad |
|---|---|---|
| `Icon` | 24 px, 18 px (`ic-sm`) | Én strekfamilie, 1,75 strek. Erstatter emoji og teksttegn |
| `.btn` | `-primary`, `-secondary`, `-danger`, `-block` | 48 px høy. `.btn-text` er understreket tekstknapp |
| `.iconbtn` | vanlig, `-outlined` | 48 × 48 |
| `.chip` | av / på (`aria-pressed`) | 36 px høy, trykkflate utvidet til 48. På = tint + 2 px kant + hake |
| `Rating` | tall i ramme | Leses som «Vurdering 8 av 10» |
| `.badge` | — | Ett per rad: «Ønskeliste» eller «Vil ha igjen» |
| `.row` | vin (56 × 72 etikett), plate (64 × 64 omslag) | Navn to linjer, metalinje, fotlinje. Hele raden er én knapp |
| `Sheet` | ark nederst | `dialog`, fokus fanges, Escape og tilbakeknapp lukker |
| `RatingInput` | tall, −/+, skyveknapp 0–10 | 0 betyr ingen vurdering |
| `SegmentedToggle` | 2 valg | Valgt = mørk fyll + hake |
| `BottomNav` | Vin · Vinyl · ＋ · Søk · Mer | Aktiv = indikator bak ikon + halvfet tekst |
| `ActionBar` | fast nederst | Primærhandling i full bredde |

## Skjermer

| Skjerm | Oppbygging |
|---|---|
| Liste | Tittelrad med søk- og skannikon (vinyl: også bytte mellom omslag og liste) → merkerad (Filter, sortering, Ønskeliste) → oppsummering → rader |
| Filter / sortering | Ark. Filtre virker straks, knappen nederst viser antall |
| Detalj | Tilbake → bilde → navn → stripe (Vurdering, Antall/Tilstand, Status) → notat → fakta → handlingslinje (Rediger, meny med Slett) |
| Vurdering | Ark med tall, skyveknapp og notat. Åpnes fra stripen og fra «Rediger» ved notatet |
| Legg til | ＋ åpner kameraet. Modusbytte nederst: Strekkode · Søk · Manuelt. Sist brukte modus huskes |
| Skjema | Seksjoner. Det viktigste først, resten under «Flere detaljer». «Lagre» fast nederst |
| Søk | Egen samling, vin og vinyl samlet. Skann for å slå opp |
| Mer | Statistikk, lagring, sikkerhetskopi, gjenoppretting, Discogs-søk |
| Statistikk | Underskjerm fra oppsummeringslinjen i listene og fra Mer. Vin/Vinyl-bytte → tre nøkkeltall → verdi → (vin) drikkevindu og «Drikk først» → vurderinger 1–10 → fordelinger. Flate seksjoner, stolper i samlingens aksent med tallet skrevet ut |

## Tilstander

| Element | Tilstand | Oppførsel |
|---|---|---|
| Knapp, rad | Trykket | Fargelag (mørkere flate). Ingen krymping |
| Alle kontroller | Fokus | 2 px ring i `--text`. Felt: ringen ligger på kanten |
| Felt | Feil | Feiltekst under feltet, `aria-invalid`. Påkrevde felt er merket «må fylles ut» |
| Primærknapp | Opptatt | Tekst «Lagrer…», deaktivert |
| Liste | Tom | Venstrestilt tittel, én setning, to knapper. Merkeraden skjules |
| Liste | Ingen treff | «Ingen … passer filtrene.» + «Nullstill filtre» |
| Søk på nett | Feil | Feillinje + «Prøv igjen» og «Legg til manuelt». Søketeksten følger med |
| Uten nett | — | Linje øverst på alle skjermer |

## Kanttilfeller

- Langt navn: to linjer, så ellipse. Årgang står først og faller aldri ut.
- Uten bilde: flate med flaske- eller plateikon. Detalj uten bilde har ingen bildeflate.
- Uten vurdering: ingen ramme i raden, «–» i stripen.
- Uten type, produsent eller fotlinje: linjen utelates.
- Tall og datoer: `0,75 l`, `14 %`, `549 kr`, `14. mars 2026`.

## Bevegelse

| Element | Utløser | Animasjon | Varighet |
|---|---|---|---|
| Ark | Åpnes | Glir opp 24 px + toner inn | 180 ms, ease-out |
| Bakteppe | Åpnes | Toner inn | 180 ms |

Ingenting annet beveger seg. `prefers-reduced-motion` slår av begge.

## Tilgjengelighet

- Hver skjerm har én `<h1>`. Underskjermer flytter fokus til den.
- Bunnlinjen bruker `aria-current="page"`. Merker og segment bruker `aria-pressed` / `radiogroup`.
- Ark: fokus inn ved åpning, tilbake til utløseren ved lukking.
- Ingen tilstand vises med farge alene: hake på valgt merke og segment, indikator i bunnlinjen, tall på vurdering.
- Trykkflater minst 48 × 48 px, 8 px mellom.

## Avvik fra mockupene

- «Utseende» og «Om» under Mer er ikke med: mørk modus bygges ikke.
- Filterarket har de filtrene appen hadde fra før. «Vurdering» som filter er ikke lagt til.
- Vin beholder statusnavnet «Smakt». Plater bruker «I samlingen».
- Skriftene hentes fra Google Fonts som før. Å legge dem i appen krever nedlasting og er parkert.

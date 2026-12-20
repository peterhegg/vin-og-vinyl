# P — Platebutikker i Oslo (Platekompaniet, Big Dipper)

Undersøkt 2026-12-20 med enkeltkall. Ingen sperrer (403/429/captcha). Testplate: Fleetwood Mac – Rumours, EAN 0603497816163.

## Anbefaling

1. **Fase 1: søkelenker til begge.** Ingen Worker, ingen skraping, virker for alle plater.
2. **Fase 2 (valgfri): pris/lager kun fra Big Dipper** via Worker, kun plater med strekkode.
3. **Platekompaniet: kun lenke.** Pris/lager krever udokumentert internt API.

## Platekompaniet

| Punkt | Funn |
|---|---|
| Offentlig API / feed | Ingen dokumentert funnet. Kun sitemaps (slugs, ingen EAN sett). |
| Søke-URL | `https://www.platekompaniet.no/search?query={q}` (`?q=` ignoreres) |
| EAN-søk | Ja, `?query=0603497816163` ga 1 treff: riktig plate |
| Pris/lager | Vises i søk og på produktside, men rendres i nettleser. Rå HTML er tomt skall. Søket bruker Algolia. |
| `/graphql` | Svarer uten innlogging. Navnesøk ga treff (plakat, CD, bok øverst), EAN-søk ga 0. Pris ikke verifisert. `stock_status` er ikke testet mot sidens lagertekst. |
| CORS | Ingen `Access-Control-Allow-Origin`: nettleser kan ikke lese. Worker nødvendig. |
| Butikklager Oslo | Ikke sett på produktsiden. |

robots.txt (`User-agent: *`): `Disallow: /search`, `Disallow: *?sort`, `Disallow: *[filter]`, `Disallow: /cart` m.fl. `/graphql` er ikke nevnt.
Salgsvilkår (`/kundeservice/salgsvilkar`): nøkkelordsøk (automatisk, robot, skraping, crawl, opphavsrett, kopiering, database, systematisk) ga ingen treff. Ikke lest i sin helhet. Det er ingen tillatelse.

Vurdering: lenke til søk er vanlig brukernavigasjon. Worker-henting av `/search` bryter robots.txt. GraphQL/Algolia er butikkens interne backend: ikke bruk, og ikke låne deres søkenøkkel.

## Big Dipper

| Punkt | Funn |
|---|---|
| Offentlig API / feed | Ingen funnet. Sitemap: `https://www.bigdipper.no/sitemap.xml` (6 filer, ca. 145 000 URL-er, ca. 30 MB). |
| Søke-URL | `https://www.bigdipper.no/search?q={q}` |
| EAN-søk | Ja, i søket. I tillegg direkte produkt-URL, se under. |
| Produkt-URL | `/{label}/{EAN eller katalognr}/{slug}` |
| Pris | I server-HTML: første `data-priceincvat="329,-"` |
| Lager | I server-HTML: første `.product-stock .main-warehouse img`, klasse `InStockIcon` / `NotInStockIcon` / `RemoteStock` |
| CORS | Ingen `Access-Control-Allow-Origin` (`cross-origin-resource-policy: same-origin`). Worker nødvendig. |

robots.txt (`User-agent: *`): `Disallow: /search`, `Disallow: /Services/`, `Disallow: /Kasse/`, `Disallow: /*?*Filter=` m.fl., ellers `Allow: /`. Produktsider er tillatt.
Bruksvilkår: ikke funnet. `/kundesenter` går til Min side, `support.bigdipper.no` viste «Inactive web».

**Oppslag på EAN** (udokumentert oppførsel, kan endres):

| Kall | Svar |
|---|---|
| `/x/0603497816163/x` | 303 til `/rhino-warner/0603497816163/fleetwood-mac-rumours-lp` |
| `/x/603497816163/x` (12 siffer) | 301 til samme produkt |
| `/x/0000000000017/x` (ukjent) | 301 til `https://www.bigdipper.no/` |

Katalognummer i samme posisjon er sett i sitemap, men oppslaget er ikke testet med det.

## Byggeplan

### Fase 1 — lenker (kun app)

- `q = encodeURIComponent(digits || \`${artist} ${title}\`)`, `digits` = `barcode` uten ikke-sifre (brukes hvis 8–14 siffer).
- Platekompaniet: `https://www.platekompaniet.no/search?query=${q}` (ved navnesøk: legg til ` vinyl`).
- Big Dipper: `https://www.bigdipper.no/search?q=${q}` (ved navnesøk: uten `vinyl`, titlene merkes `(LP)`).
- To knapper per plate i «Planlegg kvelden». `target="_blank" rel="noopener noreferrer"`.
- EAN treffer kun samme pressing. Tilby derfor alltid også navnesøk.

### Fase 2 — Big Dipper pris/lager (Worker)

- Rute `GET /shop/bigdipper/{ean}`, `ean` må matche `^\d{8,14}$`. Samme origin-sjekk som øvrige ruter i `cloudflare-worker.js`.
- Hent `https://www.bigdipper.no/x/{ean}/x` med `redirect: "manual"`. `Location` = forsiden eller mangler → `{found:false}`.
- Ellers følg kun til `https://www.bigdipper.no/…`, les pris og lagerklasse som over. Returner `{found, url, price, stock}`.
- Parsing feiler → returner `url` uten pris. Appen viser da bare lenken.
- Cache 6–24 t. Kall kun når brukeren åpner/trykker, ikke for hele samlingen på én gang.
- UI: «Ikke funnet med denne strekkoden» + søkelenke. Aldri «butikken har den ikke».
- Sitemap-indeks trengs ikke.

## Ikke verifisert

- Lagerikonets betydning mot faktisk Torggata-lager (kun HTML lest).
- Oppslag for bruktplater og katalognummer.

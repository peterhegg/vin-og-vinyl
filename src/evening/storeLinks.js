// Where to look for a record or a wine in the shops. Links only: the app does
// not fetch anything from the shops (docs/analysis/P-platebutikker.md).

const barcode = (value) => (/^\d{8,14}$/.test(String(value ?? "").replace(/\D/g, "")) ? String(value).replace(/\D/g, "") : null);

const enc = encodeURIComponent;

/** Platekompaniet and Big Dipper search links for a record. `byName` forces the name search. */
export function recordStoreLinks(record, { byName = false } = {}) {
  const code = byName ? null : barcode(record.barcode);
  const name = [record.artist, record.title].filter(Boolean).join(" ").trim();
  return {
    byBarcode: Boolean(code),
    platekompaniet: `https://www.platekompaniet.no/search?query=${enc(code ?? `${name} vinyl`)}`,
    bigDipper: `https://www.bigdipper.no/search?q=${enc(code ?? name)}`,
  };
}

/** The wine's own page at Vinmonopolet when we know it, else their name search. */
export function wineStoreLink(wine) {
  if (wine.vinmonopoletUrl) return wine.vinmonopoletUrl;
  if (wine.vinmonopoletId) return `https://www.vinmonopolet.no/p/${enc(wine.vinmonopoletId)}`;
  return `https://www.vinmonopolet.no/search?q=${enc([wine.name, wine.vintage].filter(Boolean).join(" "))}&searchType=product`;
}

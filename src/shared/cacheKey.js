// The Worker's response cache is keyed on the request URL. Left as sent, any extra
// query parameter ("&x=1", "&x=2", …) is a new key, so one caller could skip the
// cache on every call and spend the upstream quota (Discogs: 60 calls a minute for
// the whole token). The key is therefore rebuilt from the parameters a route reads.

const PARAMS = {
  discogs_search: ["catno", "q"],
  discogs_barcode: ["ean"],
  discogs_versions: ["page"],
  discogs_image: ["u"],
  vinmonopolet_barcode: ["ean"],
  vinmonopolet_search: ["q"],
};

/** The query string a route's cache key uses: only its own parameters, in a fixed order, trimmed. */
export function canonicalQuery(routeName, searchParams) {
  const out = new URLSearchParams();
  for (const name of PARAMS[routeName] ?? []) {
    // The Worker searches on `catno` when it is there and ignores `q`.
    if (routeName === "discogs_search" && name === "q" && out.has("catno")) continue;
    const value = (searchParams.get(name) ?? "").trim();
    if (value) out.set(name, value);
  }
  return out.toString();
}

/**
 * The whole cache key as a URL: the route's name and id instead of the path as sent,
 * because routes are matched on the last segments, so "/x/discogs/release/1" and
 * "/discogs/release/1" are the same call under two keys.
 */
export function cacheKeyUrl(route, searchParams, origin) {
  const url = new URL(`/__cache/${route.name}${route.param ? `/${route.param}` : ""}`, origin);
  url.search = canonicalQuery(route.name, searchParams);
  return url;
}

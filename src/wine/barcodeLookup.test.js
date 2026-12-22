import test from "node:test";
import assert from "node:assert/strict";
import "../shared/workerTestSetup.js";
import worker from "../../cloudflare-worker.js";

const cached = new Map();
globalThis.caches = {
  default: {
    match: async (req) => cached.get(req.url)?.clone(),
    put: async (req, res) => void cached.set(req.url, res),
  },
};

const env = { CLIENT_TOKEN: "test-token", BARCODE_LOOKUP: "on" };

async function call(ean, { upstream, vars = env, page = () => new Response("", { status: 404 }) } = {}) {
  const seen = [];
  globalThis.fetch = async (url, init) => {
    if (String(url).includes("/Land/")) return page();
    seen.push({ url: String(url), init });
    return upstream();
  };
  const pending = [];
  const res = await worker.fetch(
    new Request(`https://proxy.test/barcode?ean=${ean}`, { headers: { Authorization: "Bearer test-token" } }),
    vars,
    { waitUntil: (p) => pending.push(p) }
  );
  await Promise.all(pending);
  return { status: res.status, body: await res.json(), seen };
}

const reply = (body, status = 200, type = "application/json") => () =>
  new Response(typeof body === "string" ? body : JSON.stringify(body), {
    status,
    headers: { "Content-Type": type },
  });

const product = {
  code: "507501",
  name: "Clotilde Davenne Crémant de Bourgogne Brut Rosé",
  main_category: { code: "musserende_vin" },
  volume: { value: 75 },
  price: { value: 209.9 },
  url: "/Land/Frankrike/Burgund/Cr%C3%A9mant-de-Bourgogne/Slug/p/507501",
  buyable: true,
};

test("projects a hit, sends no key or cookie, and caches it", async () => {
  cached.clear();
  const first = await call("3760125869018", { upstream: reply(product) });
  assert.deepEqual(first.body, {
    found: true,
    product: {
      name: product.name,
      code: "507501",
      type: "Musserende",
      volumeLitre: 0.75,
      priceNOK: 209.9,
      country: "Frankrike",
      region: "Burgund",
      subregion: "Crémant de Bourgogne",
    },
  });
  assert.deepEqual(Object.keys(first.seen[0].init.headers).sort(), ["Accept", "User-Agent"]);
  assert.doesNotMatch(first.seen[0].init.headers["User-Agent"], /@|github|peter/i);

  const second = await call("3760125869018", { upstream: reply(product) });
  assert.equal(second.seen.length, 0);
  assert.deepEqual(second.body, first.body);
});

test("a short path gives only the country", async () => {
  cached.clear();
  const res = await call("5060154910315", {
    upstream: reply({ name: "Beer", url: "/Land/Sk%C3%B8y/Slug/p/1", main_category: { code: "øl" } }),
  });
  assert.deepEqual(res.body.product, { name: "Beer", country: "Skøy" });
});

test("only their unknown-product answer is a miss", async () => {
  cached.clear();
  const miss = await call("3151850003790", {
    upstream: reply({ errors: [{ type: "UnknownProductError" }] }, 404),
  });
  assert.deepEqual([miss.status, miss.body], [200, { found: false }]);

  const gone = await call("12345678", { upstream: reply("<html>", 404, "text/html") });
  assert.deepEqual([gone.status, gone.body], [502, { error: "upstream_error" }]);
});

test("a refusal or bot check is passed on once and not cached", async () => {
  cached.clear();
  for (const upstream of [reply({}, 403), reply({}, 429), reply("<html>challenge</html>", 200, "text/html")]) {
    const res = await call("3760125869018", { upstream });
    assert.deepEqual([res.status, res.body, res.seen.length], [502, { error: "upstream_blocked" }, 1]);
  }
  assert.equal(cached.size, 0);
});

test("switched off or a bad code never reaches Vinmonopolet", async () => {
  cached.clear();
  const off = await call("3760125869018", { upstream: reply(product), vars: { CLIENT_TOKEN: "test-token" } });
  assert.deepEqual([off.status, off.seen.length], [501, 0]);
  const bad = await call("abc", { upstream: reply(product) });
  assert.deepEqual([bad.status, bad.seen.length], [400, 0]);
});

test("adds what the product page knows", async () => {
  cached.clear();
  const data = {
    product: {
      main_producer: { name: "Clotilde Davenne" },
      main_wholesaler: { name: "Malt Norge AS" },
      content: {
        traits: [{ name: "Alkohol", formattedValue: "12,5%" }],
        ingredients: [{ name: "Pinot Noir" }],
        isGoodFor: [{ name: "Skalldyr" }, { name: "Fisk" }],
        characteristics: [{ readableValue: "Fylde, 7 av 12" }, { readableValue: "Friskhet, 9 av 12" }],
        storagePotential: { formattedValue: "Drikkeklar nå" },
      },
      color: "Rosa",
      smell: "Røde bær",
      taste: "Saftig",
    },
  };
  const html = `<script type="application/json">${JSON.stringify(data)}</script>`;
  const res = await call("3760125869018", { upstream: reply(product), page: () => new Response(html) });
  const { producer, supplier, alcoholPct, grapes, foodPairing, vintage } = res.body.product;
  const { color, aroma, taste, characteristics, storagePotential } = res.body.product;
  assert.deepEqual(
    [color, aroma, taste, characteristics, storagePotential],
    ["Rosa", "Røde bær", "Saftig", "Fylde, 7 av 12 · Friskhet, 9 av 12", "Drikkeklar nå"]
  );
  assert.deepEqual(
    { producer, supplier, alcoholPct, grapes, foodPairing, vintage },
    {
      producer: "Clotilde Davenne",
      supplier: "Malt Norge AS",
      alcoholPct: 12.5,
      grapes: ["Pinot Noir"],
      foodPairing: "Skalldyr, Fisk",
      vintage: undefined,
    }
  );
});

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const base = process.argv[2];
async function get(path, type) {
  if (!base) return readFileSync("frontend/dist" + path);
  assert.ok(base.startsWith("https://") && new URL(base).origin === base);
  const response = await fetch(base + (path === "/index.html" ? "/" : path), {
    signal: AbortSignal.timeout(60000),
  });
  assert.equal(response.status, 200, path + " returned " + response.status);
  assert.match(response.headers.get("content-type") || "", type);
  return Buffer.from(await response.arrayBuffer());
}
const html = (await get("/index.html", /text\/html/)).toString();
assert.match(html, /id="root"/);
assert.ok(html.includes("/app.js") && html.includes("/app.css"));
assert.ok((await get("/app.js", /javascript/)).length > 10000);
assert.ok((await get("/app.css", /text\/css/)).length > 1000);
const match = html.match(
  /<script id="catalog-preview" type="application\/json">(.+?)<\/script>/s,
);
if (!process.env.SHOPZY_API_ORIGIN) {
  assert.ok(match, "Missing preview");
  const { products, discovery } = JSON.parse(match[1]);
  assert.equal(products.length, 64);
  assert.equal(
    discovery.campaigns.filter((c) => c.kind === "Category").length,
    7,
  );
  const images = new Set([
    ...products.flatMap(p => [p.image, p.gallery]),
    ...discovery.campaigns.filter(c => c.image).map(c => c.image),
  ]);
  assert.equal(images.size, 131);
  const paths = [...images];
  for (let i=0; i<paths.length; i+=6) {
    await Promise.all(paths.slice(i,i+6).map(async path => {
      assert.match(path, /^\/photos\/[a-z0-9-]+\.jpg$/);
      const bytes = await get(path, /image\/jpeg/);
      assert.equal(bytes.readUInt16BE(0), 0xffd8, path);
      assert.equal(bytes.readUInt16BE(bytes.length-2), 0xffd9, path);
    }));
  }
} else {
  assert.ok(!match, "Unexpected preview in API mode");
  if (base) {
    const products = JSON.parse(
      await get("/api/products", /application\/json/),
    );
    assert.ok(products.length && products[0].name);
    assert.ok(
      Array.isArray(
        JSON.parse(await get("/api/discover", /application\/json/)).campaigns,
      ),
    );
  }
}
console.log(base ? "Verified deployment: " + base : "Verified local build");

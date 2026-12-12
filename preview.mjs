// Run only during Vercel builds without a backend. No writes to the Docker build inputs.
import { readFileSync, writeFileSync } from "node:fs";
const rows = readFileSync("backend/src/main/resources/catalog.psv", "utf8")
  .trim()
  .split(/\r?\n/);
const products = rows
  .map((line, i) => {
    const [
      category,
      subcategory,
      brand,
      name,
      amount,
      colours,
      sizes,
      description,
      review,
    ] = line.split("|");
    const price = Number(amount);
    if (!name || !price || !review)
      throw Error("Invalid catalog row " + (i + 1));
    return {
      id: i + 1,
      category,
      subcategory,
      brand,
      name,
      price,
      colours,
      sizes,
      description,
      review,
      gender: ["Men", "Women", "Kids"].includes(category) ? category : "Unisex",
      mrp: Math.ceil((price * (1.15 + ((i * 17) % 65) / 100)) / 100) * 100 - 1,
      stock: 6 + ((i * 13) % 44),
      rating: (41 + ((i * 7) % 9)) / 10,
      popularity: 80 + ((i * 337) % 965),
      image: "/photos/" + 2 * i + ".jpg",
      gallery: "/photos/" + (2 * i + 1) + ".jpg",
    };
  })
  .reverse();
const campaigns = [...new Set(rows.map((row) => row.split("|")[0]))].map(
  (title) => ({ kind: "Category", title }),
);
for (const [category, title, photo, caption] of [
  [
    "Women",
    "The summer edit",
    "summer",
    "Light layers, fresh prints and easy silhouettes",
  ],
  [
    "Electronics",
    "Sound in focus",
    "audio",
    "Wireless audio and everyday tech",
  ],
  [
    "Home & Living",
    "At home, in colour",
    "living",
    "Warm textures for your favourite corners",
  ],
])
  campaigns.push({
    kind: "Banner",
    category,
    title,
    caption,
    image: "/photos/" + photo + ".jpg",
  });
campaigns.forEach((c, i) => (c.id = i + 1));
const rank = (score) =>
  [...products]
    .sort((a, b) => score(b) - score(a))
    .slice(0, 10)
    .map((p) => p.id);
const discovery = {
  campaigns,
  trending: rank((p) => p.rating * 100 + (p.popularity % 130)),
  deals: rank((p) => 1 - p.price / p.mrp),
  best: rank((p) => p.popularity),
};
const file = "frontend/dist/index.html";
const html = readFileSync(file, "utf8");
const data = JSON.stringify({ products, discovery }).replaceAll("<", "\\u003c");
writeFileSync(
  file,
  html.replace(
    "</head>",
    () =>
      '<script id="catalog-preview" type="application/json">' +
      data +
      "</script></head>",
  ),
);

import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import test from "node:test";
import assert from "node:assert/strict";
import App from "./src/App";
import { filterProducts, total, discount, api } from "./src/store";
const product = {
  id: 1,
  name: "Nike Red Run",
  category: "Footwear",
  description: "Running shoes",
  image: "https://example.org/photo.jpg",
  price: 1500,
  mrp: 2000,
  rating: 4.6,
  stock: 4,
};
const products = [
  product,
  { ...product, id: 2, name: "Street Low", price: 1000, stock: 0 },
];
const customer = {
  user: { name: "Aditi", role: "CUSTOMER" },
  entries: [
    { kind: "cart", id: 1, product: 1, quantity: 2 },
    { kind: "wishlist", id: 2, product: 2, quantity: 1 },
  ],
  addresses: [
    {
      id: 1,
      recipient: "Aditi",
      street: "Market Road",
      city: "Pune",
      pin: "411001",
    },
  ],
  orders: [
    {
      ...product,
      reference: "abc",
      quantity: 2,
      placed: "2026-04-01",
      status: "Packed",
    },
  ],
};
function render(route, profile = customer) {
  global.location = { hash: "#" + route };
  return renderToStaticMarkup(
    <App initialProfile={profile} initialProducts={products} />,
  );
}
test("search, price, stock and sorting", () => {
  assert.deepEqual(
    filterProducts(products, "RUN", "Footwear", "low", 1600, true),
    [product],
  );
  assert.equal(filterProducts(products, "", "", "low")[0].id, 2);
  assert.equal(filterProducts(products, "", "", "", 999).length, 0);
  assert.equal(discount(product), 25);
  assert.equal(total([{ item: product, quantity: 2 }]), 3000);
});
for (const [route, expected] of Object.entries({
  home: "New Arrivals",
  login: "Welcome back",
  register: "Create account",
  shop: "Newest first",
  "product/1": "Add to cart",
  cart: "₹3,000",
  wishlist: "Street Low",
  account: "Market Road",
  checkout: "Continue to summary",
  orders: "Packed",
  "confirmation/abc": "Order confirmed",
})) {
  test("renders " + route, () => assert.ok(render(route).includes(expected)));
}
for (const role of ["SELLER", "ADMIN"]) {
  test(role + " dashboard", () => {
    const html = render("dashboard", {
      user: { name: "Demo", role },
      inventory: products,
      orders: [],
    });
    assert.match(html, /New product/);
    assert.equal(html.includes("Users"), role === "ADMIN");
  });
}
test("bearer token and checkout payload", async () => {
  global.sessionStorage = { token: "demo" };
  global.fetch = async (path, options) => {
    assert.equal(path, "/api/checkout");
    assert.equal(options.headers.Authorization, "Bearer demo");
    assert.equal(JSON.parse(options.body).total, 3000);
    return Response.json({ reference: "abc" });
  };
  assert.equal(
    (await api("checkout", "POST", { total: 3000 })).reference,
    "abc",
  );
});

import fs from "node:fs";
import { quote } from "./src/checkout";
import { Home, Detail } from "./src/catalog";
import { remember } from "./src/store";
import { Campaigns } from "./src/campaigns";
import { createHash } from "node:crypto";
test("lockfile includes all esbuild platform packages with matching versions", () => {
  const { packages } = JSON.parse(fs.readFileSync("package-lock.json", "utf8"));
  const esbuild = packages["node_modules/esbuild"];
  for (const [name, expected] of Object.entries(esbuild.optionalDependencies)) {
    const pkg = packages["node_modules/" + name];
    assert.equal(pkg?.version, expected, name);
    assert.ok(pkg.resolved && pkg.integrity, name);
  }
  for (const [path, pkg] of Object.entries(packages)) {
    if (!pkg.link) assert.ok(pkg.version?.trim(), "Missing version for " + path);
  }
});

test("every demo SKU has a unique image pair and complete catalog metadata", () => {
  const catalog = fs.readFileSync("catalog.psv", "utf8");
  const source = "../backend/src/main/resources/catalog.psv";
  if (fs.existsSync(source)) {
    assert.equal(catalog, fs.readFileSync(source, "utf8"), "Refresh frontend/catalog.psv from the backend seed");
  }
  const rows = catalog
    .trim()
    .split("\n")
    .map((line) => line.split("|"));
  assert.equal(rows.length, 64);
  assert.equal(new Set(rows.map((r) => r[3])).size, 64);
  assert.equal(new Set(rows.map((r) => r[0])).size, 7);
  assert.equal(new Set(rows.map((r) => r[0] + "/" + r[1])).size, 30);
  assert.ok(
    rows.every((r) => r.length === 9 && r.every(Boolean) && Number(r[4]) > 0),
  );
  const hashes = new Set();
  for (const file of [
    ...Array.from({ length: 128 }, (_, i) => i),
    "summer",
    "audio",
    "living",
  ]) {
    const jpg = fs.readFileSync("photos/" + file + ".jpg");
    assert.equal(jpg.readUInt16BE(0), 0xffd8);
    assert.equal(jpg.readUInt16BE(jpg.length - 2), 0xffd9);
    hashes.add(createHash("sha256").update(jpg).digest("hex"));
  }
  assert.equal(hashes.size, 131);
});
test("facet intersection, multiple words and variant matching", () => {
  const shoes = {
    ...product,
    brand: "Stride",
    colours: "Red,Blue",
    sizes: "7,8",
    gender: "Men",
    subcategory: "Sneakers",
  };
  const facets = {
    brand: "Stride",
    sizes: "8",
    colours: "Red",
    gender: "Men",
    subcategory: "Sneakers",
    discount: 20,
    min: 1250,
    rating: 4.5,
  };
  assert.deepEqual(
    filterProducts(
      [shoes, ...products],
      "Stride sneakers",
      "Footwear",
      "popular",
      1600,
      true,
      facets,
    ),
    [shoes],
  );
  for (const k of ["sizes", "colours", "brand", "gender", "subcategory"]) {
    assert.equal(
      filterProducts([shoes], "", "", "", 0, true, {
        ...facets,
        [k]: "missing",
      }).length,
      0,
    );
  }
});
test("coupon minimum and rounding across lines", () => {
  const lines = [
    { item: product, quantity: 1 },
    { item: { price: 799 }, quantity: 1 },
  ];
  assert.deepEqual(quote(lines, { minimum: 999, percent: 10 }), {
    subtotal: 2299,
    savings: 229,
    due: 2070,
  });
  assert.equal(quote(lines, { minimum: 2300, percent: 15 }).savings, 0);
});
test("recent queries deduplicate and stay bounded", () => {
  const data = new Map();
  global.localStorage = {
    getItem: (k) => data.get(k),
    setItem: (k, v) => data.set(k, v),
  };
  for (let i = 0; i < 15; i++) remember("queries", "query" + i);
  const recent = remember("queries", "query8");
  assert.equal(recent.length, 12);
  assert.equal(recent[0], "query8");
  assert.equal(new Set(recent).size, 12);
});
test("home uses server supplied campaigns and ranked lists", () => {
  const html = renderToStaticMarkup(
    <Home
      products={products}
      heart={() => null}
      ranked={() => products}
      campaigns={[
        {
          id: 1,
          kind: "Banner",
          title: "Shop summer",
          category: "Men",
          image: "/photos/summer.jpg",
        },
      ]}
      coupons={[]}
    />,
  );
  for (const text of [
    "Shop summer",
    "Trending Now",
    "Deals of the Day",
    "Recommended for You",
    "Recently Viewed",
    "Best Sellers",
  ])
    assert.ok(html.includes(text));
});
test("product gallery, recommendations, support and invoices", () => {
  const html = renderToStaticMarkup(
    <Detail
      p={{
        ...product,
        sizes: "S,M",
        colours: "Blue,Black",
        gallery: "/photos/1.jpg",
      }}
      cart={[]}
      heart={() => null}
      ranked={() => products}
      coupons={[]}
      paired
    />,
  );
  for (const text of [
    "View 2",
    "Buy now",
    "Delivery PIN",
    "Frequently Bought Together",
    "Similar Products",
    "You May Also Like",
    "Blue",
  ])
    assert.ok(html.includes(text));
  assert.match(render("orders"), /download="shopzy-1.txt"/);
  assert.match(render("support"), /Send request/);
  assert.match(render("account"), /Shopping preferences/);
});
test("admin can create each campaign type", () => {
  const html = renderToStaticMarkup(<Campaigns campaigns={[]} />);
  for (const kind of ["Category", "Coupon", "Banner", "Ad"])
    assert.ok(html.includes("Add " + kind));
});

import { pay } from "./src/checkout";
for (const action of ["verify", "failed", "cancel"]) {
  test("Razorpay widget callback " + action, async () => {
    const previous = global.window;
    try {
      global.window = {
        Razorpay: class {
          constructor(config) {
            this.config = config;
          }
          on(event, fn) {
            assert.equal(event, "payment.failed");
            this.failure = fn;
          }
          open() {
            assert.equal(this.config.order_id, "order_demo");
            assert.equal(this.config.amount, 250000);
            assert.equal(this.config.currency, "INR");
            if (action === "verify")
              this.config.handler({
                razorpay_payment_id: "pay_demo",
                razorpay_signature: "sample",
              });
            else if (action === "failed") this.failure();
            else this.config.modal.ondismiss();
          }
        },
      };
      const result = await pay({
        order: "order_demo",
        key: "rzp_test_demo",
        amount: 250000,
      });
      assert.equal(result.action, action);
      assert.equal(result.order, "order_demo");
      if (action === "verify") assert.equal(result.payment, "pay_demo");
    } finally {
      global.window = previous;
    }
  });
}

test("catalog preview keeps search and product browsing without backend actions", () => {
  const preview = { products, discovery: { campaigns: [], trending: [1] } };
  for (const [route, label] of [
    ["home", "Trending Now"],
    ["search/Nike", "Nike Red Run"],
    ["product/1", "Specifications"],
    ["checkout", "Browse the preview catalog"],
  ]) {
    global.location = { hash: "#" + route };
    const html = renderToStaticMarkup(
      <App preview={preview} initialProducts={products} />,
    );
    assert.ok(html.includes(label));
    assert.doesNotMatch(
      html,
      /Add to cart|Buy now|Sign in|Delivery PIN|#support|#wishlist/,
    );
  }
});

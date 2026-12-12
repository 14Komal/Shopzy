// Run against a disposable seeded Shopzy database. Creates an order.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";

const base = process.env.SHOPZY_URL || "http://127.0.0.1:5173";
const password = process.env.DEMO_PASSWORD;
assert.ok(password, "Load DEMO_PASSWORD from .env first");
async function request(path, token, method = "GET", data, expected = 200) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const response = await fetch(base + "/api/" + path, {
    method,
    headers,
    body: JSON.stringify(data),
  });
  const result = await response.json().catch(() => null);
  assert.equal(
    response.status,
    expected,
    path + " " + (result?.message || response.status),
  );
  return result;
}
const landing = await request("discover");
assert.ok(landing.campaigns.some((c) => c.kind === "Banner"));
assert.ok(landing.recommended.length > 0);
assert.equal((await request("delivery?pin=411001")).days, 2);
const seller = (
  await request("login", null, "POST", {
    email: "seller@shopzy.test",
    password,
  })
).token;
const inventory = (await request("me", seller)).inventory;
const item = inventory.find(
  (p) => p.active && p.stock > 0 && p.price >= 999 && p.gallery,
);
assert.ok(item, "No available demo inventory");
const buyer = (
  await request("register", null, "POST", {
    email: randomUUID() + "@example.test",
    name: "Smoke test",
    password: randomUUID(),
  })
).token;
await request("preferences", buyer, "PUT", {
  gender: "",
  interests: [item.category],
});
await request("views/" + item.id, buyer, "POST");
assert.equal((await request("discover", buyer)).recent[0], item.id);
for (const url of [item.image, item.gallery.split(",")[0]]) {
  if (url.startsWith("/photos/")) {
    const response = await fetch(base + url);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /image\/jpeg/);
  }
}
await request("lists/cart/" + item.id + "?quantity=1", buyer, "PUT");
await request("addresses", buyer, "POST", {
  recipient: "Test Buyer",
  phone: "9876543210",
  street: "10 Market Road",
  city: "Pune",
  state: "Maharashtra",
  pin: "411001",
});
const address = (await request("me", buyer)).addresses[0].id;
const { reference } = await request("checkout", buyer, "POST", {
  address,
  payment: "UPI",
  coupon: "SUMMER10",
  total: item.price - Math.floor(item.price / 10),
});
const order = (await request("me", seller)).orders.find(
  (o) => o.reference === reference,
);
assert.equal(order.status, "Placed");
assert.equal(order.savings, Math.floor(item.price / 10));
assert.equal(
  (await request("products")).find((p) => p.id === item.id).stock,
  item.stock - 1,
);
await request("orders/" + order.id + "?status=Packed", seller, "PUT");
assert.equal((await request("me", buyer)).orders[0].status, "Packed");
await request("logout", buyer, "POST");
await request("me", buyer, "GET", undefined, 401);
console.log("Shopzy smoke test passed");

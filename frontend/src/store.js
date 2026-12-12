export const money = (n) => "₹" + n.toLocaleString("en-IN");
export const discount = (p) => Math.round(100 * (1 - p.price / p.mrp));
export const total = (lines) =>
  lines.reduce((sum, e) => sum + e.quantity * (e.item?.price || 0), 0);
export const options = (value) =>
  (value || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
export const searchable = (p) =>
  [p.name, p.category, p.subcategory, p.brand, p.description, p.colours]
    .join(" ")
    .toLowerCase();
export function filterProducts(
  products,
  query,
  category,
  sort,
  max,
  available,
  filters = {},
) {
  const q = query.trim().toLowerCase();
  const result = products.filter(
    (p) =>
      (!category || category === p.category) &&
      (!max || p.price <= Number(max)) &&
      (!filters.min || p.price >= Number(filters.min)) &&
      (!available || p.stock > 0) &&
      (!filters.rating || p.rating >= Number(filters.rating)) &&
      (!filters.discount || discount(p) >= Number(filters.discount)) &&
      ["gender", "brand", "subcategory", "sizes", "colours"].every(
        (k) => !filters[k] || options(p[k]).includes(filters[k]),
      ) &&
      q.split(/ +/).every((word) => searchable(p).includes(word)),
  );
  const relevance = (p) =>
    p.name.toLowerCase().startsWith(q)
      ? 3
      : p.name.toLowerCase().includes(q)
        ? 2
        : 1;
  const sorts = {
    low: (a, b) => a.price - b.price,
    high: (a, b) => b.price - a.price,
    rating: (a, b) => b.rating - a.rating,
    popular: (a, b) => (b.popularity || 0) - (a.popularity || 0),
    discount: (a, b) => discount(b) - discount(a),
    newest: (a, b) => b.id - a.id,
    relevance: (a, b) => relevance(b) - relevance(a),
  };
  return sorts[sort] ? result.sort(sorts[sort]) : result;
}
export function remember(key, value) {
  const items = [value, ...readList(key).filter((v) => v !== value)].slice(
    0,
    12,
  );
  localStorage.setItem(key, JSON.stringify(items));
  return items;
}
export function readList(key) {
  try {
    const items = JSON.parse(localStorage.getItem(key));
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}
export async function api(path, method = "GET", body) {
  const headers = { "Content-Type": "application/json" };
  const publicRoute =
    (method === "GET" && path === "products") ||
    path === "register" ||
    path === "login";
  if (sessionStorage.token && !publicRoute)
    headers.Authorization = "Bearer " + sessionStorage.token;
  const response = await fetch("/api/" + path, {
    method,
    headers,
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) {
      sessionStorage.removeItem("token");
      location.hash = "login";
    }
    throw Error(
      data?.message ||
        (response.status === 401
          ? "Please sign in again"
          : "Request failed. Check the API connection and form values."),
    );
  }
  return data;
}

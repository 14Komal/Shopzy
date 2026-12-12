import React, { useEffect, useState } from "react";
import { money, discount, filterProducts, options, api } from "./store";
import { Price } from "./shared";
export function Rating({ p }) {
  return <span className="rating">{p.rating ? "★ " + p.rating : "New"}</span>;
}
export function decode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return "";
  }
}
export function Products({ items, heart }) {
  return items.length ? (
    <div className="grid">
      {items.map((p) => (
        <article key={p.id}>
          <a href={"#product/" + p.id}>
            <div className="photo">
              <img src={p.image} loading="lazy" alt={p.name} />
              {p.gallery && (
                <img
                  loading="lazy"
                  className="alternate"
                  src={options(p.gallery)[0]}
                  alt=""
                />
              )}
              {!p.stock && <b>Sold out</b>}
            </div>
            <div className="row">
              <strong>{p.brand || p.category}</strong>
              <Rating p={p} />
            </div>
            <h3>{p.name}</h3>
            <Price p={p} />
          </a>
          {heart(p)}
        </article>
      ))}
    </div>
  ) : (
    <p>No matching products. Try fewer filters.</p>
  );
}
export function Rail({ title, items, heart }) {
  const [all, set] = useState(false);
  if (!items.length) return null;
  return (
    <section>
      <div className="row section">
        <h2>{title}</h2>
        {items.length > 5 && (
          <button className="plain" onClick={() => set(!all)}>
            {all ? "Show less" : "View all →"}
          </button>
        )}
      </div>
      <Products items={all ? items : items.slice(0, 5)} heart={heart} />
    </section>
  );
}
function Hero({ slides }) {
  const [i, set] = useState(0),
    [paused, pause] = useState(false);
  useEffect(() => {
    if (
      paused ||
      slides.length < 2 ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const t = setInterval(() => set((n) => (n + 1) % slides.length), 6500);
    return () => clearInterval(t);
  }, [paused, slides.length]);
  const s = slides[i % slides.length];
  if (!s) return null;
  return (
    <section
      className={"campaign tone" + i}
      onMouseEnter={() => pause(true)}
      onMouseLeave={() => pause(false)}
      onFocus={() => pause(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) pause(false);
      }}
    >
      <div>
        <small>SHOPZY / {s.category}</small>
        <h1>{s.title}</h1>
        <p>{s.caption}</p>
        <a className="button" href={"#shop/" + encodeURIComponent(s.category)}>
          Shop collection →
        </a>
        <div className="dots">
          {slides.map((v, n) => (
            <button
              key={v.id}
              aria-label={v.title}
              aria-pressed={n === i}
              onClick={() => set(n)}
            />
          ))}
        </div>
      </div>
      <a href={"#shop/" + encodeURIComponent(s.category)}>
        <img key={s.image} src={s.image} alt={s.title} />
      </a>
    </section>
  );
}
export function Home({ products, heart, ranked, campaigns, coupons }) {
  const ads = campaigns.filter((c) => c.kind === "Ad");
  return (
    <>
      <Hero slides={campaigns.filter((c) => c.kind === "Banner")} />
      {coupons.length > 0 && (
        <div className="offers">
          {coupons.map((c) => (
            <a href="#shop" key={c.id}>
              {c.percent}% off orders from {money(c.minimum)} · <b>{c.title}</b>
            </a>
          ))}
        </div>
      )}
      <Rail title="Trending Now" items={ranked("trending")} heart={heart} />
      <div className="ads">
        {ads.map((c) => (
          <a key={c.id} href={"#shop/" + encodeURIComponent(c.category)}>
            <div>
              <small>{c.category}</small>
              <h3>{c.title}</h3>
              <span>{c.caption}</span>
              <p>Explore →</p>
            </div>
            <img src={c.image} alt="" />
          </a>
        ))}
      </div>
      <Rail
        title="Deals of the Day"
        items={ranked("deals").filter((p) => discount(p) > 0)}
        heart={heart}
      />
      <Rail
        title="Recommended for You"
        items={ranked("recommended")}
        heart={heart}
      />
      <Rail title="Best Sellers" items={ranked("best")} heart={heart} />
      <Rail title="New Arrivals" items={products.slice(0, 10)} heart={heart} />
      <Rail title="Recently Viewed" items={ranked("recent")} heart={heart} />
    </>
  );
}
export function Catalog({ initial, sub, query, products, heart }) {
  const [filters, set] = useState({
    category: decode(initial),
    subcategory: decode(sub || ""),
  });
  const [sort, select] = useState(query ? "relevance" : "newest");
  const update = (key, value) =>
    set({
      ...filters,
      ...(key === "category" ? { subcategory: "" } : {}),
      [key]: value,
    });
  const items = filterProducts(
    products,
    decode(query),
    filters.category,
    sort,
    filters.max,
    filters.available,
    filters,
  );
  const labels = {
    category: "Category",
    subcategory: "Subcategory",
    brand: "Brand",
    gender: "Gender",
    sizes: "Size",
    colours: "Colour",
    rating: "Minimum rating",
    discount: "Minimum discount (%)",
    min: "From ₹",
    max: "To ₹",
    available: "In stock",
  };
  const active = Object.keys(filters).filter((k) => filters[k]);
  return (
    <>
      <div className="row">
        <h1>
          {query
            ? "“" + decode(query) + "”"
            : filters.category || "All products"}{" "}
          <small>{items.length} products</small>
        </h1>
        <select
          className="sort"
          aria-label="Sort by"
          value={sort}
          onChange={(e) => select(e.target.value)}
        >
          {Object.entries({
            popular: "Popularity",
            relevance: "Relevance",
            low: "Price: low to high",
            high: "Price: high to low",
            newest: "Newest first",
            rating: "Top rated",
            discount: "Discount",
          }).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </div>
      <div className="actions chips">
        {active.map((k) => (
          <button key={k} onClick={() => update(k, "")}>
            {labels[k]} {filters[k]} ×
          </button>
        ))}
        {!!active.length && (
          <button className="plain" onClick={() => set({})}>
            Clear all
          </button>
        )}
      </div>
      <div className="listing">
        <details
          className="filterBox"
          open={typeof window === "undefined" || window.innerWidth > 760}
        >
          <summary>Filters</summary>
          {Object.keys(labels)
            .slice(0, 8)
            .map((k) => {
              const values =
                k === "rating"
                  ? [3, 4, 4.5]
                  : k === "discount"
                    ? [10, 20, 30, 40]
                    : [
                        ...new Set(
                          products
                            .filter(
                              (p) =>
                                k !== "subcategory" ||
                                !filters.category ||
                                p.category === filters.category,
                            )
                            .flatMap((p) => options(p[k])),
                        ),
                      ].sort();
              return (
                <label key={k}>
                  {labels[k]}
                  <select
                    value={filters[k] || ""}
                    onChange={(e) => update(k, e.target.value)}
                  >
                    <option value="">All</option>
                    {values.map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
              );
            })}
          {["min", "max"].map((k) => (
            <label key={k}>
              {labels[k]}
              <input
                type="number"
                min="0"
                value={filters[k] || ""}
                onChange={(e) => update(k, e.target.value)}
              />
            </label>
          ))}
          <label>
            <input
              type="checkbox"
              checked={!!filters.available}
              onChange={(e) => update("available", e.target.checked)}
            />{" "}
            In stock only
          </label>
        </details>
        <Products {...{ items, heart }} />
      </div>
    </>
  );
}
export function Detail({
  preview,
  p,
  heart,
  manager,
  entry,
  ranked,
  coupons,
  paired,
  cart,
}) {
  const images = [p.image, ...options(p.gallery)];
  const [photo, show] = useState(0),
    [zoom, toggle] = useState(false);
  const existing = cart.find((e) => e.product === p.id);
  const [variant, change] = useState({
    size: existing?.chosenSize || options(p.sizes)[0],
    colour: existing?.colour || options(p.colours)[0],
  });
  const [delivery, set] = useState("");
  const qty = existing?.quantity || 0;
  return (
    <>
      <div className="split detail">
        <section>
          <button
            className={"zoom " + (zoom ? "magnify" : "")}
            onClick={() => toggle(!zoom)}
            aria-label="Toggle image zoom"
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              e.currentTarget.style.setProperty(
                "--origin",
                (100 * (e.clientX - r.left)) / r.width +
                  "% " +
                  (100 * (e.clientY - r.top)) / r.height +
                  "%",
              );
            }}
          >
            <img src={images[photo]} alt={p.name} />
          </button>
          <div className="thumbs">
            {images.map((url, i) => (
              <button
                key={i}
                aria-pressed={photo === i}
                onClick={() => {
                  show(i);
                  toggle(false);
                }}
              >
                <img src={url} alt={"View " + (i + 1)} />
              </button>
            ))}
          </div>
          <small>Tap the image to zoom</small>
        </section>
        <section>
          <a href={"#shop/" + encodeURIComponent(p.category)}>{p.category}</a> /{" "}
          {p.subcategory}
          <h1>{p.name}</h1>
          <strong>{p.brand} </strong>
          <Rating p={p} />
          <Price p={p} />
          <b>{p.stock ? p.stock + " in stock" : "Sold out"}</b>
          {["size", "colour"].map(
            (k) =>
              options(p[k + "s"]).length > 0 && (
                <div className="choices" key={k}>
                  <strong>{k}</strong>
                  {options(p[k + "s"]).map((v) => (
                    <button
                      key={v}
                      aria-pressed={variant[k] === v}
                      onClick={() => change({ ...variant, [k]: v })}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              ),
          )}
          {!preview && !manager && (
            <div className="actions">
              <button
                disabled={!p.stock || qty >= Math.min(99, p.stock)}
                onClick={() => entry("cart", p.id, qty + 1, variant)}
              >
                Add to cart
              </button>
              <button
                className="accent"
                disabled={!p.stock}
                onClick={() => entry("cart", p.id, 1, variant, true)}
              >
                Buy now
              </button>
              {heart(p)}
            </div>
          )}
          {existing && (
            <p>
              One variant per cart listing. Changing the selection updates the
              entire line. Buy now sets this item to one.
            </p>
          )}
          {!preview && (
            <>
              <form
                className="pin"
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const result = await api(
                      "delivery?pin=" + e.target.pin.value,
                    );
                    set("Estimated delivery by " + result.date);
                  } catch (err) {
                    set(err.message);
                  }
                }}
              >
                <input
                  aria-label="Delivery PIN"
                  name="pin"
                  required
                  pattern="[1-9][0-9]{5}"
                  placeholder="Delivery PIN code"
                  onChange={() => set("")}
                />
                <button>Check</button>
              </form>
              <p role="status">{delivery}</p>
              <p>
                Free delivery · <a href="#help/returns">7-day returns</a>
              </p>
            </>
          )}
          {coupons.map((c) => (
            <p key={c.id}>
              <b>{c.title}</b> · {c.percent}% off from {money(c.minimum)}
            </p>
          ))}
          <h3>Specifications</h3>
          <p>{p.description}</p>
          <small>
            {[p.brand, p.gender, p.sizes, p.colours]
              .filter(Boolean)
              .join(" · ")}
          </small>
          {p.review && (
            <>
              <h3>Customer reviews</h3>
              <p>{p.review}</p>
            </>
          )}
        </section>
      </div>
      <Rail title="Similar Products" items={ranked("similar")} heart={heart} />
      <Rail
        title={paired ? "Frequently Bought Together" : "Pair it with"}
        items={ranked("together")}
        heart={heart}
      />
      <Rail
        title="You May Also Like"
        items={ranked("recommended")}
        heart={heart}
      />
    </>
  );
}

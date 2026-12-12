import React, { useState, useEffect } from "react";
import { Icon } from "./shared";
import { money, total, readList, remember, filterProducts } from "./store";
export function Header({
  preview,
  user,
  manager,
  categories,
  products,
  cart,
  count,
  entry,
  open,
  drawer,
  searchKey,
}) {
  const [query, set] = useState(""),
    [focus, show] = useState(false),
    [menu, toggle] = useState(false);
  const [recent, history] = useState(() => readList(searchKey));
  const [expanded, expand] = useState("");
  const results = query.trim()
    ? filterProducts(products, query, "", "relevance", null, false).slice(0, 6)
    : [];
  const search = (q) => {
    if (q.trim()) history(remember(searchKey, q.trim()));
    show(false);
    set(q);
    location.hash = q.trim()
      ? "search/" + encodeURIComponent(q.trim())
      : "shop";
  };
  useEffect(() => {
    const escape = (e) => {
      if (e.key === "Escape") {
        show(false);
        drawer(false);
        toggle(false);
      }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  return (
    <>
      <header>
        <div className="wrap bar">
          <button
            className="menu plain"
            onClick={() => toggle(!menu)}
            aria-expanded={menu}
            aria-label="Categories"
          >
            ☰
          </button>
          <a className="brand" href="#home">
            <Icon name="bag" />
            SHOPZY
          </a>
          <form
            className="search"
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget)) show(false);
            }}
            onSubmit={(e) => {
              e.preventDefault();
              search(query);
            }}
          >
            <button aria-label="Search">
              <Icon name="search" />
            </button>
            <input
              type="search"
              value={query}
              maxLength={100}
              placeholder="Search for products, brands and more"
              aria-label="Search products"
              onFocus={() => show(true)}
              onChange={(e) => {
                set(e.target.value);
                show(true);
              }}
            />
            {focus && (query || recent.length > 0) && (
              <div className="suggest">
                {query.trim() ? (
                  results.length ? (
                    results.map((p) => (
                      <a
                        key={p.id}
                        href={"#product/" + p.id}
                        onClick={() => {
                          history(remember(searchKey, query));
                          show(false);
                        }}
                      >
                        <img src={p.image} alt="" />
                        {p.name} · {money(p.price)}
                      </a>
                    ))
                  ) : (
                    <p>No suggestions</p>
                  )
                ) : (
                  <>
                    <small>Recent searches</small>
                    {recent.map((q) => (
                      <button type="button" key={q} onClick={() => search(q)}>
                        {q}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        localStorage.removeItem(searchKey);
                        history([]);
                      }}
                    >
                      Clear history
                    </button>
                  </>
                )}
              </div>
            )}
          </form>
          {preview ? (
            <a href="#shop">Shop all</a>
          ) : (
            <>
              {" "}
              <a aria-label="Profile" href={user ? "#account" : "#login"}>
                <Icon name="user" />
                <span>{user?.name.split(" ")[0] || "Sign in"}</span>
              </a>
              {manager ? (
                <a href="#dashboard">Dashboard</a>
              ) : (
                <>
                  <a aria-label="Wishlist" href="#wishlist">
                    <Icon name="heart" />
                    <span>Wishlist</span>
                  </a>
                  <button
                    className="cartToggle"
                    onClick={() => drawer(true)}
                    aria-label={"Cart " + count}
                  >
                    <Icon name="cart" />
                    <span>Cart</span>
                    <b>{count}</b>
                  </button>
                </>
              )}
            </>
          )}{" "}
        </div>
        <nav
          className={"wrap " + (menu ? "expanded" : "")}
          onClick={(e) => {
            if (e.target.closest("a")) toggle(false);
          }}
        >
          <a href="#shop">All products</a>
          {categories.map((c) => (
            <div
              key={c}
              className={"department" + (expanded === c ? " showing" : "")}
            >
              <a href={"#shop/" + encodeURIComponent(c)}>{c}</a>
              {products.some((p) => p.category === c && p.subcategory) && (
                <button
                  className="menu plain"
                  aria-label={"Browse " + c}
                  aria-expanded={expanded === c}
                  onClick={() => expand(expanded === c ? "" : c)}
                >
                  ⌄
                </button>
              )}
              <div>
                {[
                  ...new Set(
                    products
                      .filter((p) => p.category === c)
                      .map((p) => p.subcategory)
                      .filter(Boolean),
                  ),
                ].map((sub) => (
                  <a
                    key={sub}
                    href={
                      "#shop/" +
                      encodeURIComponent(c) +
                      "/" +
                      encodeURIComponent(sub)
                    }
                  >
                    {sub}
                  </a>
                ))}
              </div>
            </div>
          ))}
          {user && <a href="#orders">Orders</a>}
        </nav>
      </header>
      {open && (
        <div className="shade" onClick={() => drawer(false)}>
          <section
            className="drawer"
            role="dialog"
            aria-label="Shopping cart"
            onClick={(e) => {
              e.stopPropagation();
              if (e.target.closest("a")) drawer(false);
            }}
          >
            <div className="row">
              <h2>Shopping cart ({count})</h2>
              <button
                aria-label="Close cart"
                autoFocus
                className="plain"
                onClick={() => drawer(false)}
              >
                ×
              </button>
            </div>
            {!count && (
              <p>
                {user ? "Your cart is empty." : "Sign in to see your cart."}{" "}
                <a href={user ? "#shop" : "#login"}>
                  {user ? "Shop now" : "Sign in"}
                </a>
              </p>
            )}
            {cart.map((e) => (
              <div className="mini" key={e.id}>
                {e.item && <img src={e.item.image} className="thumb" alt="" />}
                <div>
                  <a href={"#product/" + e.product}>
                    {e.item?.name || "Unavailable"}
                  </a>
                  <p>
                    {e.chosenSize} {e.colour} × {e.quantity} ·{" "}
                    {money((e.item?.price || 0) * e.quantity)}
                  </p>
                  <button
                    className="plain"
                    onClick={() => entry("cart", e.product, 0)}
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
            {count > 0 && (
              <>
                <h3>Subtotal {money(total(cart))}</h3>
                <div className="actions">
                  <a href="#cart">Edit cart</a>
                  {cart.every((e) => e.item && e.item.stock >= e.quantity) && (
                    <a className="button" href="#checkout">
                      Checkout
                    </a>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
const help = {
  delivery: [
    "Delivery",
    "Standard delivery is free. Our demo estimates two days for selected metro PIN prefixes and five days for other supported areas. Check your PIN on the product page.",
  ],
  returns: [
    "Returns",
    "Contact support with your order reference within seven days of delivery. Keep the item unused with its original tags and packaging. Opened beauty products are excluded.",
  ],
  privacy: [
    "Privacy",
    "Your account holds saved addresses, shopping preferences and recent product views. Recent searches are stored in this browser. Use the search menu to clear them.",
  ],
  payments: [
    "Payments",
    "UPI and card simulations use no payment credentials. Razorpay uses its test environment when configured. Cash on delivery is due when the parcel arrives. Pending test transactions can be checked from Orders.",
  ],
};
export function Help({ topic }) {
  const [heading, copy] = help[topic] || help.delivery;
  return (
    <section className="narrow">
      <h1>{heading}</h1>
      <p>{copy}</p>
      <a href="#support">Contact support</a>
    </section>
  );
}
export function Footer() {
  const url = encodeURIComponent(
    typeof window === "undefined" ? "" : location.href,
  );
  return (
    <footer>
      <div className="wrap">
        <div>
          <b>SHOPZY</b>
          <p>Everyday finds, delivered across India.</p>
        </div>
        <div>
          <b>Customer support</b>
          <a href="#orders">Track orders</a>
          <a href="#support">Contact & support inbox</a>
        </div>
        <div>
          <b>Policies</b>
          {Object.entries(help).map(([key, v]) => (
            <a key={key} href={"#help/" + key}>
              {v[0]}
            </a>
          ))}
        </div>
        <div>
          <b>Share this page</b>
          <a
            target="_blank"
            rel="noreferrer"
            href={"https://wa.me/?text=" + url}
          >
            WhatsApp
          </a>
          <a
            target="_blank"
            rel="noreferrer"
            href={"https://www.facebook.com/sharer/sharer.php?u=" + url}
          >
            Facebook
          </a>
          <a
            target="_blank"
            rel="noreferrer"
            href={"https://twitter.com/intent/tweet?url=" + url}
          >
            X
          </a>
        </div>
      </div>
    </footer>
  );
}

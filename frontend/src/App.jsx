import React, { useState, useEffect } from "react";
import { api, money, total, remember, readList } from "./store.js";
import { Form, Field, Icon, Price } from "./shared";
import { Catalog, Home, Detail } from "./catalog";
import { Header, Footer, Help } from "./navigation";
import { Preferences } from "./campaigns";
import { Checkout, Pending } from "./checkout";
import { Dashboard, Locations, Orders, Support } from "./management";
const go = (path) => (location.hash = path);
export default function App({ preview, initialProducts, initialProfile = {} }) {
  const [route, setRoute] = useState(location.hash.slice(1) || "home");
  const [products, setProducts] = useState(initialProducts || []);
  const [profile, setProfile] = useState(initialProfile);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loaded, setLoaded] = useState(!!initialProducts);
  const [open, drawer] = useState(false);
  const [discovery, discover] = useState(preview?.discovery || {});
  const [page, arg = "", sub] = route.split("/");
  const {
    user,
    entries = [],
    orders = [],
    addresses = [],
    inventory = [],
    users = [],
  } = profile;
  const manager = user && user.role !== "CUSTOMER";
  const admin = user?.role === "ADMIN";
  const campaigns = discovery.campaigns || [];
  const coupons = campaigns.filter((c) => c.kind === "Coupon");
  const categories = campaigns
    .filter((c) => c.kind === "Category")
    .map((c) => c.title);
  const searchKey = "shopzy.search." + (user?.id || "guest");
  const ranked = (key) =>
    (discovery[key] || [])
      .map((id) => products.find((p) => p.id === id))
      .filter(Boolean);
  useEffect(() => {
    if (!loaded) return;
    let current = true;
    async function load() {
      const id =
        page === "product" && products.some((p) => p.id === +arg) ? +arg : null;
      const history = preview ? "shopzy.preview.recent" : "shopzy.recent";
      if (id && user?.role === "CUSTOMER") await api("views/" + id, "POST");
      const recent = user ? [] : id ? remember(history, id) : readList(history);
      if (preview) {
        const source = products.find((p) => p.id === id);
        const similar = source
          ? products
              .filter((p) => p.id !== id && p.category === source.category)
              .map((p) => p.id)
          : [];
        discover({ ...preview.discovery, recent, similar });
        return;
      }
      const data = await api(
        "discover?recent=" + recent.join(",") + (id ? "&product=" + id : ""),
      );
      if (current) discover(data);
    }
    load().catch((err) => {
      if (current) setError(err.message);
    });
    return () => {
      current = false;
    };
  }, [route, products, loaded, user?.id]);
  const lines = (kind) =>
    entries
      .filter((e) => e.kind === kind)
      .map((e) => ({ ...e, item: products.find((p) => p.id === e.product) }));
  const cart = lines("cart"),
    wishlist = lines("wishlist");
  const count = cart.reduce((sum, e) => sum + e.quantity, 0);
  async function refresh() {
    setProducts(await api("products"));
    setProfile(sessionStorage.token ? await api("me") : {});
    setLoaded(true);
  }
  async function run(fn, message) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
      if (message) setNotice(message);
    } catch (e) {
      if (!sessionStorage.token) {
        setProfile({});
        discover({});
      }
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    const change = () => {
      drawer(false);
      setRoute(location.hash.slice(1) || "home");
      setError("");
      setNotice("");
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    if (!preview) run(refresh);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    const t = setTimeout(() => setNotice(""), 2500);
    return () => clearTimeout(t);
  }, [notice]);
  function mutate(path, method, body, destination, message, onSuccess) {
    run(async () => {
      await api(path, method, body);
      await refresh();
      onSuccess?.();
      if (destination) go(destination);
    }, message);
  }
  function entry(kind, id, quantity, variant = {}, instant = false) {
    if (!user) {
      sessionStorage.back = route;
      return go("login");
    }
    mutate(
      "lists/" +
        kind +
        "/" +
        id +
        "?" +
        new URLSearchParams({
          quantity,
          ...Object.fromEntries(Object.entries(variant).filter(([, v]) => v)),
        }),
      "PUT",
      undefined,
      instant ? "checkout/" + id : null,
      quantity ? "Saved to " + kind : "Removed",
      () => {
        if (kind === "cart" && quantity && !instant && page !== "cart")
          drawer(true);
      },
    );
  }
  function heart(p) {
    if (preview) return null;
    const active = wishlist.some((e) => e.product === p.id);
    return (
      !manager && (
        <button
          className="heart"
          aria-label={active ? "Remove from wishlist" : "Save to wishlist"}
          aria-pressed={active}
          onClick={() => entry("wishlist", p.id, active ? 0 : 1)}
        >
          <Icon name="heart" filled={active} />
        </button>
      )
    );
  }
  function buy(p) {
    let qty = cart.find((e) => e.product === p.id)?.quantity || 0;
    return (
      !manager && (
        <button
          disabled={qty >= Math.min(p.stock, 99)}
          onClick={() => entry("cart", p.id, qty + 1)}
        >
          {!p.stock
            ? "Out of stock"
            : qty >= Math.min(p.stock, 99)
              ? "Limit reached"
              : "Add to cart"}
        </button>
      )
    );
  }
  function view() {
    if (preview && !["home", "shop", "search", "product"].includes(page))
      return (
        <a className="button" href="#shop">
          Browse the preview catalog
        </a>
      );
    if (page === "login" || page === "register") {
      const register = page === "register";
      return (
        <div className="narrow">
          <Form
            key={page}
            title={register ? "Create account" : "Welcome back"}
            action={register ? "Register" : "Sign in"}
            submit={(data) =>
              run(async () => {
                const result = await api(page, "POST", data);
                sessionStorage.token = result.token;
                await refresh();
                go(
                  result.user.role === "CUSTOMER"
                    ? sessionStorage.back || "home"
                    : "dashboard",
                );
                sessionStorage.removeItem("back");
              })
            }
          >
            {register && <Field name="name" maxLength={80} />}
            <Field name="email" type="email" />
            <Field
              name="password"
              type="password"
              minLength={8}
              maxLength={72}
            />
          </Form>
          <p>
            <a href={register ? "#login" : "#register"}>
              {register
                ? "Already registered? Sign in"
                : "New to Shopzy? Create account"}
            </a>
          </p>
        </div>
      );
    }
    if (page === "help") return <Help topic={arg} />;
    if (!loaded && error)
      return <p>The store is unavailable. Refresh to try again.</p>;
    if (!loaded)
      return (
        <div className="skeleton" aria-label="Loading shop">
          <div />
          <div />
          <div />
        </div>
      );
    if (page === "home")
      return <Home {...{ products, heart, ranked, campaigns, coupons }} />;
    if (page === "shop" || page === "search")
      return (
        <Catalog
          key={route}
          initial={page === "shop" ? arg : ""}
          query={page === "search" ? arg : ""}
          {...{ products, sub, heart }}
        />
      );
    if (page === "product") {
      const p = products.find((p) => p.id === +arg);
      return p ? (
        <Detail
          key={p.id}
          preview={!!preview}
          paired={discovery.paired}
          {...{ p, heart, entry, manager, coupons, ranked, cart }}
        />
      ) : (
        <p>Product unavailable</p>
      );
    }
    if (!user)
      return (
        <a
          className="button"
          href="#login"
          onClick={() => (sessionStorage.back = route)}
        >
          Sign in to continue
        </a>
      );
    if (page === "support")
      return (
        <Support
          tickets={profile.tickets}
          {...{ admin, mutate, run, refresh }}
        />
      );
    if (page === "orders" || page === "confirmation")
      return (
        <>
          <Pending pending={profile.pending} {...{ run, refresh }} />
          <Orders
            orders={
              page === "orders"
                ? orders
                : orders.filter((o) => o.reference === arg)
            }
            {...{ manager, mutate }}
            confirmed={page === "confirmation"}
          />
        </>
      );
    if (page === "dashboard" && manager)
      return (
        <Dashboard
          campaigns={profile.campaigns}
          {...{ categories, admin, users, inventory, mutate, orders }}
        />
      );
    if (page === "account")
      return (
        <>
          <h1>{user.name}</h1>
          <p>
            {user.email} · {user.role}
          </p>
          <div className="actions">
            <a href="#orders">Orders</a>
            {manager && <a href="#dashboard">Dashboard</a>}
            <button
              onClick={() =>
                run(async () => {
                  await api("logout", "POST");
                  sessionStorage.removeItem("token");
                  sessionStorage.removeItem("back");
                  setProfile({});
                  discover({});
                  go("home");
                })
              }
            >
              Sign out
            </button>
          </div>
          {!manager && <Preferences {...{ user, categories, mutate }} />}
          {!manager && <Locations {...{ addresses, mutate }} />}
        </>
      );
    if (!manager && (page === "wishlist" || page === "cart")) {
      const list = page === "cart" ? cart : wishlist;
      return (
        <>
          <h1>{page === "cart" ? "Shopping cart" : "Wishlist"}</h1>
          {!list.length && (
            <p>
              Your {page} is empty. <a href="#shop">Browse products</a>
            </p>
          )}
          {list.map(
            ({ product: id, item: p, quantity: q, chosenSize, colour }) => (
              <div key={id} className="panel row">
                {p ? (
                  <>
                    <img className="thumb" src={p.image} alt="" />
                    <a href={"#product/" + id}>
                      {p.name}
                      <Price p={p} />
                      {chosenSize} {colour}
                    </a>
                    {page === "cart" ? (
                      <div className="actions">
                        <button
                          aria-label="Decrease"
                          disabled={q === 1}
                          onClick={() => entry(page, id, q - 1)}
                        >
                          −
                        </button>
                        {q}
                        <button
                          aria-label="Increase"
                          disabled={q >= Math.min(p.stock, 99)}
                          onClick={() => entry(page, id, q + 1)}
                        >
                          +
                        </button>
                        {q > p.stock && "Insufficient stock"}
                      </div>
                    ) : (
                      buy(p)
                    )}
                  </>
                ) : (
                  "Unavailable product"
                )}
                <button className="plain" onClick={() => entry(page, id, 0)}>
                  Remove
                </button>
              </div>
            ),
          )}
          {page === "cart" && count > 0 && (
            <div className="row">
              <h2>Total {money(total(cart))}</h2>
              <button
                disabled={cart.some(
                  (e) => !e.item || e.quantity > e.item.stock,
                )}
                onClick={() => go("checkout")}
              >
                Checkout
              </button>
            </div>
          )}
        </>
      );
    }
    if (page === "checkout" && !manager && count)
      return (
        <Checkout
          key={route}
          pending={profile.pending}
          razorpay={discovery.razorpay}
          product={arg}
          {...{ addresses, cart, coupons, mutate, run, refresh }}
        />
      );
    return <a href="#shop">Continue shopping</a>;
  }
  return (
    <>
      {preview && (
        <div className="offers">
          Catalog preview · Sign-in and checkout are coming soon
        </div>
      )}
      <Header
        preview={!!preview}
        key={searchKey}
        {...{
          searchKey,
          user,
          manager,
          categories,
          products,
          cart,
          count,
          entry,
          open,
          drawer,
        }}
      />
      <main className="wrap">
        {user && ["orders", "dashboard"].includes(page) && (
          <button
            className="plain refresh"
            onClick={() => run(refresh)}
            disabled={busy}
          >
            Refresh
          </button>
        )}
        {error && (
          <div role="alert">
            {error} <button onClick={() => run(refresh)}>Refresh</button>
          </div>
        )}
        {notice && <aside role="status">{notice}</aside>}
        <fieldset disabled={busy}>{view()}</fieldset>
      </main>
      {preview ? (
        <footer>
          <div className="wrap">
            <a href="#home">SHOPZY</a>
            <a href="#shop">All products</a>
          </div>
        </footer>
      ) : (
        <Footer />
      )}
    </>
  );
}

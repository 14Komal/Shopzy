import React, { useState } from "react";
import { Campaigns } from "./campaigns";
import { money } from "./store.js";
import { Form, Field } from "./shared";
const stages = ["Placed", "Packed", "Shipped", "Delivered"];
export function Locations({ addresses, mutate }) {
  const [edit, set] = useState(null);
  return (
    <>
      <div className="row">
        <h2>Delivery addresses</h2>
        <button onClick={() => set({})}>Add address</button>
      </div>
      {addresses.map((d) => (
        <div className="panel" key={d.id}>
          <b>
            {d.recipient} · {d.phone}
          </b>
          <p>{[d.street, d.city, d.state, d.pin].join(", ")}</p>
          <div className="actions">
            <button onClick={() => set(d)}>Edit</button>
            <button
              className="plain"
              onClick={() => {
                set(null);
                mutate("addresses/" + d.id, "DELETE");
              }}
            >
              Delete
            </button>
          </div>
        </div>
      ))}
      {(edit || !addresses.length) && (
        <Form
          key={edit?.id || 0}
          title={edit?.id ? "Edit address" : "New address"}
          action="Save address"
          submit={(data) => {
            mutate(
              edit?.id ? "addresses/" + edit.id : "addresses",
              edit?.id ? "PUT" : "POST",
              data,
              null,
              "Address saved",
              () => set(null),
            );
          }}
        >
          {["recipient", "phone", "street", "city", "state", "pin"].map((k) => (
            <Field
              key={k}
              name={k}
              label={
                k === "phone"
                  ? "Mobile (10 digits)"
                  : k === "pin"
                    ? "PIN code"
                    : k
              }
              value={edit?.[k]}
              pattern={
                k === "phone"
                  ? "[6-9][0-9]{9}"
                  : k === "pin"
                    ? "[1-9][0-9]{5}"
                    : undefined
              }
              maxLength={k === "street" ? 200 : 80}
            />
          ))}
        </Form>
      )}
    </>
  );
}
export function Orders({ orders, manager, mutate, confirmed }) {
  return (
    <>
      <h1>{confirmed ? "Order confirmed" : "Orders"}</h1>
      {!orders.length && <p>No orders yet.</p>}
      {orders.map((o) => {
        const stage = stages.indexOf(o.status);
        return (
          <div className="panel" key={o.id}>
            <small>
              #{o.reference.slice(0, 8)} ·{" "}
              {new Date(o.placed).toLocaleDateString("en-IN")} · {o.payment}{" "}
              {o.payment === "COD"
                ? "(on delivery)"
                : o.payment === "Razorpay"
                  ? "(test)"
                  : "(simulated)"}
            </small>
            <div className="actions">
              <img className="thumb" src={o.image} alt="" />
              <b>
                {o.name} × {o.quantity} ·{" "}
                {money(o.price * o.quantity - (o.savings || 0))} ·{" "}
                {o.chosenSize} {o.colour}
              </b>
            </div>
            <p>{o.shipping}</p>
            {!manager && (
              <a
                download={"shopzy-" + o.id + ".txt"}
                href={
                  "data:text/plain;charset=utf-8," +
                  encodeURIComponent(
                    [
                      "SHOPZY | Demo invoice #" + o.id,
                      "Order " + o.reference,
                      new Date(o.placed).toLocaleString("en-IN"),
                      "Ship to " + o.shipping,
                      o.name +
                        " " +
                        (o.chosenSize || "") +
                        " " +
                        (o.colour || ""),
                      o.quantity + " x " + money(o.price),
                      "Discount " +
                        (o.coupon || "") +
                        " " +
                        money(o.savings || 0),
                      "Total " + money(o.quantity * o.price - (o.savings || 0)),
                      "Payment " + o.payment + " " + (o.paymentId || ""),
                      "Seller #" + o.seller,
                    ].join("\n"),
                  )
                }
              >
                Download invoice ↓
              </a>
            )}
            <div className="actions">
              {stages.map((s, i) => (
                <span key={s} className={i <= stage ? "done" : ""}>
                  {s}
                </span>
              ))}
              {manager && stage < 3 && (
                <button
                  onClick={() =>
                    mutate(
                      "orders/" + o.id + "?status=" + stages[stage + 1],
                      "PUT",
                    )
                  }
                >
                  Mark {stages[stage + 1]}
                </button>
              )}
            </div>
          </div>
        );
      })}
    </>
  );
}
export function Dashboard({
  categories,
  campaigns = [],
  admin,
  users,
  inventory,
  orders,
  mutate,
}) {
  const [edit, set] = useState(null);
  const [tab, select] = useState("Inventory");
  function access(u, changes) {
    mutate("users/" + u.id, "PUT", {
      role: u.role,
      enabled: u.enabled,
      ...changes,
    });
  }
  return (
    <>
      <h1>{admin ? "Admin" : "Seller"} dashboard</h1>
      <div className="actions">
        {["Inventory", "Orders", ...(admin ? ["Users", "Storefront"] : [])].map(
          (t) => (
            <button
              key={t}
              className={tab === t ? "" : "plain"}
              onClick={() => select(t)}
            >
              {t}
            </button>
          ),
        )}
      </div>
      {admin && <a href="#support">Support inbox →</a>}
      {tab === "Storefront" ? (
        <Campaigns {...{ campaigns, categories, mutate }} />
      ) : tab === "Orders" ? (
        <Orders {...{ orders, mutate }} manager />
      ) : tab === "Users" ? (
        users.map((u) => (
          <div key={u.id} className="panel row">
            <b>
              #{u.id} {u.name} · {u.email}
            </b>
            {u.role}
            {u.role === "CUSTOMER" && (
              <button onClick={() => access(u, { role: "SELLER" })}>
                Promote to seller
              </button>
            )}
            {u.role !== "ADMIN" && (
              <button onClick={() => access(u, { enabled: !u.enabled })}>
                {u.enabled ? "Disable" : "Enable"}
              </button>
            )}
          </div>
        ))
      ) : (
        <>
          <button onClick={() => set({ active: true })}>New product</button>
          {edit && (
            <Form
              title={edit.id ? "Edit product" : "New product"}
              key={edit.id || 0}
              action="Save product"
              submit={(data) => {
                mutate(
                  edit.id ? "products/" + edit.id : "products",
                  edit.id ? "PUT" : "POST",
                  { ...data, active: !!data.active },
                  null,
                  "Product saved",
                  () => set(null),
                );
              }}
            >
              {[
                "name",
                "brand",
                "category",
                "subcategory",
                "gender",
                "sizes",
                "colours",
                "image",
                "gallery",
                "price",
                "mrp",
                "stock",
              ].map((k) => (
                <Field
                  key={k}
                  value={edit[k]}
                  name={k}
                  label={
                    {
                      image: "Image URL or local photo",
                      gallery: "Other images (comma-separated URLs)",
                      colours: "Colours (comma-separated)",
                      sizes: "Sizes (comma-separated)",
                    }[k] || k
                  }
                  required={[
                    "name",
                    "category",
                    "image",
                    "price",
                    "mrp",
                    "stock",
                  ].includes(k)}
                  list={k === "category" ? "departments" : undefined}
                  type={
                    ["price", "mrp", "stock"].includes(k) ? "number" : "text"
                  }
                  min={k === "stock" ? 0 : 1}
                />
              ))}
              <datalist id="departments">
                {categories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
              <label>
                Description
                <textarea
                  name="description"
                  required
                  maxLength={1200}
                  defaultValue={edit.description}
                />
              </label>
              <label>
                <input
                  name="active"
                  type="checkbox"
                  defaultChecked={edit.active}
                />{" "}
                Listed
              </label>
              <button type="button" className="plain" onClick={() => set(null)}>
                Cancel
              </button>
            </Form>
          )}
          {inventory.map((p) => (
            <div key={p.id} className="panel row">
              <img className="thumb" src={p.image} alt="" />
              <b>
                {p.name} · {money(p.price)}
              </b>
              {admin && "Seller #" + p.seller} · {p.stock} left ·{" "}
              {p.active ? "Listed" : "Hidden"}
              <button
                onClick={() => {
                  set(p);
                  window.scrollTo(0, 0);
                }}
              >
                Edit
              </button>
            </div>
          ))}
        </>
      )}
    </>
  );
}

export function Support({ tickets = [], admin, mutate, run, refresh }) {
  return (
    <section className="narrow">
      <div className="row">
        <h1>Customer support</h1>
        <button onClick={() => run(refresh)}>Refresh</button>
      </div>
      {!admin && (
        <Form
          key={tickets.length}
          title="Contact the store"
          action="Send request"
          submit={(data) =>
            mutate("support", "POST", data, null, "Request received")
          }
        >
          <Field name="subject" maxLength={100} />
          <label>
            Message
            <textarea required name="message" maxLength={1200} />
          </label>
          <small>
            Include the order reference for questions about an order. Never
            include payment credentials.
          </small>
        </Form>
      )}
      {admin && !tickets.length && <p>No support requests yet.</p>}
      {tickets.map((t) => (
        <article key={t.id} className="panel">
          <small>
            Request #{t.id} · {new Date(t.created).toLocaleDateString("en-IN")}
          </small>
          <h3>{t.subject}</h3>
          <p>{t.message}</p>
          {t.reply ? (
            <p>
              <strong>Store reply</strong> {t.reply}
            </p>
          ) : admin ? (
            <Form
              title="Reply"
              action="Post reply"
              submit={(data) =>
                mutate(
                  "support/" + t.id,
                  "PUT",
                  { subject: t.subject, ...data },
                  null,
                  "Reply posted",
                )
              }
            >
              <textarea
                aria-label="Reply"
                name="message"
                required
                maxLength={1200}
              />
            </Form>
          ) : (
            <small>Waiting for a response</small>
          )}
        </article>
      ))}
    </section>
  );
}

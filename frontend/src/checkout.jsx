import React, { useState } from "react";
import { Locations } from "./management";
import { api, total, money } from "./store";

export async function pay(data) {
  if (!window.Razorpay)
    await new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = resolve;
      script.onerror = () =>
        reject(
          Error("Razorpay unavailable. Resolve your reservation in Orders."),
        );
      document.head.append(script);
    });
  return new Promise((resolve) => {
    const checkout = new window.Razorpay({
      key: data.key,
      order_id: data.order,
      amount: data.amount,
      currency: "INR",
      name: "SHOPZY",
      retry: { enabled: false },
      timeout: 900,
      handler: (r) =>
        resolve({
          action: "verify",
          order: data.order,
          signature: r.razorpay_signature,
          payment: r.razorpay_payment_id,
        }),
      modal: {
        ondismiss: () => resolve({ action: "cancel", order: data.order }),
      },
    });
    checkout.on("payment.failed", () =>
      resolve({ action: "failed", order: data.order }),
    );
    checkout.open();
  });
}
export function Pending({ pending = [], run, refresh }) {
  return pending.map((p) => (
    <div className="panel" key={p.id}>
      <b>Pending Razorpay test payment · {money(p.amount)}</b>
      <p>
        Check the payment before trying again. Cancel an unpaid order to release
        the stock.
      </p>
      {["check", "cancel"].map((action) => (
        <button
          key={action}
          onClick={() =>
            run(async () => {
              const r = await api("payments", "POST", {
                order: p.providerOrder,
                action,
              });
              await refresh();
              if (r.state === "Paid")
                location.hash = "confirmation/" + r.reference;
              if (r.state === "Pending")
                throw Error("Payment has not been captured yet.");
            })
          }
        >
          {action === "check" ? "Check payment" : "Cancel payment"}
        </button>
      ))}
    </div>
  ));
}
export function quote(lines, coupon) {
  const subtotal = total(lines);
  const savings =
    coupon && subtotal >= coupon.minimum
      ? Math.floor((subtotal * coupon.percent) / 100)
      : 0;
  return { subtotal, savings, due: subtotal - savings };
}
export function Checkout({
  cart,
  addresses,
  coupons,
  razorpay,
  product,
  run,
  mutate,
  refresh,
  pending,
}) {
  const [step, set] = useState(0),
    [selected, choose] = useState(""),
    [code, type] = useState(""),
    [applied, apply] = useState(""),
    [method, select] = useState("UPI"),
    [date, eta] = useState("");
  const address = addresses.find((a) => a.id === +selected) || addresses[0];
  const lines = product ? cart.filter((e) => e.product === +product) : cart;
  const coupon = coupons.find((c) => c.title === applied);
  const { subtotal, savings, due } = quote(lines, coupon);
  if (pending?.length) return <Pending {...{ pending, run, refresh }} />;
  if (!lines.length || lines.some((e) => !e.item || e.item.stock < e.quantity))
    return <a href="#cart">Update your cart before checkout</a>;
  function order() {
    run(async () => {
      let result = await api("checkout", "POST", {
        address: address.id,
        total: due,
        payment: method,
        coupon: coupon?.title,
        product: product ? +product : null,
      });
      if (result.order) {
        try {
          const outcome = await pay(result);
          result = await api("payments", "POST", outcome);
        } catch (e) {
          await refresh();
          throw e;
        }
      }
      await refresh();
      if (!["Paid", "Due on delivery"].includes(result.state))
        throw Error(
          "Payment " + result.state.toLowerCase() + ". Your cart is saved.",
        );
      location.hash = "confirmation/" + result.reference;
    });
  }
  return (
    <>
      <h1>Checkout</h1>
      <div className="actions">
        {["Delivery", "Review & offers", "Payment"].map((label, i) => (
          <button
            className={i === step ? "" : "plain"}
            key={label}
            disabled={i > step}
            onClick={() => set(i)}
          >
            {i + 1}. {label}
          </button>
        ))}
      </div>
      <div className="split">
        <section>
          {step === 0 ? (
            <>
              <h2>Choose delivery address</h2>
              {addresses.map((a) => (
                <label key={a.id} className="choice">
                  <input
                    type="radio"
                    checked={address.id === a.id}
                    onChange={() => choose(a.id)}
                  />{" "}
                  {a.recipient}, {a.street}, {a.city}, {a.pin}
                </label>
              ))}
              {address && (
                <button
                  onClick={() =>
                    run(async () => {
                      eta((await api("delivery?pin=" + address.pin)).date);
                      set(1);
                    })
                  }
                >
                  Continue to summary
                </button>
              )}
              <Locations {...{ addresses, mutate }} />
            </>
          ) : (
            <>
              <p>
                {address?.recipient}, {address?.street}, {address?.city} ·{" "}
                {address?.pin}
              </p>
              <p>Estimated delivery by {date}</p>
              {step === 1 ? (
                <>
                  <h2>Offers</h2>
                  {coupons.map((c) => (
                    <button
                      className="choice"
                      key={c.id}
                      onClick={() => type(c.title)}
                    >
                      {c.title} · {c.percent}% from {money(c.minimum)}
                    </button>
                  ))}
                  <form
                    className="pin"
                    onSubmit={(e) => {
                      e.preventDefault();
                      run(async () => {
                        const offer = coupons.find(
                          (c) => c.title === code.trim().toUpperCase(),
                        );
                        if (!offer || offer.minimum > subtotal)
                          throw Error(
                            "Coupon unavailable or order below minimum",
                          );
                        apply(offer.title);
                      }, "Coupon applied");
                    }}
                  >
                    <input
                      aria-label="Coupon"
                      placeholder="Coupon code"
                      value={code}
                      onChange={(e) => type(e.target.value)}
                      required
                    />
                    <button>Apply</button>
                  </form>
                  {coupon && (
                    <button
                      className="plain"
                      onClick={() => {
                        type("");
                        apply("");
                      }}
                    >
                      Remove {coupon.title}
                    </button>
                  )}
                  <p>
                    <button onClick={() => set(2)}>Continue to payment</button>
                  </p>
                </>
              ) : (
                <>
                  <h2>Payment method</h2>
                  {Object.entries({
                    UPI: "UPI simulation",
                    Card: "Card simulation",
                    COD: "Cash on delivery",
                    ...(razorpay ? { Razorpay: "Razorpay test checkout" } : {}),
                  }).map(([k, v]) => (
                    <label key={k} className="choice">
                      <input
                        type="radio"
                        checked={method === k}
                        onChange={() => select(k)}
                      />{" "}
                      {v}
                    </label>
                  ))}
                  <p>Demo store. No real charges.</p>
                  <button onClick={order}>
                    {method === "COD" ? "Place order · " : "Pay "}
                    {money(due)}
                  </button>
                </>
              )}
            </>
          )}
        </section>
        <section className="panel">
          <h2>Order summary</h2>
          {lines.map((e) => (
            <div className="mini" key={e.id}>
              <img className="thumb" src={e.item.image} alt="" />
              <div>
                {e.item.name} × {e.quantity}
                <br />
                {e.chosenSize} {e.colour}
                <br />
                {money(e.item.price * e.quantity)}
              </div>
            </div>
          ))}
          <p>Subtotal {money(subtotal)}</p>
          <p>Delivery · Free</p>
          {savings > 0 && (
            <p>
              {applied} −{money(savings)}
            </p>
          )}
          <h2>Total {money(due)}</h2>
        </section>
      </div>
    </>
  );
}

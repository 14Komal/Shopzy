import React, { useState } from "react";
import { money, discount } from "./store.js";
const paths = {
  bag: "M4 7h16l1 14H3L4 7Zm4 2V6a4 4 0 0 1 8 0v3",
  heart: "M12 21 3 12C-3 4 7 0 12 6c5-6 15-2 9 6Z",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 8 0 0 1 16 0",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0ZM15 15l6 6",
  cart: "M2 3h3l3 13h11l3-9H6M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0Zm10 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z",
};
export function Icon({ name, filled }) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
      strokeLinecap="round"
      aria-hidden="true"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Price({ p }) {
  return (
    <div className="price">
      {money(p.price)}{" "}
      {p.mrp > p.price && (
        <>
          <del>{money(p.mrp)}</del>
          <small>{discount(p)}% off</small>
        </>
      )}
    </div>
  );
}
export function Field({ name, label, type = "text", value, ...props }) {
  return (
    <label>
      {label || name}
      <input name={name} type={type} defaultValue={value} required {...props} />
    </label>
  );
}
export function Form({ children, submit, title, action }) {
  return (
    <form
      className="panel stack"
      onSubmit={(e) => {
        e.preventDefault();
        submit(Object.fromEntries(new FormData(e.currentTarget)));
      }}
    >
      <h2>{title}</h2>
      {children}
      <button>{action}</button>
    </form>
  );
}

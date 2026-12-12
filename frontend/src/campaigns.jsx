import React, { useState } from "react";
import { Form, Field } from "./shared";
import { options } from "./store";
export function Preferences({ user, categories, mutate }) {
  return (
    <Form
      title="Shopping preferences"
      action="Save preferences"
      submit={(data) =>
        mutate(
          "preferences",
          "PUT",
          {
            gender: data.gender,
            interests: categories.filter((c, i) => data["interest" + i]),
          },
          null,
          "Preferences updated",
        )
      }
    >
      <label>
        Gender (optional)
        <select name="gender" defaultValue={user.gender || ""}>
          <option value="">No preference</option>
          <option value="Women">Woman</option>
          <option value="Men">Man</option>
          <option value="Unisex">Non-binary</option>
        </select>
      </label>
      <div>Interests (optional)</div>
      {categories.map((c, i) => (
        <label key={c}>
          <input
            type="checkbox"
            name={"interest" + i}
            defaultChecked={options(user.interests).includes(c)}
          />{" "}
          {c}
        </label>
      ))}
    </Form>
  );
}
export function Campaigns({ campaigns, mutate, categories }) {
  const [edit, set] = useState(null);
  return (
    <>
      <div className="actions">
        {["Category", "Banner", "Ad", "Coupon"].map((kind) => (
          <button key={kind} onClick={() => set({ kind, active: true })}>
            Add {kind}
          </button>
        ))}
      </div>
      {edit && (
        <Form
          key={edit.id || edit.kind}
          title={edit.kind}
          action="Save"
          submit={(data) =>
            mutate(
              edit.id ? "campaigns/" + edit.id : "campaigns",
              edit.id ? "PUT" : "POST",
              { ...data, kind: edit.kind, active: !!data.active },
              null,
              "Saved",
              () => set(null),
            )
          }
        >
          <Field
            name="title"
            label={edit.kind === "Coupon" ? "Coupon code" : "Title"}
            value={edit.title}
          />
          {edit.kind === "Coupon" ? (
            <>
              <Field
                name="percent"
                type="number"
                min="1"
                max="90"
                value={edit.percent}
              />
              <Field
                name="minimum"
                type="number"
                min="0"
                value={edit.minimum}
              />
            </>
          ) : (
            edit.kind !== "Category" && (
              <>
                <label>
                  Category
                  <select name="category" defaultValue={edit.category}>
                    {categories.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <Field name="caption" value={edit.caption} />
                <Field
                  name="image"
                  label="Image (HTTPS or local photo path)"
                  value={edit.image}
                />
              </>
            )
          )}
          <label>
            <input type="checkbox" name="active" defaultChecked={edit.active} />{" "}
            {edit.kind === "Category" ? "Show in navigation" : "Active"}
          </label>
          <button type="button" className="plain" onClick={() => set(null)}>
            Cancel
          </button>
        </Form>
      )}
      {campaigns.map((c) => (
        <div className="panel row" key={c.id}>
          <b>
            {c.kind} · {c.title}
          </b>
          {c.active ? "Active" : "Hidden"}
          <button
            onClick={() => {
              set(c);
              window.scrollTo(0, 0);
            }}
          >
            Edit
          </button>
        </div>
      ))}
    </>
  );
}

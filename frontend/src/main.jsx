import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./style.css";
const preview = JSON.parse(
  document.getElementById("catalog-preview")?.textContent || "null",
);
createRoot(document.getElementById("root")).render(
  <App preview={preview} initialProducts={preview?.products} />,
);

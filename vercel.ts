// Build from the repository root so the preview can read the shared catalog.
const origin = process.env.SHOPZY_API_ORIGIN?.trim().replace(/\/+$/, "");
if (
  origin &&
  (!origin.startsWith("https://") || new URL(origin).origin !== origin)
) {
  throw new Error("SHOPZY_API_ORIGIN must be an HTTPS origin without /api");
}
export const config = {
  framework: null,
  installCommand: "npm --prefix frontend install --include=dev",
  buildCommand:
    "npm --prefix frontend run build" + (origin ? "" : " && node preview.mjs"),
  outputDirectory: "frontend/dist",
  rewrites: origin
    ? [{ source: "/api/:path*", destination: origin + "/api/:path*" }]
    : [],
};

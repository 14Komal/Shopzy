// Vercel runs these commands with frontend/ as its project root.
const origin = process.env.SHOPZY_API_ORIGIN?.trim().replace(/\/+$/, "");
if (
  origin &&
  (!origin.startsWith("https://") || new URL(origin).origin !== origin)
) {
  throw new Error("SHOPZY_API_ORIGIN must be an HTTPS origin without /api");
}
export const config = {
  framework: null,
  installCommand: "npm ci --include=dev",
  buildCommand: origin ? "npm run build" : "npm run build:preview",
  outputDirectory: "dist",
  rewrites: origin
    ? [{ source: "/api/:path*", destination: origin + "/api/:path*" }]
    : [],
};

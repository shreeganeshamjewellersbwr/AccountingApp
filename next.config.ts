import type { NextConfig } from "next";

const dev = process.env.NODE_ENV !== "production";

/**
 * Content Security Policy: the browser may only load code, styles, images and data from this
 * app itself. Next.js needs 'unsafe-inline' for its inline bootstrap scripts (a nonce would make
 * every page dynamic); the barcode scanner needs 'wasm-unsafe-eval' for its WebAssembly engine.
 * Item photos may come from a Vercel Blob store. Dev mode adds eval and the HMR websocket.
 * The print page may talk to the SGJ Tag Printer helper on the shop's own computer
 * (127.0.0.1:17777, plain http, so no upgrade-insecure-requests: every address here is https
 * or this computer anyway, and HSTS keeps the site itself on https).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https://*.public.blob.vercel-storage.com",
  "font-src 'self' data:",
  `connect-src 'self' http://127.0.0.1:17777${dev ? " ws: wss:" : ""}`,
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "frame-src 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  // never shown inside another site's frame (clickjacking)
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "same-origin" },
  // camera only for the barcode scanner on this site; nothing else
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(dev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // the tag printer setup file downloads instead of opening
      {
        source: "/bat_file",
        headers: [
          { key: "Content-Type", value: "application/octet-stream" },
          { key: "Content-Disposition", value: 'attachment; filename="SGJ-Tag-Printer-Setup.bat"' },
          { key: "Cache-Control", value: "no-store" },
        ],
      },
    ];
  },
  // /bat_file: the SGJ Tag Printer setup for the shop computer (only after logging in, like every page)
  async rewrites() {
    return [{ source: "/bat_file", destination: "/downloads/SGJ-Tag-Printer-Setup.bat" }];
  },
  cacheComponents: true,
  partialPrefetching: true,
  // PGlite (local dev database) ships WASM + data files; keep it out of the bundle.
  serverExternalPackages: ["@electric-sql/pglite"],
  experimental: {
    // Going back to a screen opened in the last 30 s shows it at once instead of asking the
    // server again. Saving anything (revalidatePath in every action) still refreshes it.
    staleTimes: { dynamic: 30 },
    serverActions: {
      // item photos are compressed in the browser (~1000px JPEG) but leave headroom
      bodySizeLimit: "4mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

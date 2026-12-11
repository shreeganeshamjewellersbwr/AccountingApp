import type { MetadataRoute } from "next";

/** lets the shop add the app to the phone's home screen */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Shree Ganesham Jewellers",
    short_name: "SGJ",
    description: "Silver jewellery stock, billing, barcodes and reports",
    lang: "en",
    start_url: "/",
    display: "standalone",
    background_color: "#10102a",
    theme_color: "#10102a",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}

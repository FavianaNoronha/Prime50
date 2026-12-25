import type { MetadataRoute } from "next";
import { BRAND } from "@/lib/catalog";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND, short_name: BRAND, start_url: "/dashboard", display: "standalone",
    background_color: "#F4F6F5", theme_color: "#0F6A5E",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

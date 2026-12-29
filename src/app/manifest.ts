import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ParentEase — School Safety & Care",
    short_name: "ParentEase",
    description:
      "Child custody handover, crèche care digests, and school pickup security.",
    start_url: "/",
    display: "standalone",
    background_color: "#2E1065",
    theme_color: "#3B0764",
    orientation: "portrait",
    icons: [
      {
        src: "/icons/icon-192x192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any maskable" as "any",
      },
      {
        src: "/icons/icon-512x512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any maskable" as "any",
      },
    ],
  };
}

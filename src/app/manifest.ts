import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ParentEase",
    short_name: "ParentEase",
    description:
      "Mobile school safety, custody tracking, crèche care, and parent pickup passes.",
    start_url: "/",
    display: "standalone",
    background_color: "#2E1065",
    theme_color: "#2E1065",
    orientation: "any",
    icons: [
      {
        src: "/ParentEase-logo.png",
        sizes: "any",
        type: "image/png",
      },
    ],
  };
}

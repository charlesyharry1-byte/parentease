import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "ParentEase",
    short_name: "ParentEase",
    description:
      "Mobile school safety, custody tracking, crèche care, and parent pickup passes.",
    start_url: "/",
    display: "standalone",
    background_color: "#F8F5FF",
    theme_color: "#3B0764",
    orientation: "portrait",
    icons: [
      {
        src: "/logo.png",
        sizes: "any",
        type: "image/png",
      },
    ],
  };
}

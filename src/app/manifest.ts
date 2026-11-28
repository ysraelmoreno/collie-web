import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Collie",
    short_name: "Collie",
    description:
      "One canvas where your coding agents, design and devices share the same context.",
    start_url: "/",
    display: "browser",
    background_color: "#15171C",
    theme_color: "#15171C",
    icons: [
      { src: "/icon.svg", type: "image/svg+xml", sizes: "any" },
      { src: "/apple-icon.png", type: "image/png", sizes: "180x180" },
    ],
  };
}

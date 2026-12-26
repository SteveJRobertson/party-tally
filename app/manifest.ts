import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Party Tally",
    short_name: "Party Tally",
    description: "Keep score together. Everyone joins from their own phone.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#14503f",
    theme_color: "#14503f",
    categories: ["games", "utilities"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

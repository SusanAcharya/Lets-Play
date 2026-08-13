import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Let's Play",
    short_name: "Let's Play",
    description: "Real-time two-player games, starting with River Crossing.",
    start_url: "/",
    display: "standalone",
    background_color: "#07343c",
    theme_color: "#07343c",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}

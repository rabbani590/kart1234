import type { MetadataRoute } from "next";

// Lets phones install Pakkinti Basket to the home screen like an app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pakkinti Basket · Groceries in 10 minutes",
    short_name: "Pakkinti Basket",
    description: "Fresh groceries and daily essentials delivered in minutes in Vuyyuru.",
    start_url: "/",
    display: "standalone",
    background_color: "#FFFFFF",
    theme_color: "#0E9F4F",
    orientation: "portrait",
    categories: ["shopping", "food"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Search", url: "/search" },
      { name: "Order again", url: "/order-again" },
      { name: "My orders", url: "/account/orders" },
    ],
  };
}

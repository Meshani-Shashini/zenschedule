import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "prompt",
      strategies: "generateSW",
      includeAssets: ["icon-192.png", "icon-512.png"],
      manifest: {
        name: "ZenSchedule",
        short_name: "ZenSchedule",
        description: "Offline schedule, health and finance planner",
        start_url: "./",
        scope: "./",
        display: "standalone",
        orientation: "portrait",
        background_color: "#0D0F12",
        theme_color: "#0D0F12",
        icons: [
          { src: "icon-192.png", sizes: "192x192", type: "image/png", purpose: "any maskable" },
          { src: "icon-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }
        ],
        shortcuts: [
          {
            name: "Add task",
            short_name: "Add",
            url: "./?add=1",
            icons: [{ src: "icon-192.png", sizes: "192x192", type: "image/png" }]
          }
        ]
      },
      workbox: {
        cacheId: "zenschedule-v4",
        cleanupOutdatedCaches: true,
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/privacy\.html$/, /^\/terms\.html$/],
        globPatterns: ["**/*.{js,css,html,ico,png,svg,woff,woff2}"]
      }
    })
  ],
  test: {
    environment: "node",
    include: ["src/**/*.test.js"],
    restoreMocks: true,
  },
});

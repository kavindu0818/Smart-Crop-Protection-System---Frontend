import { defineConfig } from "@lovable.dev/vite-tanstack-config";

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    server: { entry: "server" },
  },
  // Forward API and WebSocket calls to the Spring Boot backend (port 8080)
  // so the browser never makes cross-origin requests — no CORS issues.
  vite: {
    server: {
      port: 3000,
      proxy: {
        "/api": {
          target: "http://localhost:8080",
          changeOrigin: true,
          secure: false,
        },
        "/ws": {
          target: "http://localhost:8080",
          changeOrigin: true,
          secure: false,
          ws: true,
        },
      },
    },
  },
});

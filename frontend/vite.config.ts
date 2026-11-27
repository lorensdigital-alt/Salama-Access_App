import { defineConfig, loadEnv, type ProxyOptions } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const backendTarget = env.VITE_BACKEND_TARGET || "http://localhost:8080";

  // The browser sees same-origin /api and /ws requests. The backend should not
  // treat the tunnel origin as a cross-origin caller because Vite is the only
  // public entrypoint and JWT auth still applies to every proxied request.
  const dropForwardedOrigin: NonNullable<ProxyOptions["configure"]> = (proxy) => {
    const removeOrigin = (proxyReq: { removeHeader(name: string): void }) => {
      proxyReq.removeHeader("origin");
    };
    proxy.on("proxyReq", removeOrigin);
    proxy.on("proxyReqWs", removeOrigin);
  };

  return {
    plugins: [react(), tailwindcss()],
    build: {
      rollupOptions: {
        output: {
          manualChunks: {
            react: ["react", "react-dom", "react-router-dom"],
            charts: ["recharts"],
            maps: ["leaflet"],
          },
        },
      },
    },
    server: {
      allowedHosts: true,
      port: 5173,
      proxy: {
        "/api": {
          target: backendTarget,
          changeOrigin: true,
          configure: dropForwardedOrigin,
        },
        "/ws": {
          target: backendTarget,
          changeOrigin: true,
          ws: true,
          configure: dropForwardedOrigin,
        },
      },
    },
  };
});

import { defineConfig } from "vite";
import { fileURLToPath } from "node:url";
const local = (s) => fileURLToPath(new URL(s, import.meta.url));
export default defineConfig({
  root: local("./"),
  resolve: {
    alias: {
      "@": local("../../src"),
      "next/navigation": local("./navigation.ts"),
      "next/link": local("./link.tsx"),
    },
  },
  esbuild: { jsx: "automatic" },
  server: { host: "127.0.0.1", port: 5174, strictPort: true },
});

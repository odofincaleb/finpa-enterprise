import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Built for hosting at https://finpa-business.fideantech.com/portal/
export default defineConfig({
  plugins: [react()],
  base: "/portal/",
  build: {
    outDir: "dist",
    sourcemap: false,
  },
  server: {
    port: 5173,
  },
});

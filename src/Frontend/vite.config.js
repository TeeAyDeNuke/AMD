import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

// Giai doan chuyen doi: ban Vue chay o /app/, giao dien cu van o / cho toi khi cac trang Vue xong.
// Khi chuyen han sang Vue: doi base thanh "/" (va sua Program.cs + Dockerfile theo ghi chu o do).
export default defineConfig({
  base: "/app/",
  plugins: [vue()],
  server: {
    port: 5173,
    // Chay `npm run dev` trong khi Gateway chay o localhost:9999 (Visual Studio hoac docker compose)
    proxy: { "/gateway": "http://localhost:9999" }
  },
  build: { outDir: "dist", emptyOutDir: true }
});

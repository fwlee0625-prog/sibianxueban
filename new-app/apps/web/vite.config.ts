import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  // changeOrigin 保持 false：代理不重写 Host，服务端同源校验才能在任意开发端口下通过。
  server: { host: "0.0.0.0", proxy: { "/api": { target: "http://127.0.0.1:8787", changeOrigin: false } } },
});

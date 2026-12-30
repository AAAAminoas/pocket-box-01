import { defineConfig } from "vite";

export default defineConfig({
  base: "/pocket-box-01/",
  build: {
    outDir: "dist",
    assetsDir: "assets",
    rollupOptions: {
      output: {
        // Stable asset filenames prevent iOS WeChat's cached index.html from 404-ing on deleted hashes after deploys!
        entryFileNames: "assets/app.js",
        chunkFileNames: "assets/[name].js",
        assetFileNames: "assets/app.[ext]",
      },
    },
  },
});

import react from "@vitejs/plugin-react";
import vue from "@vitejs/plugin-vue";
import { defineConfig } from "vite";

const playgroundDir = decodeURIComponent(new URL(".", import.meta.url).pathname);
const rootSrc = decodeURIComponent(new URL("../src/", import.meta.url).pathname);

export default defineConfig({
  root: playgroundDir,
  plugins: [react(), vue()],
  resolve: {
    alias: [
      { find: "threejs-canvas-lite/react", replacement: `${rootSrc}adapters/react.tsx` },
      { find: "threejs-canvas-lite/vue", replacement: `${rootSrc}adapters/vue.ts` },
      { find: "threejs-canvas-lite/angular", replacement: `${rootSrc}adapters/angular.ts` },
      { find: "threejs-canvas-lite/ktx2", replacement: `${rootSrc}plugins/ktx2.ts` },
      { find: "threejs-canvas-lite/models", replacement: `${rootSrc}plugins/models.ts` },
      { find: "threejs-canvas-lite", replacement: `${rootSrc}index.ts` },
    ],
  },
  build: {
    outDir: `${playgroundDir}dist`,
    emptyOutDir: true,
    target: "es2022",
  },
});

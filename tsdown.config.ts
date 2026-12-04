import { defineConfig } from "tsdown";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    "adapters/react": "src/adapters/react.tsx",
    "adapters/vue": "src/adapters/vue.ts",
    "adapters/angular": "src/adapters/angular.ts",
    "plugins/ktx2": "src/plugins/ktx2.ts",
    "plugins/models": "src/plugins/models.ts",
  },
  format: ["esm", "cjs"],
  fixedExtension: true,
  dts: true,
  clean: true,
  sourcemap: true,
  treeshake: true,
  external: [/^three($|\/)/, "react", "react/jsx-runtime", "vue", "@angular/core"],
  plugins: [
    {
      name: "inline-oxc-decorate",
      resolveId(id) {
        if (id === "@oxc-project/runtime/helpers/decorate") {
          return "\0oxc-decorate";
        }
        return null;
      },
      load(id) {
        if (id === "\0oxc-decorate") {
          return `export default function _decorate(decorators, target, key, desc) {
  var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
  for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
  return c > 3 && r && Object.defineProperty(target, key, r), r;
}`;
        }
        return null;
      },
    },
  ],
});

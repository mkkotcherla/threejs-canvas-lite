import * as THREE from "three";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";
import type { StagePlugin } from "../core/plugin.js";
import type { LoadedTextureEntry } from "../core/types.js";

export interface Ktx2PluginOptions {
  /**
   * Path to the Basis Universal transcoder files (`basis_transcoder.js` & `basis_transcoder.wasm`).
   */
  transcoderPath?: string;
}

const DEFAULT_TRANSCODER_PATH = "https://unpkg.com/three@0.174.0/examples/jsm/libs/basis/";

/**
 * Optional plugin adding GPU-compressed `.ktx2` texture support via Three.js `KTX2Loader`.
 * Auto-detects WebGL renderer support on mount and disposes transcoder workers on `stage.destroy()`.
 */
export function ktx2Plugin(options: Ktx2PluginOptions = {}): StagePlugin {
  return {
    name: "threejs-canvas-lite:ktx2",
    install(ctx) {
      let loader: KTX2Loader | null = null;

      const ensureLoader = (): KTX2Loader => {
        if (!loader) {
          loader = new KTX2Loader();
          loader.setTranscoderPath(options.transcoderPath ?? DEFAULT_TRANSCODER_PATH);
          const renderer = ctx.getRenderer();
          if (renderer) {
            loader.detectSupport(renderer);
          }
        }
        return loader;
      };

      const offMount = ctx.onMount((renderer) => {
        ensureLoader().detectSupport(renderer);
      });

      const unregister = ctx.assets.registerLoader([".ktx2"], async (url, loadOpts) => {
        const ktx2 = ensureLoader();
        const texture = await ktx2.loadAsync(url);
        texture.colorSpace = loadOpts.isDepth ? THREE.NoColorSpace : THREE.SRGBColorSpace;
        texture.needsUpdate = true;

        const img = texture.image as { width?: number; height?: number } | undefined;
        const entry: LoadedTextureEntry = {
          texture,
          width: img?.width ?? 1,
          height: img?.height ?? 1,
          isVideo: false,
          dispose: () => texture.dispose(),
        };
        return entry;
      });

      return () => {
        offMount();
        unregister();
        if (loader) {
          loader.dispose();
          loader = null;
        }
      };
    },
  };
}

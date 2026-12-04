import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { AssetCache, ImageStage, type StagePlugin } from "../src/index.js";
import { ktx2Plugin } from "../src/plugins/ktx2.js";
import { computeModelFitTransform, modelsPlugin } from "../src/plugins/models.js";

describe("stage.use() plugin lifecycle & teardown", () => {
  it("installs plugins once by name and executes teardown callbacks inside stage.destroy()", () => {
    const installSpy = vi.fn();
    const teardownSpy = vi.fn();

    const customPlugin: StagePlugin = {
      name: "test:custom",
      install(ctx) {
        installSpy(ctx.stage);
        return teardownSpy;
      },
    };

    const stage = new ImageStage();
    stage.use(customPlugin).use(customPlugin); // duplicate name should be ignored

    expect(installSpy).toHaveBeenCalledTimes(1);
    expect(teardownSpy).not.toHaveBeenCalled();

    stage.destroy();
    expect(teardownSpy).toHaveBeenCalledTimes(1);
  });

  it("throws a clear error if stage.addModel is called before modelsPlugin() is installed", () => {
    const stage = new ImageStage();
    const fakeEl = {} as HTMLElement;
    expect(() => stage.addModel(fakeEl, { source: "/shoe.glb" })).toThrow(/modelsPlugin/);
  });
});

describe("AssetCache .ktx2 extension delegation", () => {
  it("delegates .ktx2 URLs (with query params) to the registered plugin loader and ref-counts disposal", async () => {
    const defaultLoader = vi.fn();
    const disposeSpy = vi.fn();
    const ktx2Loader = vi.fn(async () => {
      const tex = new THREE.Texture();
      return {
        texture: tex,
        width: 512,
        height: 512,
        isVideo: false,
        dispose: disposeSpy,
      };
    });

    const cache = new AssetCache(defaultLoader);
    const unregister = cache.registerLoader([".ktx2"], ktx2Loader);

    expect(cache.hasExtensionLoader(".ktx2")).toBe(true);

    const url = "https://cdn.example.com/hero.ktx2?v=2";
    const [a, b] = await Promise.all([cache.acquire(url), cache.acquire(url)]);

    expect(defaultLoader).not.toHaveBeenCalled();
    expect(ktx2Loader).toHaveBeenCalledTimes(1);
    expect(a.texture).toBe(b.texture);
    expect(cache.getRefCount(url)).toBe(2);

    cache.release(url);
    expect(disposeSpy).not.toHaveBeenCalled();

    cache.release(url);
    expect(disposeSpy).toHaveBeenCalledTimes(1);
    expect(cache.size).toBe(0);

    unregister();
    expect(cache.hasExtensionLoader(".ktx2")).toBe(false);
  });
});

describe("computeModelFitTransform (.glb Box3 auto-fit math)", () => {
  it("scales a centered bounding box uniformly to fit target DOM dimensions with padding", () => {
    const fit = computeModelFitTransform([2, 4, 2], [0, 0, 0], 400, 300, 0.8);
    // min(400, 300) * 0.8 = 240; maxDim = 4 -> scale = 60
    expect(fit.scale).toBeCloseTo(60);
    expect(fit.offset[0]).toBeCloseTo(0);
    expect(fit.offset[1]).toBeCloseTo(0);
    expect(fit.offset[2]).toBeCloseTo(0);
  });

  it("centers an off-center bounding box around the origin after scaling", () => {
    const fit = computeModelFitTransform([2, 2, 2], [1, -0.5, 0.25], 200, 200, 0.5);
    // min(200, 200) * 0.5 = 100; maxDim = 2 -> scale = 50
    expect(fit.scale).toBeCloseTo(50);
    expect(fit.offset[0]).toBeCloseTo(-50);
    expect(fit.offset[1]).toBeCloseTo(25);
    expect(fit.offset[2]).toBeCloseTo(-12.5);
  });

  it("returns safe identity transform for degenerate bounds", () => {
    expect(computeModelFitTransform([0, 0, 0], [0, 0, 0], 400, 300)).toEqual({
      scale: 1,
      offset: [0, 0, 0],
    });
  });
});

describe("SSR import safety for ./ktx2 and ./models plugins", () => {
  it("imports, installs, and destroys ktx2Plugin and modelsPlugin cleanly in Node", () => {
    expect(typeof window).toBe("undefined");
    expect(typeof document).toBe("undefined");

    const stage = new ImageStage();
    expect(() => stage.use(ktx2Plugin()).use(modelsPlugin())).not.toThrow();
    expect(stage.assets.hasExtensionLoader(".ktx2")).toBe(true);
    expect(stage.assets.hasExtensionLoader(".glb")).toBe(true);
    expect(stage.assets.hasExtensionLoader(".gltf")).toBe(true);

    stage.destroy();
    expect(stage.assets.hasExtensionLoader(".ktx2")).toBe(false);
    expect(stage.assets.hasExtensionLoader(".glb")).toBe(false);
    expect(stage.assets.hasExtensionLoader(".gltf")).toBe(false);
  });
});

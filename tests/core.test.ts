import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import {
  ImageStage,
  TextureCache,
  animateTo,
  computeFitUVScaleOffset,
  computeScrollSegment,
  createUniformAccessor,
  isVideoUrl,
} from "../src/index.js";

describe("SSR safety in Node", () => {
  it("imports core and all framework adapters safely without browser globals", async () => {
    expect(typeof window).toBe("undefined");
    expect(typeof document).toBe("undefined");

    const core = await import("../src/index.js");
    const reactAdapter = await import("../src/adapters/react.js");
    const vueAdapter = await import("../src/adapters/vue.js");
    const angularAdapter = await import("../src/adapters/angular.js");

    expect(core.ImageStage).toBeTypeOf("function");
    expect(reactAdapter.ImageStageProvider).toBeTypeOf("function");
    expect(vueAdapter.ImageStageProvider).toBeDefined();
    expect(angularAdapter.ImagePlane3dComponent).toBeTypeOf("function");

    const stage = new ImageStage();
    expect(() => stage.mount()).not.toThrow();
    expect(stage.isMounted).toBe(false);
    expect(stage.getMemoryInfo()).toEqual({ geometries: 0, textures: 0, programs: 0 });
    expect(() => stage.destroy()).not.toThrow();
  });
});

describe("computeFitUVScaleOffset (cover & contain math)", () => {
  it("crops vertically in cover mode when plane is wider than media", () => {
    const res = computeFitUVScaleOffset(200, 100, 100, 100, "cover");
    expect(res.scale[0]).toBeCloseTo(1);
    expect(res.scale[1]).toBeCloseTo(0.5);
    expect(res.offset[0]).toBeCloseTo(0);
    expect(res.offset[1]).toBeCloseTo(0.25);
  });

  it("crops horizontally in cover mode when plane is taller than media", () => {
    const res = computeFitUVScaleOffset(100, 200, 100, 100, "cover");
    expect(res.scale[0]).toBeCloseTo(0.5);
    expect(res.scale[1]).toBeCloseTo(1);
    expect(res.offset[0]).toBeCloseTo(0.25);
    expect(res.offset[1]).toBeCloseTo(0);
  });

  it("pillarboxes in contain mode when plane is wider than media", () => {
    const res = computeFitUVScaleOffset(200, 100, 100, 100, "contain");
    expect(res.scale[0]).toBeCloseTo(2);
    expect(res.scale[1]).toBeCloseTo(1);
    expect(res.offset[0]).toBeCloseTo(-0.5);
    expect(res.offset[1]).toBeCloseTo(0);
  });

  it("letterboxes in contain mode when plane is taller than media", () => {
    const res = computeFitUVScaleOffset(100, 200, 100, 100, "contain");
    expect(res.scale[0]).toBeCloseTo(1);
    expect(res.scale[1]).toBeCloseTo(2);
    expect(res.offset[0]).toBeCloseTo(0);
    expect(res.offset[1]).toBeCloseTo(-0.5);
  });

  it("returns identity for degenerate dimensions", () => {
    expect(computeFitUVScaleOffset(0, 100, 100, 100, "cover")).toEqual({
      scale: [1, 1],
      offset: [0, 0],
    });
  });
});

describe("computeScrollSegment", () => {
  it("maps 3 images across [0..1] progress", () => {
    expect(computeScrollSegment(0, 3)).toEqual({
      currentIndex: 0,
      nextIndex: 1,
      localProgress: 0,
    });
    expect(computeScrollSegment(0.25, 3)).toEqual({
      currentIndex: 0,
      nextIndex: 1,
      localProgress: 0.5,
    });
    expect(computeScrollSegment(0.5, 3)).toEqual({
      currentIndex: 1,
      nextIndex: 2,
      localProgress: 0,
    });
    expect(computeScrollSegment(0.75, 3)).toEqual({
      currentIndex: 1,
      nextIndex: 2,
      localProgress: 0.5,
    });
    expect(computeScrollSegment(1, 3)).toEqual({
      currentIndex: 1,
      nextIndex: 2,
      localProgress: 1,
    });
  });

  it("clamps out-of-range progress and handles single image", () => {
    expect(computeScrollSegment(-0.5, 4)).toEqual({
      currentIndex: 0,
      nextIndex: 1,
      localProgress: 0,
    });
    expect(computeScrollSegment(1.8, 4)).toEqual({
      currentIndex: 2,
      nextIndex: 3,
      localProgress: 1,
    });
    expect(computeScrollSegment(0.5, 1)).toEqual({
      currentIndex: 0,
      nextIndex: 0,
      localProgress: 0,
    });
  });
});

describe("TextureCache reference counting and deduplication", () => {
  it("deduplicates concurrent loads and only disposes when refCount hits 0", async () => {
    const disposeSpy = vi.fn();
    const loader = vi.fn(async () => {
      const tex = new THREE.Texture();
      tex.dispose = disposeSpy;
      return { texture: tex, width: 640, height: 480, isVideo: false };
    });

    const cache = new TextureCache(loader);

    const [a, b] = await Promise.all([
      cache.acquire("https://example.com/photo.webp"),
      cache.acquire("https://example.com/photo.webp"),
    ]);

    expect(loader).toHaveBeenCalledTimes(1);
    expect(a.texture).toBe(b.texture);
    expect(cache.getRefCount("https://example.com/photo.webp")).toBe(2);
    expect(cache.size).toBe(1);

    cache.release("https://example.com/photo.webp");
    expect(cache.getRefCount("https://example.com/photo.webp")).toBe(1);
    expect(disposeSpy).not.toHaveBeenCalled();

    cache.release("https://example.com/photo.webp");
    expect(cache.getRefCount("https://example.com/photo.webp")).toBe(0);
    expect(cache.size).toBe(0);
    expect(disposeSpy).toHaveBeenCalledTimes(1);
  });

  it("detects video formats correctly", () => {
    expect(isVideoUrl("/clip.mp4")).toBe(true);
    expect(isVideoUrl("/clip.webm?v=1")).toBe(true);
    expect(isVideoUrl("/image.webp")).toBe(false);
  });
});

describe("Animator & uniform accessor", () => {
  it("animates values immediately in Node (no RAF) and supports uniform accessors", async () => {
    const uniform = { value: 0 };
    const accessor = createUniformAccessor(uniform);
    const handle = animateTo(accessor, { value: 1 }, { duration: 0.3, easing: "easeOutCubic" });
    await handle.finished;
    expect(uniform.value).toBe(1);
  });
});

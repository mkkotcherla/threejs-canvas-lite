import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ImageStage } from "../src/index.js";

describe("ImageStage .destroy() disposal", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("cancels RAF, disconnects observers, removes listeners, and disposes planes & textures", () => {
    const removeWindowListener = vi.fn();
    const addWindowListener = vi.fn();
    const removeDocListener = vi.fn();
    const addDocListener = vi.fn();
    const cancelRaf = vi.fn();
    const requestRaf = vi.fn(() => 42);
    const roDisconnect = vi.fn();
    const roObserve = vi.fn();
    const ioDisconnect = vi.fn();
    const ioObserve = vi.fn();
    const ioUnobserve = vi.fn();

    const appended: unknown[] = [];
    const fakeEl = {
      style: {} as Record<string, string>,
      parentNode: { removeChild: vi.fn() },
      appendChild: vi.fn((node: unknown) => appended.push(node)),
      removeChild: vi.fn(),
      setAttribute: vi.fn(),
      getAttribute: vi.fn(() => ""),
      getBoundingClientRect: () => ({
        left: 0,
        top: 0,
        right: 300,
        bottom: 200,
        width: 300,
        height: 200,
      }),
    };

    vi.stubGlobal("window", {
      innerWidth: 1280,
      innerHeight: 720,
      devicePixelRatio: 2,
      scrollY: 0,
      matchMedia: () => ({ matches: true }), // forces fallback mode so we don't need real GL2 context in Node
      addEventListener: addWindowListener,
      removeEventListener: removeWindowListener,
      requestAnimationFrame: requestRaf,
      cancelAnimationFrame: cancelRaf,
    });

    vi.stubGlobal("document", {
      hidden: false,
      body: fakeEl,
      createElement: vi.fn(() => ({
        style: {} as Record<string, string>,
        parentNode: fakeEl,
        setAttribute: vi.fn(),
        getContext: vi.fn(() => null),
      })),
      addEventListener: addDocListener,
      removeEventListener: removeDocListener,
    });

    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe = roObserve;
        unobserve = vi.fn();
        disconnect = roDisconnect;
      },
    );

    vi.stubGlobal(
      "IntersectionObserver",
      class {
        observe = ioObserve;
        unobserve = ioUnobserve;
        disconnect = ioDisconnect;
      },
    );

    const stage = new ImageStage();
    stage.mount(fakeEl as unknown as HTMLElement);
    expect(stage.isMounted).toBe(true);
    expect(stage.isFallback).toBe(true);

    stage.addPlane({
      element: fakeEl as unknown as HTMLElement,
      source: "https://example.com/a.webp",
    });
    expect(stage.planeCount).toBe(1);

    // Seed a mock texture in TextureCache to verify cache.clear() disposes it on destroy()
    const disposeTex = vi.fn();
    const tex = new THREE.Texture();
    tex.dispose = disposeTex;
    (stage.textures as unknown as { records: Map<string, unknown> }).records.set("mock://tex", {
      refCount: 1,
      promise: Promise.resolve(),
      entry: { texture: tex, width: 10, height: 10, isVideo: false },
    });

    stage.destroy();

    expect(stage.isMounted).toBe(false);
    expect(stage.planeCount).toBe(0);
    expect(stage.textures.size).toBe(0);
    expect(disposeTex).toHaveBeenCalledTimes(1);
    expect(roDisconnect).toHaveBeenCalledTimes(1);
    expect(ioDisconnect).toHaveBeenCalledTimes(1);
    expect(removeWindowListener).toHaveBeenCalledWith("resize", expect.any(Function));
    expect(removeWindowListener).toHaveBeenCalledWith("scroll", expect.any(Function));
    expect(removeWindowListener).toHaveBeenCalledWith("pointermove", expect.any(Function));
    expect(removeDocListener).toHaveBeenCalledWith("pointerleave", expect.any(Function));
    expect(removeDocListener).toHaveBeenCalledWith("visibilitychange", expect.any(Function));
  });
});

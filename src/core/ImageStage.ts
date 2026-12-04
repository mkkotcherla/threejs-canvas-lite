import * as THREE from "three";
import { ImagePlane, type StageContext } from "./ImagePlane.js";
import { ScrollSequence } from "./ScrollSequence.js";
import { TextureCache } from "./TextureCache.js";
import { clamp, damp } from "./math.js";
import type {
  ImagePlaneOptions,
  ImageStageOptions,
  MemoryInfo,
  ScrollSequenceOptions,
} from "./types.js";

function isBrowser(): boolean {
  return typeof window !== "undefined" && typeof document !== "undefined";
}

function supportsWebGL2(): boolean {
  if (!isBrowser()) return false;
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2");
    return gl !== null;
  } catch {
    return false;
  }
}

function prefersReducedMotion(): boolean {
  if (!isBrowser() || typeof window.matchMedia !== "function") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Single Shared WebGL Canvas + DOM Rect Sync Engine.
 * 100% SSR-safe: lazily initializes WebGL on `.mount(container)` and falls back to `<img>`
 * if WebGL2 is unavailable or `prefers-reduced-motion: reduce` is enabled.
 */
export class ImageStage {
  readonly textures = new TextureCache();

  private readonly options: Required<ImageStageOptions>;
  private container: HTMLElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private renderer: THREE.WebGLRenderer | null = null;
  private scene: THREE.Scene | null = null;
  private camera: THREE.PerspectiveCamera | null = null;

  private readonly planes = new Set<ImagePlane>();
  private readonly elementToPlane = new Map<Element, ImagePlane>();
  private readonly sequences = new Set<ScrollSequence>();

  private resizeObserver: ResizeObserver | null = null;
  private intersectionObserver: IntersectionObserver | null = null;

  private rafId: number | null = null;
  private lastTime = 0;
  private elapsed = 0;
  private viewportWidth = 1;
  private viewportHeight = 1;
  private lastScrollY = 0;
  private scrollVelocity = 0;
  private pointerX = -9999;
  private pointerY = -9999;
  private pointerInside = false;

  private mounted = false;
  private destroyed = false;
  private fallbackMode = false;

  constructor(options: ImageStageOptions = {}) {
    this.options = {
      dpr: options.dpr ?? [1, 2],
      antialias: options.antialias ?? true,
      alpha: options.alpha ?? true,
      powerPreference: options.powerPreference ?? "high-performance",
      respectReducedMotion: options.respectReducedMotion ?? true,
    };
  }

  get isMounted(): boolean {
    return this.mounted;
  }

  get isFallback(): boolean {
    return this.fallbackMode;
  }

  get planeCount(): number {
    return this.planes.size;
  }

  getMemoryInfo(): MemoryInfo {
    if (!this.renderer) {
      return { geometries: 0, textures: 0, programs: 0 };
    }
    const { geometries, textures } = this.renderer.info.memory;
    const programs = this.renderer.info.programs?.length ?? 0;
    return { geometries, textures, programs };
  }

  mount(container?: HTMLElement): this {
    if (this.mounted || !isBrowser()) return this;
    this.destroyed = false;
    this.mounted = true;
    this.container = container ?? document.body;

    const reducedMotion = this.options.respectReducedMotion && prefersReducedMotion();
    this.fallbackMode = reducedMotion || !supportsWebGL2();

    this.viewportWidth = window.innerWidth || 1;
    this.viewportHeight = window.innerHeight || 1;
    this.lastScrollY = window.scrollY || 0;

    if (!this.fallbackMode) {
      const canvas = document.createElement("canvas");
      canvas.style.position = "fixed";
      canvas.style.inset = "0";
      canvas.style.width = "100vw";
      canvas.style.height = "100vh";
      canvas.style.pointerEvents = "none";
      canvas.style.zIndex = "1";
      canvas.setAttribute("aria-hidden", "true");
      this.container.appendChild(canvas);
      this.canvas = canvas;

      this.renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: this.options.alpha,
        antialias: this.options.antialias,
        powerPreference: this.options.powerPreference,
      });
      const [minDpr, maxDpr] = this.options.dpr;
      this.renderer.setPixelRatio(clamp(window.devicePixelRatio || 1, minDpr, maxDpr));
      this.renderer.setSize(this.viewportWidth, this.viewportHeight, false);
      this.renderer.setClearColor(0x000000, 0);

      this.scene = new THREE.Scene();
      this.camera = new THREE.PerspectiveCamera(
        45,
        this.viewportWidth / this.viewportHeight,
        0.1,
        5000,
      );
      this.updateCameraProjection();
    }

    this.setupObserversAndListeners();
    this.startLoop();
    return this;
  }

  private getStageContext(): StageContext {
    return {
      scene: this.scene,
      textures: this.textures,
      fallbackMode: this.fallbackMode,
      viewportWidth: this.viewportWidth,
      viewportHeight: this.viewportHeight,
      requestRender: () => this.ensureLoopRunning(),
    };
  }

  addPlane(options: ImagePlaneOptions): ImagePlane {
    if (!this.mounted && isBrowser()) {
      this.mount();
    }
    const plane = new ImagePlane(this.getStageContext(), options);
    this.planes.add(plane);
    this.elementToPlane.set(options.element, plane);
    this.intersectionObserver?.observe(options.element);
    this.resizeObserver?.observe(options.element);
    this.ensureLoopRunning();
    return plane;
  }

  removePlane(plane: ImagePlane): void {
    if (!this.planes.has(plane)) return;
    this.intersectionObserver?.unobserve(plane.element);
    this.resizeObserver?.unobserve(plane.element);
    this.elementToPlane.delete(plane.element);
    this.planes.delete(plane);
    plane.dispose();
  }

  addScrollSequence(options: ScrollSequenceOptions): ScrollSequence {
    if (!this.mounted && isBrowser()) {
      this.mount();
    }
    const seq = new ScrollSequence(this, options);
    this.sequences.add(seq);
    return seq;
  }

  removeScrollSequence(sequence: ScrollSequence): void {
    if (!this.sequences.has(sequence)) return;
    this.sequences.delete(sequence);
    sequence.destroy();
  }

  private updateCameraProjection(): void {
    if (!this.camera) return;
    const fovRad = (this.camera.fov * Math.PI) / 180;
    const distance = this.viewportHeight / (2 * Math.tan(fovRad / 2));
    this.camera.aspect = this.viewportWidth / Math.max(this.viewportHeight, 1);
    this.camera.position.set(0, 0, distance);
    this.camera.updateProjectionMatrix();
  }

  private readonly handleResize = (): void => {
    if (!isBrowser() || this.destroyed) return;
    this.viewportWidth = window.innerWidth || 1;
    this.viewportHeight = window.innerHeight || 1;
    if (this.renderer) {
      const [minDpr, maxDpr] = this.options.dpr;
      this.renderer.setPixelRatio(clamp(window.devicePixelRatio || 1, minDpr, maxDpr));
      this.renderer.setSize(this.viewportWidth, this.viewportHeight, false);
    }
    this.updateCameraProjection();
    this.ensureLoopRunning();
  };

  private readonly handleScroll = (): void => {
    if (!isBrowser() || this.destroyed) return;
    const y = window.scrollY || 0;
    const delta = y - this.lastScrollY;
    this.lastScrollY = y;
    this.scrollVelocity = clamp(this.scrollVelocity + delta * 0.35, -60, 60);
    for (const seq of this.sequences) {
      seq.syncTrackScroll();
    }
    this.ensureLoopRunning();
  };

  private readonly handlePointerMove = (e: PointerEvent): void => {
    this.pointerX = e.clientX;
    this.pointerY = e.clientY;
    this.pointerInside = true;
    for (const plane of this.planes) {
      plane.handlePointer(this.pointerX, this.pointerY, true);
    }
  };

  private readonly handlePointerLeave = (): void => {
    this.pointerInside = false;
    for (const plane of this.planes) {
      plane.handlePointer(-9999, -9999, false);
    }
  };

  private readonly handleVisibilityChange = (): void => {
    if (!isBrowser() || this.destroyed) return;
    if (document.hidden) {
      this.stopLoop();
    } else {
      this.ensureLoopRunning();
    }
  };

  private setupObserversAndListeners(): void {
    if (!isBrowser()) return;

    window.addEventListener("resize", this.handleResize, { passive: true });
    window.addEventListener("scroll", this.handleScroll, { passive: true });
    window.addEventListener("pointermove", this.handlePointerMove, { passive: true });
    document.addEventListener("pointerleave", this.handlePointerLeave, { passive: true });
    document.addEventListener("visibilitychange", this.handleVisibilityChange);

    if (typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => {
        this.handleResize();
      });
      if (this.container) {
        this.resizeObserver.observe(this.container);
      }
    }

    if (typeof IntersectionObserver !== "undefined") {
      this.intersectionObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            const plane = this.elementToPlane.get(entry.target);
            if (plane) {
              plane.isIntersecting = entry.isIntersecting;
            }
          }
          if (this.hasVisiblePlanes()) {
            this.ensureLoopRunning();
          }
        },
        { rootMargin: "120px 0px" },
      );
    }
  }

  private hasVisiblePlanes(): boolean {
    if (this.planes.size === 0) return false;
    for (const plane of this.planes) {
      if (plane.isIntersecting) return true;
    }
    return false;
  }

  private ensureLoopRunning(): void {
    if (this.destroyed || this.fallbackMode || this.rafId !== null) return;
    if (!isBrowser() || document.hidden) return;
    this.startLoop();
  }

  private startLoop(): void {
    if (this.destroyed || this.fallbackMode || !isBrowser()) return;
    if (this.rafId !== null) return;
    this.lastTime = performance.now();
    this.rafId = window.requestAnimationFrame(this.tick);
  }

  private stopLoop(): void {
    if (this.rafId !== null && isBrowser()) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  private readonly tick = (now: number): void => {
    this.rafId = null;
    if (this.destroyed || !this.renderer || !this.scene || !this.camera) return;
    if (isBrowser() && document.hidden) return;

    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;
    this.elapsed += dt;

    // Decay scroll velocity smoothly back to 0
    this.scrollVelocity = damp(this.scrollVelocity, 0, 8, dt);
    if (Math.abs(this.scrollVelocity) < 0.01) {
      this.scrollVelocity = 0;
    }

    for (const plane of this.planes) {
      if (this.pointerInside) {
        plane.handlePointer(this.pointerX, this.pointerY, true);
      }
      plane.syncAndUpdate(this.elapsed, dt, this.scrollVelocity);
    }

    this.renderer.render(this.scene, this.camera);

    // Pause RAF automatically when all planes are offscreen
    if (this.hasVisiblePlanes()) {
      this.rafId = window.requestAnimationFrame(this.tick);
    }
  };

  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.mounted = false;

    this.stopLoop();

    if (isBrowser()) {
      window.removeEventListener("resize", this.handleResize);
      window.removeEventListener("scroll", this.handleScroll);
      window.removeEventListener("pointermove", this.handlePointerMove);
      document.removeEventListener("pointerleave", this.handlePointerLeave);
      document.removeEventListener("visibilitychange", this.handleVisibilityChange);
    }

    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    this.intersectionObserver?.disconnect();
    this.intersectionObserver = null;

    for (const seq of [...this.sequences]) {
      seq.destroy();
    }
    this.sequences.clear();

    for (const plane of [...this.planes]) {
      plane.dispose();
    }
    this.planes.clear();
    this.elementToPlane.clear();

    this.textures.clear();

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }

    if (this.canvas?.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
    this.canvas = null;
    this.scene = null;
    this.camera = null;
    this.container = null;
  }
}

import type { ImagePlane } from "./ImagePlane.js";
import type { ImageStage } from "./ImageStage.js";
import { normalizeMediaSource } from "./TextureCache.js";
import { clamp, computeScrollSegment } from "./math.js";
import type { MediaSource, ScrollSequenceOptions, ScrollSequenceUpdateOptions } from "./types.js";

/**
 * Multi-image scroll transition controller interpolating `uTexture` -> `uNextTexture`
 * across GPU transition modes (`dissolve`, `wipe`, `zoom`, `wave`).
 */
export class ScrollSequence {
  readonly plane: ImagePlane;

  private readonly stage: ImageStage;
  private images: MediaSource[];
  private trackElement?: HTMLElement;
  private progress: number;
  private preloadedUrls: string[] = [];
  private disposed = false;

  constructor(stage: ImageStage, options: ScrollSequenceOptions) {
    this.stage = stage;
    this.images = options.images;
    this.trackElement = options.trackElement;
    this.progress = clamp(options.progress ?? 0, 0, 1);

    const seg = computeScrollSegment(this.progress, this.images.length);
    const primary = this.images[seg.currentIndex] ?? "";
    const next = this.images[seg.nextIndex];

    this.plane = stage.addPlane({
      element: options.element,
      source: primary,
      nextSource: next,
      fit: options.fit ?? "cover",
      effect: options.effect ?? "none",
      borderRadius: options.borderRadius ?? 0,
      progress: seg.localProgress,
      transition: options.transition ?? "dissolve",
      onLoad: options.onLoad,
      onHoverChange: options.onHoverChange,
    });

    this.preloadAll();
    if (this.trackElement) {
      this.syncTrackScroll();
    }
  }

  private preloadAll(): void {
    if (this.stage.isFallback) return;
    for (const img of this.images) {
      const { color } = normalizeMediaSource(img);
      if (color && !this.preloadedUrls.includes(color)) {
        this.preloadedUrls.push(color);
        void this.stage.textures.acquire(color).catch(() => {});
      }
    }
  }

  private releasePreloaded(): void {
    for (const url of this.preloadedUrls) {
      this.stage.textures.release(url);
    }
    this.preloadedUrls = [];
  }

  setProgress(progress: number): void {
    if (this.disposed) return;
    this.progress = clamp(progress, 0, 1);
    const seg = computeScrollSegment(this.progress, this.images.length);
    const current = this.images[seg.currentIndex];
    const next = this.images[seg.nextIndex];

    if (current !== undefined) {
      this.plane.update({
        source: current,
        nextSource: next,
        progress: seg.localProgress,
      });
    }
  }

  syncTrackScroll(): void {
    if (this.disposed || !this.trackElement || typeof window === "undefined") return;
    const rect = this.trackElement.getBoundingClientRect();
    const scrollable = Math.max(rect.height - window.innerHeight, 1);
    const p = clamp(-rect.top / scrollable, 0, 1);
    this.setProgress(p);
  }

  update(options: ScrollSequenceUpdateOptions): void {
    if (this.disposed) return;
    if (options.trackElement !== undefined) {
      this.trackElement = options.trackElement;
    }
    if (options.images !== undefined) {
      this.releasePreloaded();
      this.images = options.images;
      this.preloadAll();
    }
    this.plane.update({
      fit: options.fit,
      effect: options.effect,
      borderRadius: options.borderRadius,
      transition: options.transition,
      onLoad: options.onLoad,
      onHoverChange: options.onHoverChange,
    });
    if (options.progress !== undefined) {
      this.setProgress(options.progress);
    } else if (this.trackElement) {
      this.syncTrackScroll();
    }
  }

  destroy(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.releasePreloaded();
    this.stage.removePlane(this.plane);
  }
}

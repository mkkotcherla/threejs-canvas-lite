import * as THREE from "three";
import type { LoadedTextureEntry, MediaSource } from "./types.js";

export type TextureLoaderFn = (
  url: string,
  options: { isDepth?: boolean },
) => Promise<LoadedTextureEntry>;

interface CacheRecord {
  refCount: number;
  promise: Promise<LoadedTextureEntry>;
  entry?: LoadedTextureEntry;
  videoEl?: HTMLVideoElement;
}

const VIDEO_EXT_RE = /\.(mp4|webm)(\?|#|$)/i;

export function isVideoUrl(url: string): boolean {
  return VIDEO_EXT_RE.test(url);
}

export function normalizeMediaSource(source: MediaSource): {
  color: string;
  depth?: string;
  placeholder?: string;
} {
  if (typeof source === "string") {
    return { color: source };
  }
  return source;
}

function defaultLoadMedia(
  url: string,
  options: { isDepth?: boolean },
): Promise<LoadedTextureEntry & { videoEl?: HTMLVideoElement }> {
  if (typeof document === "undefined") {
    return Promise.reject(new Error("TextureCache cannot load media in a non-DOM environment."));
  }

  if (isVideoUrl(url)) {
    return new Promise((resolve, reject) => {
      const video = document.createElement("video");
      video.crossOrigin = "anonymous";
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      video.autoplay = true;
      video.preload = "auto";
      video.src = url;

      const onLoaded = (): void => {
        cleanup();
        const texture = new THREE.VideoTexture(video);
        texture.colorSpace = options.isDepth ? THREE.NoColorSpace : THREE.SRGBColorSpace;
        texture.minFilter = THREE.LinearFilter;
        texture.magFilter = THREE.LinearFilter;
        texture.generateMipmaps = false;
        texture.needsUpdate = true;
        void video.play().catch(() => {});
        resolve({
          texture,
          width: video.videoWidth || 1,
          height: video.videoHeight || 1,
          isVideo: true,
          videoEl: video,
        });
      };

      const onError = (): void => {
        cleanup();
        reject(new Error(`Failed to load video texture: ${url}`));
      };

      const cleanup = (): void => {
        video.removeEventListener("loadeddata", onLoaded);
        video.removeEventListener("error", onError);
      };

      video.addEventListener("loadeddata", onLoaded);
      video.addEventListener("error", onError);
      video.load();
    });
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";

    img.onload = () => {
      const texture = new THREE.Texture(img);
      texture.colorSpace = options.isDepth ? THREE.NoColorSpace : THREE.SRGBColorSpace;
      texture.minFilter = THREE.LinearFilter;
      texture.magFilter = THREE.LinearFilter;
      texture.generateMipmaps = false;
      texture.needsUpdate = true;
      resolve({
        texture,
        width: img.naturalWidth || img.width || 1,
        height: img.naturalHeight || img.height || 1,
        isVideo: false,
      });
    };

    img.onerror = () => {
      reject(new Error(`Failed to load image texture: ${url}`));
    };

    img.src = url;
  });
}

/**
 * Reference-counted texture cache with in-flight deduplication and automatic GPU disposal.
 */
export class TextureCache {
  private readonly records = new Map<string, CacheRecord>();
  private readonly loader: TextureLoaderFn;

  constructor(loader?: TextureLoaderFn) {
    this.loader = loader ?? defaultLoadMedia;
  }

  get size(): number {
    return this.records.size;
  }

  getRefCount(url: string): number {
    return this.records.get(url)?.refCount ?? 0;
  }

  acquire(url: string, options: { isDepth?: boolean } = {}): Promise<LoadedTextureEntry> {
    const existing = this.records.get(url);
    if (existing) {
      existing.refCount += 1;
      return existing.promise;
    }

    const record: CacheRecord = {
      refCount: 1,
      promise: Promise.resolve() as unknown as Promise<LoadedTextureEntry>,
    };

    const loadPromise = this.loader(url, options)
      .then((loaded) => {
        const current = this.records.get(url);
        if (!current || current.refCount <= 0) {
          loaded.texture.dispose();
          return loaded;
        }
        current.entry = loaded;
        const maybeVideo = (loaded as LoadedTextureEntry & { videoEl?: HTMLVideoElement }).videoEl;
        if (maybeVideo) {
          current.videoEl = maybeVideo;
        }
        return loaded;
      })
      .catch((err) => {
        const current = this.records.get(url);
        if (current === record) {
          this.records.delete(url);
        }
        throw err;
      });

    record.promise = loadPromise;
    this.records.set(url, record);
    return loadPromise;
  }

  release(url: string): void {
    const record = this.records.get(url);
    if (!record) return;

    record.refCount -= 1;
    if (record.refCount <= 0) {
      this.records.delete(url);
      if (record.videoEl) {
        record.videoEl.pause();
        record.videoEl.removeAttribute("src");
        record.videoEl.load();
      }
      if (record.entry) {
        record.entry.texture.dispose();
      }
    }
  }

  clear(): void {
    for (const record of this.records.values()) {
      record.refCount = 0;
      if (record.videoEl) {
        record.videoEl.pause();
        record.videoEl.removeAttribute("src");
        record.videoEl.load();
      }
      if (record.entry) {
        record.entry.texture.dispose();
      }
    }
    this.records.clear();
  }
}

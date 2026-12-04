import * as THREE from "three";
import type { LoadedAssetEntry, LoadedTextureEntry, MediaSource } from "./types.js";

export type AssetLoaderFn<T = LoadedTextureEntry> = (
  url: string,
  options: { isDepth?: boolean },
) => Promise<T & { dispose?: () => void }>;

export type TextureLoaderFn = AssetLoaderFn<LoadedTextureEntry>;

interface CacheRecord {
  refCount: number;
  promise: Promise<LoadedAssetEntry>;
  entry?: LoadedAssetEntry;
  dispose?: () => void;
  videoEl?: HTMLVideoElement;
}

const VIDEO_EXT_RE = /\.(mp4|webm)(\?|#|$)/i;

export function isVideoUrl(url: string): boolean {
  return VIDEO_EXT_RE.test(url);
}

export function extractExtension(url: string): string {
  const clean = url.split(/[?#]/)[0] ?? "";
  const lastDot = clean.lastIndexOf(".");
  if (lastDot === -1) return "";
  return clean.slice(lastDot).toLowerCase();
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
    return Promise.reject(new Error("AssetCache cannot load media in a non-DOM environment."));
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

function disposeRecord(record: CacheRecord): void {
  if (record.videoEl) {
    record.videoEl.pause();
    record.videoEl.removeAttribute("src");
    record.videoEl.load();
  }
  if (record.dispose) {
    record.dispose();
  } else if (record.entry && "texture" in record.entry && record.entry.texture) {
    record.entry.texture.dispose();
  }
}

/**
 * Reference-counted asset cache with in-flight deduplication, pluggable extension loaders
 * (e.g. `.ktx2`, `.glb`, `.gltf`), and deterministic GPU disposal when refCount hits 0.
 */
export class AssetCache {
  private readonly records = new Map<string, CacheRecord>();
  private readonly extensionLoaders = new Map<string, AssetLoaderFn<LoadedAssetEntry>>();
  private readonly fallbackLoader: AssetLoaderFn<LoadedAssetEntry>;

  constructor(loader?: AssetLoaderFn<LoadedAssetEntry>) {
    this.fallbackLoader = loader ?? defaultLoadMedia;
  }

  get size(): number {
    return this.records.size;
  }

  getRefCount(url: string): number {
    return this.records.get(url)?.refCount ?? 0;
  }

  hasExtensionLoader(ext: string): boolean {
    const normalized = ext.startsWith(".") ? ext.toLowerCase() : `.${ext.toLowerCase()}`;
    return this.extensionLoaders.has(normalized);
  }

  registerLoader(extensions: string[], loader: AssetLoaderFn<LoadedAssetEntry>): () => void {
    const normalizedExts = extensions.map((ext) =>
      ext.startsWith(".") ? ext.toLowerCase() : `.${ext.toLowerCase()}`,
    );
    for (const ext of normalizedExts) {
      this.extensionLoaders.set(ext, loader);
    }
    return () => {
      for (const ext of normalizedExts) {
        if (this.extensionLoaders.get(ext) === loader) {
          this.extensionLoaders.delete(ext);
        }
      }
    };
  }

  private resolveLoader(url: string): AssetLoaderFn<LoadedAssetEntry> {
    const ext = extractExtension(url);
    if (ext) {
      const custom = this.extensionLoaders.get(ext);
      if (custom) return custom;
    }
    if (url.startsWith("data:model/gltf")) {
      const glbLoader = this.extensionLoaders.get(".glb") ?? this.extensionLoaders.get(".gltf");
      if (glbLoader) return glbLoader;
    }
    if (url.startsWith("data:image/ktx2")) {
      const ktx2Loader = this.extensionLoaders.get(".ktx2");
      if (ktx2Loader) return ktx2Loader;
    }
    return this.fallbackLoader;
  }

  acquire<T extends LoadedAssetEntry = LoadedTextureEntry>(
    url: string,
    options: { isDepth?: boolean } = {},
  ): Promise<T> {
    const existing = this.records.get(url);
    if (existing) {
      existing.refCount += 1;
      return existing.promise as Promise<T>;
    }

    const record: CacheRecord = {
      refCount: 1,
      promise: Promise.resolve() as unknown as Promise<LoadedAssetEntry>,
    };

    const loader = this.resolveLoader(url);
    const loadPromise = loader(url, options)
      .then((loaded) => {
        const current = this.records.get(url);
        if (!current || current.refCount <= 0) {
          disposeRecord({
            refCount: 0,
            promise: loadPromise,
            entry: loaded,
            dispose: loaded.dispose,
            videoEl: (loaded as LoadedTextureEntry & { videoEl?: HTMLVideoElement }).videoEl,
          });
          return loaded;
        }
        current.entry = loaded;
        current.dispose = loaded.dispose;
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
    return loadPromise as Promise<T>;
  }

  release(url: string): void {
    const record = this.records.get(url);
    if (!record) return;

    record.refCount -= 1;
    if (record.refCount <= 0) {
      this.records.delete(url);
      disposeRecord(record);
    }
  }

  clear(): void {
    for (const record of this.records.values()) {
      record.refCount = 0;
      disposeRecord(record);
    }
    this.records.clear();
  }
}

/** Backwards-compatible alias for `AssetCache`. */
export const TextureCache = AssetCache;
export type TextureCache = AssetCache;

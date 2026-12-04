import type { FitMode } from "./types.js";

export interface UVFitResult {
  scale: [number, number];
  offset: [number, number];
}

export interface ScrollSegment {
  currentIndex: number;
  nextIndex: number;
  localProgress: number;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * Math.max(dt, 0)));
}

/**
 * Computes CSS-style `cover` or `contain` UV scale & offset so media never stretches.
 * Transform: `fittedUV = uv * scale + offset` (equivalently `(uv - 0.5) * scale + 0.5`).
 */
export function computeFitUVScaleOffset(
  planeWidth: number,
  planeHeight: number,
  mediaWidth: number,
  mediaHeight: number,
  fit: FitMode = "cover",
): UVFitResult {
  if (planeWidth <= 0 || planeHeight <= 0 || mediaWidth <= 0 || mediaHeight <= 0) {
    return { scale: [1, 1], offset: [0, 0] };
  }

  const planeAspect = planeWidth / planeHeight;
  const mediaAspect = mediaWidth / mediaHeight;

  let scaleX = 1;
  let scaleY = 1;

  if (fit === "cover") {
    if (planeAspect > mediaAspect) {
      scaleY = mediaAspect / planeAspect;
    } else {
      scaleX = planeAspect / mediaAspect;
    }
  } else {
    if (planeAspect > mediaAspect) {
      scaleX = planeAspect / mediaAspect;
    } else {
      scaleY = mediaAspect / planeAspect;
    }
  }

  return {
    scale: [scaleX, scaleY],
    offset: [(1 - scaleX) * 0.5, (1 - scaleY) * 0.5],
  };
}

/**
 * Maps a normalized scroll progress [0..1] across `count` images into
 * the active pair `(currentIndex, nextIndex)` and local blend factor `[0..1]`.
 */
export function computeScrollSegment(progress: number, count: number): ScrollSegment {
  if (count <= 1) {
    return { currentIndex: 0, nextIndex: 0, localProgress: 0 };
  }

  const clamped = clamp(progress, 0, 1);
  const segments = count - 1;
  const scaled = clamped * segments;
  const currentIndex = Math.min(Math.floor(scaled), segments - 1);
  const nextIndex = currentIndex + 1;
  const localProgress = clamp(scaled - currentIndex, 0, 1);

  return { currentIndex, nextIndex, localProgress };
}

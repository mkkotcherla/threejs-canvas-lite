import { clamp, lerp } from "./math.js";

export type EasingName =
  | "linear"
  | "easeInQuad"
  | "easeOutQuad"
  | "easeInOutQuad"
  | "easeOutCubic"
  | "easeInOutCubic"
  | "easeOutQuart"
  | "easeOutExpo";

export type EasingFn = (t: number) => number;

export const EASINGS: Record<EasingName, EasingFn> = {
  linear: (t) => t,
  easeInQuad: (t) => t * t,
  easeOutQuad: (t) => t * (2 - t),
  easeInOutQuad: (t) => (t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t),
  easeOutCubic: (t) => 1 - (1 - t) ** 3,
  easeInOutCubic: (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2),
  easeOutQuart: (t) => 1 - (1 - t) ** 4,
  easeOutExpo: (t) => (t === 1 ? 1 : 1 - 2 ** (-10 * t)),
};

export interface AnimateOptions {
  duration?: number;
  easing?: EasingName | EasingFn;
  onUpdate?: (progress: number) => void;
  onComplete?: () => void;
}

export interface AnimationHandle {
  cancel: () => void;
  finished: Promise<void>;
}

export interface NumericUniformAccessor {
  value: number;
}

/**
 * Creates a GSAP / Motion compatible numeric accessor wrapping a Three.js uniform.
 */
export function createUniformAccessor(uniform: { value: number }): NumericUniformAccessor {
  return {
    get value(): number {
      return uniform.value;
    },
    set value(next: number) {
      uniform.value = next;
    },
  };
}

/**
 * Zero-dependency tween runner supporting numeric properties on plain objects or uniform bags.
 */
export function animateTo<T extends object>(
  target: T,
  to: Partial<Record<keyof T, number>>,
  options: AnimateOptions = {},
): AnimationHandle {
  const duration = Math.max(0, options.duration ?? 0.45);
  const easingFn: EasingFn =
    typeof options.easing === "function"
      ? options.easing
      : (EASINGS[options.easing ?? "easeOutCubic"] ?? EASINGS.easeOutCubic);

  const keys = Object.keys(to) as Array<keyof T>;
  const fromValues: Partial<Record<keyof T, number>> = {};
  for (const key of keys) {
    fromValues[key] = Number((target as Record<keyof T, unknown>)[key] ?? 0);
  }

  let rafId: number | null = null;
  let cancelled = false;

  const hasRaf = typeof globalThis.requestAnimationFrame === "function";

  const finished = new Promise<void>((resolve) => {
    const applyAt = (rawT: number): void => {
      const clampedT = clamp(rawT, 0, 1);
      const eased = easingFn(clampedT);
      for (const key of keys) {
        const start = fromValues[key] ?? 0;
        const end = Number(to[key] ?? start);
        target[key] = lerp(start, end, eased) as T[keyof T];
      }
      options.onUpdate?.(eased);
    };

    if (duration === 0 || !hasRaf) {
      applyAt(1);
      options.onComplete?.();
      resolve();
      return;
    }

    const startTime =
      typeof globalThis.performance !== "undefined" ? globalThis.performance.now() : Date.now();

    const step = (now: number): void => {
      if (cancelled) {
        resolve();
        return;
      }
      const elapsedSec = (now - startTime) / 1000;
      const t = clamp(elapsedSec / duration, 0, 1);
      applyAt(t);
      if (t < 1) {
        rafId = globalThis.requestAnimationFrame(step);
      } else {
        rafId = null;
        options.onComplete?.();
        resolve();
      }
    };

    rafId = globalThis.requestAnimationFrame(step);
  });

  return {
    cancel: () => {
      cancelled = true;
      if (rafId !== null && typeof globalThis.cancelAnimationFrame === "function") {
        globalThis.cancelAnimationFrame(rafId);
        rafId = null;
      }
    },
    finished,
  };
}

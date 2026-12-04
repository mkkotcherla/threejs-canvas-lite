import type * as THREE from "three";

export type FitMode = "cover" | "contain";

export type EffectPreset =
  | "none"
  | "parallax"
  | "wave-hover"
  | "rgb-shift"
  | "tilt-3d"
  | "depth-2.5d";

export type TransitionMode = "dissolve" | "wipe" | "zoom" | "wave";

export interface DepthMediaSource {
  color: string;
  depth?: string;
  placeholder?: string;
}

export type MediaSource = string | DepthMediaSource;

export interface MediaLoadInfo {
  width: number;
  height: number;
  source: MediaSource;
}

export interface MemoryInfo {
  geometries: number;
  textures: number;
  programs: number;
}

export interface ImageStageOptions {
  dpr?: [number, number];
  antialias?: boolean;
  alpha?: boolean;
  powerPreference?: WebGLPowerPreference;
  respectReducedMotion?: boolean;
}

export interface ImagePlaneOptions {
  element: HTMLElement;
  source: MediaSource;
  nextSource?: MediaSource;
  fit?: FitMode;
  effect?: EffectPreset;
  borderRadius?: number;
  progress?: number;
  transition?: TransitionMode;
  fragmentShader?: string;
  vertexShader?: string;
  uniforms?: Record<string, { value: unknown } | unknown>;
  parallaxStrength?: number;
  tiltStrength?: number;
  depthStrength?: number;
  onLoad?: (info: MediaLoadInfo) => void;
  onHoverChange?: (hovered: boolean) => void;
}

export type ImagePlaneUpdateOptions = Partial<Omit<ImagePlaneOptions, "element">>;

export interface ScrollSequenceOptions {
  element: HTMLElement;
  images: MediaSource[];
  trackElement?: HTMLElement;
  progress?: number;
  fit?: FitMode;
  effect?: EffectPreset;
  borderRadius?: number;
  transition?: TransitionMode;
  onLoad?: (info: MediaLoadInfo) => void;
  onHoverChange?: (hovered: boolean) => void;
}

export type ScrollSequenceUpdateOptions = Partial<Omit<ScrollSequenceOptions, "element">>;

export interface LoadedTextureEntry {
  texture: THREE.Texture;
  width: number;
  height: number;
  isVideo: boolean;
}

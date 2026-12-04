export {
  EASINGS,
  animateTo,
  createUniformAccessor,
  type AnimateOptions,
  type AnimationHandle,
  type EasingFn,
  type EasingName,
  type NumericUniformAccessor,
} from "./core/Animator.js";
export {
  AssetCache,
  TextureCache,
  extractExtension,
  isVideoUrl,
  normalizeMediaSource,
  type AssetLoaderFn,
  type TextureLoaderFn,
} from "./core/AssetCache.js";
export { ImagePlane } from "./core/ImagePlane.js";
export { ImageStage } from "./core/ImageStage.js";
export { ScrollSequence } from "./core/ScrollSequence.js";
export {
  clamp,
  computeFitUVScaleOffset,
  computeScrollSegment,
  damp,
  lerp,
  type ScrollSegment,
  type UVFitResult,
} from "./core/math.js";
export type {
  ModelFactory,
  ModelHandle,
  StagePlugin,
  StagePluginContext,
  StagePluginTeardown,
} from "./core/plugin.js";
export type {
  DepthMediaSource,
  EffectPreset,
  FitMode,
  ImagePlaneOptions,
  ImagePlaneUpdateOptions,
  ImageStageOptions,
  LoadedAssetEntry,
  LoadedModelEntry,
  LoadedTextureEntry,
  MediaLoadInfo,
  MediaSource,
  MemoryInfo,
  Model3DOptions,
  Model3DUpdateOptions,
  ModelLoadInfo,
  ScrollSequenceOptions,
  ScrollSequenceUpdateOptions,
  TransitionMode,
} from "./core/types.js";
export {
  DEFAULT_FRAGMENT_SHADER,
  DEFAULT_VERTEX_SHADER,
  STANDARD_UNIFORMS_HEADER,
  buildCustomFragmentShader,
} from "./shaders/planeShaders.js";

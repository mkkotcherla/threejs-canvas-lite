import type * as THREE from "three";
import type { AssetCache } from "./AssetCache.js";
import type { ImageStage } from "./ImageStage.js";
import type { Model3DOptions, Model3DUpdateOptions } from "./types.js";

export interface ModelHandle {
  readonly element: HTMLElement;
  isIntersecting: boolean;
  update(options: Model3DUpdateOptions): void;
  handlePointer(clientX: number, clientY: number, inside: boolean): void;
  syncAndUpdate(time: number, dt: number): void;
  dispose(): void;
}

export type ModelFactory = (element: HTMLElement, options: Model3DOptions) => ModelHandle;

export interface StagePluginContext {
  readonly stage: ImageStage;
  readonly assets: AssetCache;
  getRenderer: () => THREE.WebGLRenderer | null;
  getScene: () => THREE.Scene | null;
  getViewport: () => { width: number; height: number };
  onMount: (callback: (renderer: THREE.WebGLRenderer, scene: THREE.Scene) => void) => () => void;
  registerModelFactory: (factory: ModelFactory | null) => void;
  requestRender: () => void;
}

export type StagePluginTeardown = () => void;

export interface StagePlugin {
  readonly name: string;
  // biome-ignore lint/suspicious/noConfusingVoidType: allows plugins with no teardown return
  install(ctx: StagePluginContext): StagePluginTeardown | void;
}

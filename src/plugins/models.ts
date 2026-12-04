import * as THREE from "three";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clamp, damp } from "../core/math.js";
import type { ModelHandle, StagePlugin, StagePluginContext } from "../core/plugin.js";
import type { LoadedModelEntry, Model3DOptions, Model3DUpdateOptions } from "../core/types.js";

export interface ModelsPluginOptions {
  /** Optional path to Draco decoder files for Draco-compressed `.glb`/`.gltf` assets. */
  dracoPath?: string;
  /** Optional flag indicating Meshopt-compressed assets (reserved for custom decoders). */
  meshopt?: boolean;
}

export interface ModelFitResult {
  scale: number;
  offset: [number, number, number];
}

/**
 * Pure helper computing uniform scale and centering offset to auto-fit a model's `Box3`
 * inside a DOM element's pixel rect (`targetWidth` x `targetHeight`).
 */
export function computeModelFitTransform(
  boxSize: readonly [number, number, number],
  boxCenter: readonly [number, number, number],
  targetWidth: number,
  targetHeight: number,
  padding = 0.8,
): ModelFitResult {
  const maxDim = Math.max(boxSize[0], boxSize[1], boxSize[2]);
  if (maxDim <= 0 || targetWidth <= 0 || targetHeight <= 0) {
    return { scale: 1, offset: [0, 0, 0] };
  }
  const fitExtent = Math.min(targetWidth, targetHeight) * clamp(padding, 0.05, 2);
  const scale = fitExtent / maxDim;
  return {
    scale,
    offset: [-boxCenter[0] * scale, -boxCenter[1] * scale, -boxCenter[2] * scale],
  };
}

function disposeObjectResources(root: THREE.Object3D): void {
  const textures = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
    const materials = Array.isArray(mesh.material)
      ? mesh.material
      : mesh.material
        ? [mesh.material]
        : [];
    for (const mat of materials) {
      for (const value of Object.values(mat)) {
        if (value instanceof THREE.Texture) {
          textures.add(value);
        }
      }
      mat.dispose();
    }
  });
  for (const tex of textures) {
    tex.dispose();
  }
}

class ModelInstance implements ModelHandle {
  readonly element: HTMLElement;
  isIntersecting = true;

  private readonly ctx: StagePluginContext;
  private readonly pivot = new THREE.Group();
  private modelRoot: THREE.Object3D | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private boxSize: [number, number, number] = [1, 1, 1];
  private boxCenter: [number, number, number] = [0, 0, 0];

  private source: string;
  private autoRotate: boolean | number;
  private tilt3d: boolean;
  private tiltStrength: number;
  private scaleMultiplier: number;
  private padding: number;
  private animation?: boolean | number | string;
  private onLoad?: Model3DOptions["onLoad"];
  private onHoverChange?: Model3DOptions["onHoverChange"];

  private currentUrl: string | null = null;
  private loadVersion = 0;
  private hovered = false;
  private targetHover = 0;
  private currentHover = 0;
  private targetMouseX = 0.5;
  private targetMouseY = 0.5;
  private currentMouseX = 0.5;
  private currentMouseY = 0.5;
  private spinAngle = 0;
  private disposed = false;

  constructor(ctx: StagePluginContext, element: HTMLElement, options: Model3DOptions) {
    this.ctx = ctx;
    this.element = element;
    this.source = options.source;
    this.autoRotate = options.autoRotate ?? true;
    this.tilt3d = options.tilt3d ?? true;
    this.tiltStrength = options.tiltStrength ?? 0.55;
    this.scaleMultiplier = options.scale ?? 1;
    this.padding = options.padding ?? 0.78;
    this.animation = options.animation;
    this.onLoad = options.onLoad;
    this.onHoverChange = options.onHoverChange;

    const scene = ctx.getScene();
    if (scene) {
      scene.add(this.pivot);
      this.loadModel(this.source);
    }
  }

  private loadModel(url: string): void {
    const prevUrl = this.currentUrl;
    if (url === prevUrl) return;
    const version = ++this.loadVersion;
    this.currentUrl = url;

    void this.ctx.assets
      .acquire<LoadedModelEntry>(url)
      .then((entry) => {
        if (this.disposed || version !== this.loadVersion) return;

        if (this.modelRoot) {
          this.pivot.remove(this.modelRoot);
          this.modelRoot = null;
        }
        if (this.mixer) {
          this.mixer.stopAllAction();
          this.mixer = null;
        }

        // Clone scene graph without duplicating BufferGeometries or Textures in VRAM
        const clone = entry.scene.clone(true);
        const box = new THREE.Box3().setFromObject(clone);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        this.boxSize = [size.x, size.y, size.z];
        this.boxCenter = [center.x, center.y, center.z];
        this.modelRoot = clone;
        this.pivot.add(clone);

        if (entry.animations.length > 0 && this.animation !== false) {
          this.mixer = new THREE.AnimationMixer(clone);
          let clip: THREE.AnimationClip | undefined;
          if (typeof this.animation === "string") {
            clip = entry.animations.find((c) => c.name === this.animation);
          } else if (typeof this.animation === "number") {
            clip = entry.animations[this.animation];
          } else if (this.animation === true) {
            clip = entry.animations[0];
          }
          if (clip) {
            this.mixer.clipAction(clip).play();
          }
        }

        if (prevUrl && prevUrl !== url) {
          this.ctx.assets.release(prevUrl);
        }

        this.ctx.requestRender();
        this.onLoad?.({
          animations: entry.animations.map((c) => c.name),
          source: url,
        });
      })
      .catch(() => {});
  }

  update(options: Model3DUpdateOptions): void {
    if (this.disposed) return;
    if (options.autoRotate !== undefined) this.autoRotate = options.autoRotate;
    if (options.tilt3d !== undefined) this.tilt3d = options.tilt3d;
    if (options.tiltStrength !== undefined) this.tiltStrength = options.tiltStrength;
    if (options.scale !== undefined) this.scaleMultiplier = options.scale;
    if (options.padding !== undefined) this.padding = options.padding;
    if (options.animation !== undefined) this.animation = options.animation;
    if (options.onLoad !== undefined) this.onLoad = options.onLoad;
    if (options.onHoverChange !== undefined) this.onHoverChange = options.onHoverChange;
    if (options.source !== undefined && options.source !== this.source) {
      this.source = options.source;
      this.loadModel(options.source);
    }
    this.ctx.requestRender();
  }

  handlePointer(clientX: number, clientY: number, inside: boolean): void {
    if (this.disposed || !this.isIntersecting) return;
    const rect = this.element.getBoundingClientRect();
    const isInside =
      inside &&
      rect.width > 0 &&
      rect.height > 0 &&
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom;

    if (isInside) {
      this.targetMouseX = clamp((clientX - rect.left) / rect.width, 0, 1);
      this.targetMouseY = clamp(1 - (clientY - rect.top) / rect.height, 0, 1);
      this.targetHover = 1;
    } else {
      this.targetHover = 0;
      this.targetMouseX = 0.5;
      this.targetMouseY = 0.5;
    }

    if (isInside !== this.hovered) {
      this.hovered = isInside;
      this.onHoverChange?.(isInside);
    }
  }

  syncAndUpdate(_time: number, dt: number): void {
    if (this.disposed) return;

    const rect = this.element.getBoundingClientRect();
    const { width: vw, height: vh } = this.ctx.getViewport();
    const visible =
      this.isIntersecting &&
      rect.width > 0 &&
      rect.height > 0 &&
      rect.bottom >= -120 &&
      rect.top <= vh + 120;

    this.pivot.visible = visible;
    if (!visible) return;

    const x = rect.left + rect.width * 0.5 - vw * 0.5;
    const y = -(rect.top + rect.height * 0.5 - vh * 0.5);

    this.currentHover = damp(this.currentHover, this.targetHover, 8, dt);
    this.currentMouseX = damp(this.currentMouseX, this.targetMouseX, 9, dt);
    this.currentMouseY = damp(this.currentMouseY, this.targetMouseY, 9, dt);

    if (this.modelRoot) {
      const fit = computeModelFitTransform(
        this.boxSize,
        this.boxCenter,
        rect.width,
        rect.height,
        this.padding * this.scaleMultiplier,
      );
      this.modelRoot.scale.setScalar(fit.scale);
      this.modelRoot.position.set(fit.offset[0], fit.offset[1], fit.offset[2]);
    }

    const rotateSpeed =
      typeof this.autoRotate === "number" ? this.autoRotate : this.autoRotate ? 0.65 : 0;
    this.spinAngle += rotateSpeed * dt;

    const tiltX = this.tilt3d
      ? (0.5 - this.currentMouseY) * this.tiltStrength * this.currentHover
      : 0;
    const tiltY = this.tilt3d
      ? (this.currentMouseX - 0.5) * this.tiltStrength * this.currentHover
      : 0;

    this.pivot.rotation.x = damp(this.pivot.rotation.x, tiltX, 8, dt);
    this.pivot.rotation.y = this.spinAngle + tiltY;
    this.pivot.position.set(x, y, 48 + this.currentHover * 28);

    this.mixer?.update(dt);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer = null;
    }

    if (this.modelRoot) {
      this.pivot.remove(this.modelRoot);
      this.modelRoot = null;
    }

    const scene = this.ctx.getScene();
    if (scene) {
      scene.remove(this.pivot);
    }

    if (this.currentUrl) {
      this.ctx.assets.release(this.currentUrl);
      this.currentUrl = null;
    }
  }
}

/**
 * Optional plugin adding `.glb` / `.gltf` 3D model rendering via Three.js `GLTFLoader`
 * (and optional `DRACOLoader`). Caches and clones scenes without duplicating VRAM.
 */
export function modelsPlugin(options: ModelsPluginOptions = {}): StagePlugin {
  return {
    name: "threejs-canvas-lite:models",
    install(ctx) {
      let gltfLoader: GLTFLoader | null = null;
      let dracoLoader: DRACOLoader | null = null;
      const lights: THREE.Light[] = [];

      const ensureLoader = (): GLTFLoader => {
        if (!gltfLoader) {
          gltfLoader = new GLTFLoader();
          if (options.dracoPath) {
            dracoLoader = new DRACOLoader();
            dracoLoader.setDecoderPath(options.dracoPath);
            gltfLoader.setDRACOLoader(dracoLoader);
          }
        }
        return gltfLoader;
      };

      const offMount = ctx.onMount((_renderer, scene) => {
        if (lights.length > 0) return;
        const ambient = new THREE.AmbientLight(0xffffff, 1.15);
        const keyLight = new THREE.DirectionalLight(0xffffff, 1.85);
        keyLight.position.set(320, 420, 560);
        const rimLight = new THREE.DirectionalLight(0x60a5fa, 1.1);
        rimLight.position.set(-360, -180, 260);
        lights.push(ambient, keyLight, rimLight);
        for (const light of lights) {
          scene.add(light);
        }
      });

      const unregister = ctx.assets.registerLoader([".glb", ".gltf"], async (url) => {
        const loader = ensureLoader();
        const gltf = await loader.loadAsync(url);
        const entry: LoadedModelEntry = {
          scene: gltf.scene,
          animations: gltf.animations ?? [],
          dispose: () => disposeObjectResources(gltf.scene),
        };
        return entry;
      });

      ctx.registerModelFactory((element, modelOpts) => new ModelInstance(ctx, element, modelOpts));

      return () => {
        offMount();
        unregister();
        ctx.registerModelFactory(null);
        const scene = ctx.getScene();
        if (scene) {
          for (const light of lights) {
            scene.remove(light);
          }
        }
        lights.length = 0;
        if (dracoLoader) {
          dracoLoader.dispose();
          dracoLoader = null;
        }
        gltfLoader = null;
      };
    },
  };
}

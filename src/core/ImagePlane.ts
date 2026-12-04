import * as THREE from "three";
import {
  DEFAULT_FRAGMENT_SHADER,
  DEFAULT_VERTEX_SHADER,
  EFFECT_ID,
  FIT_ID,
  TRANSITION_ID,
  buildCustomFragmentShader,
} from "../shaders/planeShaders.js";
import {
  type AnimateOptions,
  type AnimationHandle,
  type NumericUniformAccessor,
  animateTo,
  createUniformAccessor,
} from "./Animator.js";
import { type TextureCache, normalizeMediaSource } from "./TextureCache.js";
import { clamp, damp } from "./math.js";
import type {
  EffectPreset,
  FitMode,
  ImagePlaneOptions,
  ImagePlaneUpdateOptions,
  MediaSource,
  TransitionMode,
} from "./types.js";

export interface StageContext {
  scene: THREE.Scene | null;
  textures: TextureCache;
  fallbackMode: boolean;
  viewportWidth: number;
  viewportHeight: number;
  requestRender: () => void;
}

export class ImagePlane {
  readonly element: HTMLElement;
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null;
  readonly material: THREE.ShaderMaterial | null = null;
  readonly geometry: THREE.PlaneGeometry | null = null;

  private readonly stage: StageContext;
  private source: MediaSource;
  private nextSource?: MediaSource;
  private fit: FitMode;
  private effect: EffectPreset;
  private borderRadius: number;
  private progress: number;
  private transition: TransitionMode;
  private parallaxStrength: number;
  private tiltStrength: number;
  private depthStrength: number;
  private onLoad?: ImagePlaneOptions["onLoad"];
  private onHoverChange?: ImagePlaneOptions["onHoverChange"];

  private currentColorUrl: string | null = null;
  private currentDepthUrl: string | null = null;
  private nextColorUrl: string | null = null;
  private fallbackImg: HTMLImageElement | null = null;

  private hovered = false;
  private targetHover = 0;
  private currentHover = 0;
  private targetMouse = new THREE.Vector2(0.5, 0.5);
  private currentMouse = new THREE.Vector2(0.5, 0.5);
  private targetRotX = 0;
  private targetRotY = 0;
  private targetZ = 0;
  private disposed = false;
  private colorLoadVersion = 0;
  private depthLoadVersion = 0;
  private nextLoadVersion = 0;
  private activeAnims = new Set<AnimationHandle>();

  public isIntersecting = true;

  constructor(stage: StageContext, options: ImagePlaneOptions) {
    this.stage = stage;
    this.element = options.element;
    this.source = options.source;
    this.nextSource = options.nextSource;
    this.fit = options.fit ?? "cover";
    this.effect = options.effect ?? "none";
    this.borderRadius = options.borderRadius ?? 0;
    this.progress = clamp(options.progress ?? 0, 0, 1);
    this.transition = options.transition ?? "dissolve";
    this.parallaxStrength = options.parallaxStrength ?? 0.14;
    this.tiltStrength = options.tiltStrength ?? 0.22;
    this.depthStrength = options.depthStrength ?? 0.045;
    this.onLoad = options.onLoad;
    this.onHoverChange = options.onHoverChange;

    if (stage.fallbackMode || !stage.scene) {
      this.mountFallback();
    } else {
      const uniforms: Record<string, THREE.IUniform<unknown>> = {
        uTexture: { value: null },
        uNextTexture: { value: null },
        uDepthMap: { value: null },
        uHasTexture: { value: 0 },
        uHasNextTexture: { value: 0 },
        uHasDepthMap: { value: 0 },
        uProgress: { value: this.progress },
        uHover: { value: 0 },
        uMouse: { value: new THREE.Vector2(0.5, 0.5) },
        uScrollVelocity: { value: 0 },
        uTime: { value: 0 },
        uResolution: { value: new THREE.Vector2(1, 1) },
        uMediaResolution: { value: new THREE.Vector2(1, 1) },
        uNextMediaResolution: { value: new THREE.Vector2(1, 1) },
        uRadius: { value: this.borderRadius },
        uFit: { value: FIT_ID[this.fit] },
        uEffect: { value: EFFECT_ID[this.effect] },
        uTransition: { value: TRANSITION_ID[this.transition] },
        uParallaxOffset: { value: 0 },
        uParallaxStrength: { value: this.parallaxStrength },
        uDepthStrength: { value: this.depthStrength },
      };

      if (options.uniforms) {
        for (const [key, raw] of Object.entries(options.uniforms)) {
          if (raw && typeof raw === "object" && "value" in raw) {
            uniforms[key] = raw as THREE.IUniform<unknown>;
          } else {
            uniforms[key] = { value: raw };
          }
        }
      }

      const vertexShader = options.vertexShader ?? DEFAULT_VERTEX_SHADER;
      const fragmentShader = options.fragmentShader
        ? buildCustomFragmentShader(options.fragmentShader)
        : DEFAULT_FRAGMENT_SHADER;

      this.geometry = new THREE.PlaneGeometry(1, 1, 32, 32);
      this.material = new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        transparent: true,
        depthWrite: false,
      });
      this.mesh = new THREE.Mesh(this.geometry, this.material);
      stage.scene.add(this.mesh);
      this.loadPrimarySource(this.source);
      if (this.nextSource) {
        this.loadNextSource(this.nextSource);
      }
    }
  }

  private mountFallback(): void {
    if (typeof document === "undefined") return;
    const img = document.createElement("img");
    const { color, placeholder } = normalizeMediaSource(this.source);
    img.src = color || placeholder || "";
    img.alt = this.element.getAttribute("aria-label") ?? "";
    img.style.width = "100%";
    img.style.height = "100%";
    img.style.display = "block";
    img.style.objectFit = this.fit;
    img.style.borderRadius = `${this.borderRadius}px`;
    img.onload = () => {
      this.onLoad?.({
        width: img.naturalWidth || 1,
        height: img.naturalHeight || 1,
        source: this.source,
      });
    };
    this.element.appendChild(img);
    this.fallbackImg = img;
  }

  private setUniform(name: string, value: unknown): void {
    const u = this.material?.uniforms[name];
    if (u) u.value = value;
  }

  private setUniformVec2(name: string, x: number, y: number): void {
    const u = this.material?.uniforms[name];
    if (u && u.value instanceof THREE.Vector2) {
      u.value.set(x, y);
    }
  }

  private loadPrimarySource(source: MediaSource): void {
    const normalized = normalizeMediaSource(source);
    const prevColor = this.currentColorUrl;
    const prevDepth = this.currentDepthUrl;

    if (normalized.color !== prevColor) {
      const version = ++this.colorLoadVersion;
      this.currentColorUrl = normalized.color;
      void this.stage.textures
        .acquire(normalized.color)
        .then((entry) => {
          if (this.disposed || version !== this.colorLoadVersion || !this.material) return;
          this.setUniform("uTexture", entry.texture);
          this.setUniform("uHasTexture", 1);
          this.setUniformVec2("uMediaResolution", entry.width, entry.height);
          if (prevColor && prevColor !== normalized.color) {
            this.stage.textures.release(prevColor);
          }
          this.stage.requestRender();
          this.onLoad?.({ width: entry.width, height: entry.height, source });
        })
        .catch(() => {
          // Swallow load error to avoid unhandled rejection crashes in UI
        });
    }

    if (normalized.depth && normalized.depth !== prevDepth) {
      const version = ++this.depthLoadVersion;
      this.currentDepthUrl = normalized.depth;
      void this.stage.textures
        .acquire(normalized.depth, { isDepth: true })
        .then((entry) => {
          if (this.disposed || version !== this.depthLoadVersion || !this.material) return;
          this.setUniform("uDepthMap", entry.texture);
          this.setUniform("uHasDepthMap", 1);
          if (prevDepth && prevDepth !== normalized.depth) {
            this.stage.textures.release(prevDepth);
          }
          this.stage.requestRender();
        })
        .catch(() => {});
    } else if (!normalized.depth && prevDepth) {
      this.depthLoadVersion += 1;
      this.stage.textures.release(prevDepth);
      this.currentDepthUrl = null;
      this.setUniform("uDepthMap", null);
      this.setUniform("uHasDepthMap", 0);
    }
  }

  private loadNextSource(source?: MediaSource): void {
    const prevNext = this.nextColorUrl;
    if (!source) {
      if (prevNext) {
        this.stage.textures.release(prevNext);
        this.nextColorUrl = null;
      }
      this.setUniform("uNextTexture", null);
      this.setUniform("uHasNextTexture", 0);
      return;
    }

    const normalized = normalizeMediaSource(source);
    if (normalized.color === prevNext) return;

    const version = ++this.nextLoadVersion;
    this.nextColorUrl = normalized.color;

    void this.stage.textures
      .acquire(normalized.color)
      .then((entry) => {
        if (this.disposed || version !== this.nextLoadVersion || !this.material) return;
        this.setUniform("uNextTexture", entry.texture);
        this.setUniform("uHasNextTexture", 1);
        this.setUniformVec2("uNextMediaResolution", entry.width, entry.height);
        if (prevNext && prevNext !== normalized.color) {
          this.stage.textures.release(prevNext);
        }
        this.stage.requestRender();
      })
      .catch(() => {});
  }

  update(options: ImagePlaneUpdateOptions): void {
    if (this.disposed) return;

    if (options.fit !== undefined) {
      this.fit = options.fit;
      this.setUniform("uFit", FIT_ID[this.fit]);
      if (this.fallbackImg) this.fallbackImg.style.objectFit = this.fit;
    }
    if (options.effect !== undefined) {
      this.effect = options.effect;
      this.setUniform("uEffect", EFFECT_ID[this.effect]);
    }
    if (options.borderRadius !== undefined) {
      this.borderRadius = options.borderRadius;
      this.setUniform("uRadius", this.borderRadius);
      if (this.fallbackImg) this.fallbackImg.style.borderRadius = `${this.borderRadius}px`;
    }
    if (options.progress !== undefined) {
      this.setProgress(options.progress);
    }
    if (options.transition !== undefined) {
      this.transition = options.transition;
      this.setUniform("uTransition", TRANSITION_ID[this.transition]);
    }
    if (options.parallaxStrength !== undefined) {
      this.parallaxStrength = options.parallaxStrength;
      this.setUniform("uParallaxStrength", this.parallaxStrength);
    }
    if (options.tiltStrength !== undefined) {
      this.tiltStrength = options.tiltStrength;
    }
    if (options.depthStrength !== undefined) {
      this.depthStrength = options.depthStrength;
      this.setUniform("uDepthStrength", this.depthStrength);
    }
    if (options.onLoad !== undefined) {
      this.onLoad = options.onLoad;
    }
    if (options.onHoverChange !== undefined) {
      this.onHoverChange = options.onHoverChange;
    }
    if (options.uniforms && this.material) {
      for (const [key, raw] of Object.entries(options.uniforms)) {
        const val = raw && typeof raw === "object" && "value" in raw ? raw.value : raw;
        const existing = this.material.uniforms[key];
        if (existing) {
          existing.value = val;
        } else {
          this.material.uniforms[key] = { value: val };
        }
      }
    }
    if (options.source !== undefined) {
      this.source = options.source;
      if (this.fallbackImg) {
        this.fallbackImg.src = normalizeMediaSource(options.source).color;
      } else {
        this.loadPrimarySource(options.source);
      }
    }
    if (options.nextSource !== undefined) {
      this.nextSource = options.nextSource;
      if (!this.fallbackImg) {
        this.loadNextSource(options.nextSource);
      }
    }

    this.stage.requestRender();
  }

  setProgress(progress: number): void {
    this.progress = clamp(progress, 0, 1);
    this.setUniform("uProgress", this.progress);
    this.stage.requestRender();
  }

  setNextSource(source?: MediaSource): void {
    this.nextSource = source;
    if (!this.fallbackImg) {
      this.loadNextSource(source);
    }
  }

  /**
   * Returns a GSAP/Motion-compatible numeric accessor for a scalar shader uniform.
   */
  getUniformAccessor(name: string): NumericUniformAccessor | null {
    const uniform = this.material?.uniforms[name];
    if (!uniform || typeof uniform.value !== "number") return null;
    return createUniformAccessor(uniform as { value: number });
  }

  /**
   * Tweens one or more numeric shader uniforms using the built-in zero-dependency Animator.
   */
  animateUniforms(targets: Record<string, number>, options: AnimateOptions = {}): AnimationHandle {
    const proxy: Record<string, number> = {};
    if (this.material) {
      for (const key of Object.keys(targets)) {
        const u = this.material.uniforms[key];
        proxy[key] = typeof u?.value === "number" ? u.value : 0;
      }
    }
    const handle = animateTo(proxy, targets, {
      ...options,
      onUpdate: (p) => {
        if (this.material) {
          for (const key of Object.keys(targets)) {
            const u = this.material.uniforms[key];
            if (u) u.value = proxy[key];
          }
        }
        this.stage.requestRender();
        options.onUpdate?.(p);
      },
      onComplete: () => {
        this.activeAnims.delete(handle);
        options.onComplete?.();
      },
    });
    this.activeAnims.add(handle);
    return handle;
  }

  handlePointer(clientX: number, clientY: number, pointerInsideWindow: boolean): void {
    if (this.disposed || !this.isIntersecting) return;
    const rect = this.element.getBoundingClientRect();
    const isInside =
      pointerInsideWindow &&
      rect.width > 0 &&
      rect.height > 0 &&
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom;

    if (isInside) {
      const nx = clamp((clientX - rect.left) / rect.width, 0, 1);
      const ny = clamp(1 - (clientY - rect.top) / rect.height, 0, 1);
      this.targetMouse.set(nx, ny);
      this.targetHover = 1;
    } else {
      this.targetHover = 0;
      this.targetMouse.set(0.5, 0.5);
    }

    if (isInside !== this.hovered) {
      this.hovered = isInside;
      this.onHoverChange?.(isInside);
    }
  }

  syncAndUpdate(time: number, dt: number, scrollVelocity: number): void {
    if (this.disposed || !this.mesh || !this.material) return;

    const rect = this.element.getBoundingClientRect();
    const vw = this.stage.viewportWidth;
    const vh = this.stage.viewportHeight;

    const visible =
      this.isIntersecting &&
      rect.width > 0 &&
      rect.height > 0 &&
      rect.bottom >= -120 &&
      rect.top <= vh + 120;

    this.mesh.visible = visible;
    if (!visible) return;

    const x = rect.left + rect.width * 0.5 - vw * 0.5;
    const y = -(rect.top + rect.height * 0.5 - vh * 0.5);

    this.mesh.scale.set(rect.width, rect.height, 1);

    // Smoothly damp hover & pointer
    this.currentHover = damp(this.currentHover, this.targetHover, 8, dt);
    this.currentMouse.x = damp(this.currentMouse.x, this.targetMouse.x, 10, dt);
    this.currentMouse.y = damp(this.currentMouse.y, this.targetMouse.y, 10, dt);

    // 3D Tilt effect
    if (this.effect === "tilt-3d") {
      const rx = (0.5 - this.currentMouse.y) * this.tiltStrength * this.currentHover;
      const ry = (this.currentMouse.x - 0.5) * this.tiltStrength * this.currentHover;
      this.targetRotX = rx;
      this.targetRotY = ry;
      this.targetZ = this.currentHover * 24;
    } else {
      this.targetRotX = 0;
      this.targetRotY = 0;
      this.targetZ = 0;
    }

    this.mesh.rotation.x = damp(this.mesh.rotation.x, this.targetRotX, 9, dt);
    this.mesh.rotation.y = damp(this.mesh.rotation.y, this.targetRotY, 9, dt);
    this.mesh.position.set(x, y, damp(this.mesh.position.z, this.targetZ, 9, dt));

    // Normalized vertical position in viewport [-1..1] for parallax
    const centerY = rect.top + rect.height * 0.5;
    const parallaxOffset = clamp((centerY / Math.max(vh, 1)) * 2 - 1, -1.5, 1.5);

    this.setUniform("uTime", time);
    this.setUniform("uHover", this.currentHover);
    this.setUniformVec2("uMouse", this.currentMouse.x, this.currentMouse.y);
    this.setUniform("uScrollVelocity", scrollVelocity);
    this.setUniformVec2("uResolution", rect.width, rect.height);
    this.setUniform("uParallaxOffset", parallaxOffset);
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    for (const anim of this.activeAnims) {
      anim.cancel();
    }
    this.activeAnims.clear();

    if (this.currentColorUrl) {
      this.stage.textures.release(this.currentColorUrl);
      this.currentColorUrl = null;
    }
    if (this.currentDepthUrl) {
      this.stage.textures.release(this.currentDepthUrl);
      this.currentDepthUrl = null;
    }
    if (this.nextColorUrl) {
      this.stage.textures.release(this.nextColorUrl);
      this.nextColorUrl = null;
    }

    if (this.mesh && this.stage.scene) {
      this.stage.scene.remove(this.mesh);
    }
    this.geometry?.dispose();
    this.material?.dispose();

    if (this.fallbackImg?.parentNode) {
      this.fallbackImg.parentNode.removeChild(this.fallbackImg);
      this.fallbackImg = null;
    }
  }
}

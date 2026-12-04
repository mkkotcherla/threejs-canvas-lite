# threejs-canvas-lite

[![npm version](https://img.shields.io/npm/v/threejs-canvas-lite.svg)](https://www.npmjs.com/package/threejs-canvas-lite)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![zero dependencies](https://img.shields.io/badge/dependencies-0-brightgreen.svg)](#installation)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6.svg)](#)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Vercel-000000?logo=vercel)](https://threejs-canvas-lite.vercel.app)
[![GitHub](https://img.shields.io/badge/GitHub-mkkotcherla%2Fthreejs--canvas--lite-181717?logo=github)](https://github.com/mkkotcherla/threejs-canvas-lite)

**Lightweight, zero-runtime-dependency Three.js shared WebGL canvas engine** for GPU-accelerated 2D, 2.5D, and 3D image rendering, shader hover effects, and multi-image scroll transitions across **Vanilla JS/TS, React, Vue 3, and Angular**.

<p align="center">
  <a href="https://threejs-canvas-lite.vercel.app" target="_blank" rel="noreferrer">
    <img src="https://raw.githubusercontent.com/mkkotcherla/threejs-canvas-lite/main/docs/screenshots/playground-hero.png" alt="threejs-canvas-lite Multi-Framework Playground — Hero Showcase, 2.5D Depth Map, 3D GLB Model, and Live WebGL Memory Badge" width="880" />
  </a>
</p>

> **[Try the Live Multi-Framework Playground →](https://threejs-canvas-lite.vercel.app)** (`Vanilla` · `React` · `Vue 3` · `Angular`)

---

## Table of Contents

- [How It Works](#how-it-works)
- [Key Features](#key-features)
- [Installation](#installation)
- [Core Architecture & Concepts](#core-architecture--concepts)
- [Hero Section Recipes](#hero-section-recipes)
  - [Recipe 1: Full-Bleed Landing Page Hero (2.5D Depth & Wave Hover)](#recipe-1-full-bleed-landing-page-hero-25d-depth--wave-hover)
  - [Recipe 2: Sticky Apple-Style Scroll Hero](#recipe-2-sticky-apple-style-scroll-hero)
  - [Recipe 3: E-Commerce Hero with `.ktx2` Textures & Interactive `.glb` 3D Model](#recipe-3-e-commerce-hero-with-ktx2-textures--interactive-glb-3d-model)
- [Optional Subpath Plugins (`stage.use()`)](#optional-subpath-plugins-stageuse)
- [Framework Integration Guides](#framework-integration-guides)
  - [1. Vanilla JS / TypeScript](#1-vanilla-js--typescript)
  - [2. React & Next.js (SSR)](#2-react--nextjs-ssr)
  - [3. Vue 3 & Nuxt 3](#3-vue-3--nuxt-3)
  - [4. Angular 16–19 (Standalone)](#4-angular-1619-standalone)
- [Built-in Shader Effects (`effect`)](#built-in-shader-effects-effect)
- [Scroll Transitions (`transition`)](#scroll-transitions-transition)
- [Complete API & Properties Reference](#complete-api--properties-reference)
  - [`ImageStage`](#imagestage)
  - [`ImagePlane3D` / `stage.addPlane()`](#imageplane3d--stageaddplane)
  - [`ScrollImageSequence` / `stage.addScrollSequence()`](#scrollimagesequence--stageaddscrollsequence)
  - [`MediaSource` Formats (Images, Video & 2.5D Depth Maps)](#mediasource-formats-images-video--25d-depth-maps)
  - [`Animator` & GSAP / Motion Integration](#animator--gsap--motion-integration)
- [Custom GLSL Shader Escape Hatch](#custom-glsl-shader-escape-hatch)
- [Accessibility, SSR & Performance](#accessibility-ssr--performance)
- [Running the Multi-Framework Playground Locally](#running-the-multi-framework-playground-locally)
- [Author & License](#author--license)

---

## How It Works

Browsers enforce a hard limit of **8 to 16 active WebGL contexts** per page. Creating one `<canvas>` per image card quickly hits that cap, crashes contexts, and leaks GPU memory.

`threejs-canvas-lite` solves this with a **Single Shared WebGL2 Canvas + DOM Rect Sync** architecture:

```
┌──────────────────────────────────────────────────────────────────────┐
│  Fixed Transparent WebGL2 <canvas> (1 shared WebGLRenderer)          │
│                                                                      │
│   ┌──────────────┐   ┌──────────────┐   ┌────────────────────────┐   │
│   │ ImagePlane 1 │   │ ImagePlane 2 │   │ ScrollSequence Plane   │   │
│   │ (wave-hover) │   │ (depth-2.5d) │   │ (uTexture→uNextTexture)│   │
│   └──────▲───────┘   └──────▲───────┘   └───────────▲────────────┘   │
└──────────┼──────────────────┼───────────────────────┼────────────────┘
           │ synced via getBoundingClientRect() + ResizeObserver       │
┌──────────┴───────┐   ┌──────┴───────┐   ┌───────────┴────────────┐
│ <div class="card">│   │ <div class="card">│ │ <div class="sticky">  │
│  Standard CSS     │   │  Standard CSS     │ │  Standard CSS Layout  │
└───────────────────┘   └───────────────────┘ └───────────────────────┘
```

You style and position normal HTML `<div>` containers with CSS Grid, Flexbox, or Sticky positioning. `ImageStage` measures their rects, aligns Three.js `ShaderMaterial` planes 1:1 in CSS pixels, and disposes every geometry, material, and texture deterministically on unmount.

---

## Key Features

- **Zero Runtime Dependencies**: Only `three` (`>=0.150.0`) is required as a peer dependency. Framework peers (`react`, `vue`, `@angular/core`) are optional.
- **100% SSR-Safe**: Never accesses `window`, `document`, `navigator`, or `WebGLRenderingContext` at import time. Safe for Next.js, Nuxt 3, and Angular Universal.
- **Automatic Graceful Fallback**: Automatically renders crisp standard `<img>` elements (matching `object-fit` and `border-radius`) when WebGL2 is unavailable or `prefers-reduced-motion: reduce` is enabled.
- **Auto-Pausing RAF Loop**: Uses `IntersectionObserver` and `visibilitychange` to pause rendering when all planes are offscreen or the browser tab is hidden.
- **Reference-Counted `TextureCache`**: Deduplicates concurrent loads of the same URL, sets `crossOrigin = 'anonymous'`, supports images, videos (`.mp4`/`.webm`), and paired 2.5D depth maps, and only calls `texture.dispose()` when `refCount` reaches `0`.
- **Zero-Stretch Aspect Fitting + SDF Corners**: CSS-accurate `fit: 'cover' | 'contain'` UV math plus anti-aliased SDF `borderRadius` in pixels.
- **6 Built-in Shader Effects + 4 Scroll Transitions + Custom GLSL Escape Hatch**.

---

## Installation

```bash
npm install threejs-canvas-lite three
```

```bash
# pnpm
pnpm add threejs-canvas-lite three

# yarn
yarn add threejs-canvas-lite three
```

### Subpath Exports

| Import Path | Target | Exports |
| --- | --- | --- |
| `threejs-canvas-lite` | Vanilla JS / TS Core | `ImageStage`, `ImagePlane`, `ScrollSequence`, `AssetCache`, `TextureCache`, `animateTo`, `createUniformAccessor`, math & shader helpers |
| `threejs-canvas-lite/react` | React 18+ | `ImageStageProvider`, `ImagePlane3D`, `ScrollImageSequence`, `Model3D`, `useImagePlane` |
| `threejs-canvas-lite/vue` | Vue 3.3+ | `ImageStageProvider`, `ImagePlane3D`, `ScrollImageSequence`, `Model3D`, `useImagePlane` |
| `threejs-canvas-lite/angular` | Angular 16+ | `ImagePlane3dComponent`, `ScrollImageSequenceComponent`, `Model3dComponent` |
| `threejs-canvas-lite/ktx2` | Optional GPU Texture Plugin | `ktx2Plugin()` — `.ktx2` Basis Universal compressed textures via `KTX2Loader` |
| `threejs-canvas-lite/models` | Optional 3D Model Plugin | `modelsPlugin()`, `computeModelFitTransform` — `.glb`/`.gltf` + optional Draco via `GLTFLoader` |

---

## Core Architecture & Concepts

1. **`ImageStage`**: The single shared WebGL2 renderer, perspective camera (1 world unit = 1 CSS pixel), `TextureCache`, `ResizeObserver`, `IntersectionObserver`, pointer tracker, and scroll-velocity tracker. Create one per page/view (or use `<ImageStageProvider>` in React/Vue).
2. **`ImagePlane`**: A textured WebGL mesh synchronized to a single DOM element's bounding rect. Supports hover damping, 3D tilt, shader presets, custom GLSL, and uniform tweening.
3. **`ScrollSequence`**: Wraps an `ImagePlane` with an array of `images: MediaSource[]`. As scroll `progress` moves from `0` to `1` (either controlled manually or bound to a sticky `trackElement`), it seamlessly interpolates `uTexture -> uNextTexture` on the GPU.
4. **`AssetCache` (`TextureCache`)**: Shared ref-counted GPU asset manager owned by each `ImageStage`, delegating custom extensions (`.ktx2`, `.glb`, `.gltf`) to installed plugins.

---

## Hero Section Recipes

### Recipe 1: Full-Bleed Landing Page Hero (2.5D Depth & Wave Hover)

A split editorial hero with a 2.5D depth-mapped hero visual on the right that reacts to cursor movement—and toggles smoothly to `wave-hover`.

**Vanilla JS / TypeScript**
```ts
import { ImageStage } from "threejs-canvas-lite";

const stage = new ImageStage({ dpr: [1, 2] }).mount(document.body);

const heroPlane = stage.addPlane({
  element: document.querySelector("#hero-visual")!,
  source: {
    color: "/hero-photo.webp",
    depth: "/hero-photo-depth.png", // white = foreground, black = background
  },
  fit: "cover",
  effect: "depth-2.5d",
  borderRadius: 24,
});

// Switch live to wave-hover on interaction
document.querySelector("#toggle-wave")?.addEventListener("click", () => {
  heroPlane.update({ effect: "wave-hover" });
});
```

**React**
```tsx
import { useState } from "react";
import { ImageStageProvider, ImagePlane3D } from "threejs-canvas-lite/react";

export function LandingHero() {
  const [effect, setEffect] = useState<"depth-2.5d" | "wave-hover">("depth-2.5d");

  return (
    <ImageStageProvider>
      <section style={{ display: "grid", gridTemplateColumns: "1fr 1.2fr", gap: 32, alignItems: "center" }}>
        <div>
          <h1>Next-Gen Spatial Web Hero</h1>
          <button onClick={() => setEffect(effect === "depth-2.5d" ? "wave-hover" : "depth-2.5d")}>
            Switch to {effect === "depth-2.5d" ? "Wave Hover" : "2.5D Depth"}
          </button>
        </div>
        <ImagePlane3D
          source={{ color: "/hero-photo.webp", depth: "/hero-photo-depth.png" }}
          fit="cover"
          effect={effect}
          borderRadius={24}
          style={{ width: "100%", aspectRatio: "16 / 10" }}
        />
      </section>
    </ImageStageProvider>
  );
}
```

**Vue 3**
```vue
<script setup lang="ts">
import { ref } from "vue";
import { ImageStageProvider, ImagePlane3D } from "threejs-canvas-lite/vue";

const effect = ref<"depth-2.5d" | "wave-hover">("depth-2.5d");
</script>

<template>
  <ImageStageProvider>
    <section style="display: grid; grid-template-columns: 1fr 1.2fr; gap: 32px; align-items: center">
      <div>
        <h1>Next-Gen Spatial Web Hero</h1>
        <button @click="effect = effect === 'depth-2.5d' ? 'wave-hover' : 'depth-2.5d'">
          Toggle Effect
        </button>
      </div>
      <ImagePlane3D
        :source="{ color: '/hero-photo.webp', depth: '/hero-photo-depth.png' }"
        fit="cover"
        :effect="effect"
        :border-radius="24"
        style="width: 100%; aspect-ratio: 16 / 10"
      />
    </section>
  </ImageStageProvider>
</template>
```

**Angular (Standalone)**
```ts
import { Component } from "@angular/core";
import { ImagePlane3dComponent } from "threejs-canvas-lite/angular";

@Component({
  selector: "app-landing-hero",
  standalone: true,
  imports: [ImagePlane3dComponent],
  template: `
    <section style="display: grid; grid-template-columns: 1fr 1.2fr; gap: 32px; align-items: center">
      <div>
        <h1>Next-Gen Spatial Web Hero</h1>
        <button (click)="effect = effect === 'depth-2.5d' ? 'wave-hover' : 'depth-2.5d'">
          Toggle Effect
        </button>
      </div>
      <image-plane-3d
        [source]="{ color: '/hero-photo.webp', depth: '/hero-photo-depth.png' }"
        fit="cover"
        [effect]="effect"
        [borderRadius]="24"
        style="width: 100%; aspect-ratio: 16 / 10"
      ></image-plane-3d>
    </section>
  `,
})
export class LandingHeroComponent {
  effect: "depth-2.5d" | "wave-hover" = "depth-2.5d";
}
```

---

### Recipe 2: Sticky Apple-Style Scroll Hero

Pin a full-bleed viewport inside a `300vh` scroll track and morph seamlessly between product angles on the GPU as the visitor scrolls:

```tsx
import { useState } from "react";
import { ImageStageProvider, ScrollImageSequence } from "threejs-canvas-lite/react";

export function StickyProductHero() {
  const [trackEl, setTrackEl] = useState<HTMLElement | undefined>();

  return (
    <ImageStageProvider>
      <div
        ref={(el) => {
          if (el && el !== trackEl) setTrackEl(el);
        }}
        style={{ height: "300vh", position: "relative" }}
      >
        <div style={{ position: "sticky", top: 64, height: "80vh" }}>
          <ScrollImageSequence
            images={[
              "/product-front.webp",
              "/product-side.webp",
              "/product-exploded.webp",
            ]}
            trackElement={trackEl}
            transition="wave"
            fit="cover"
            borderRadius={24}
            style={{ width: "100%", height: "100%" }}
          />
        </div>
      </div>
    </ImageStageProvider>
  );
}
```

---

### Recipe 3: E-Commerce Hero with `.ktx2` Textures & Interactive `.glb` 3D Model

Keep your core bundle lightweight and opt in to GPU-compressed `.ktx2` textures (`threejs-canvas-lite/ktx2`) and interactive `.glb` product models (`threejs-canvas-lite/models`) via `stage.use()`:

```tsx
import { ImageStageProvider, ImagePlane3D, Model3D } from "threejs-canvas-lite/react";
import { ktx2Plugin } from "threejs-canvas-lite/ktx2";
import { modelsPlugin } from "threejs-canvas-lite/models";

const plugins = [
  ktx2Plugin({ transcoderPath: "/basis/" }),
  modelsPlugin({ dracoPath: "/draco/" }),
];

export function EcommerceHero() {
  return (
    <ImageStageProvider plugins={plugins}>
      <section style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 32 }}>
        {/* GPU-compressed .ktx2 studio backdrop */}
        <ImagePlane3D
          source="/studio-backdrop.ktx2"
          fit="cover"
          effect="parallax"
          borderRadius={24}
          style={{ width: "100%", height: 480 }}
        />

        {/* Auto-fitted .glb 3D product with auto-rotate & pointer tilt */}
        <Model3D
          source="/sneaker.glb"
          autoRotate={0.75}
          tilt3d
          animation={true}
          style={{ width: "100%", height: 480 }}
        />
      </section>
    </ImageStageProvider>
  );
}
```

---

## Optional Subpath Plugins (`stage.use()`)

Because `threejs-canvas-lite` marks `"sideEffects": false` and isolates optional loaders under dedicated subpath exports, importing `threejs-canvas-lite` never bundles `KTX2Loader`, `GLTFLoader`, or `DRACOLoader`.

```ts
import { ImageStage } from "threejs-canvas-lite";
import { ktx2Plugin } from "threejs-canvas-lite/ktx2";
import { modelsPlugin } from "threejs-canvas-lite/models";

const stage = new ImageStage()
  .use(ktx2Plugin({ transcoderPath: "/basis/" }))
  .use(modelsPlugin({ dracoPath: "/draco/" }))
  .mount(document.body);

// .ktx2 textures load transparently through ImagePlane / ScrollSequence
stage.addPlane({ element: cardEl, source: "/hero.ktx2", effect: "wave-hover" });

// .glb / .gltf models auto-fit their Box3 bounds to the DOM element rect
const model = stage.addModel(modelEl, {
  source: "/product.glb",
  autoRotate: true,
  tilt3d: true,
  animation: true, // plays first AnimationClip via THREE.AnimationMixer
});

// stage.destroy() automatically disposes KTX2 transcoder workers, Draco decoders, and cached models
stage.destroy();
```

| `Model3D` / `stage.addModel()` Option | Type | Default | Description |
| --- | --- | --- | --- |
| `source` | `string` | **required** | `.glb` / `.gltf` URL (or `data:model/gltf-binary;base64,...`). |
| `autoRotate` | `boolean \| number` | `true` | Continuous Y-axis spin (`true` = `0.65 rad/s`, or custom speed). |
| `tilt3d` | `boolean` | `true` | Smoothly damped pointer tilt when hovering the element. |
| `tiltStrength` | `number` | `0.55` | Maximum pointer tilt angle in radians. |
| `scale` | `number` | `1` | Additional uniform scale multiplier after `Box3` auto-fit. |
| `padding` | `number` | `0.78` | Fraction of the DOM element's min dimension occupied by the model. |
| `animation` | `boolean \| number \| string` | `undefined` | Plays first clip (`true`), clip by index, or clip by name via `AnimationMixer`. |
| `onLoad` | `(info: { animations, source }) => void` | `undefined` | Fired when the `.glb` / `.gltf` model is ready. |
| `onHoverChange` | `(hovered: boolean) => void` | `undefined` | Fired when the pointer enters or leaves the model's DOM rect. |

---

## Framework Integration Guides

### 1. Vanilla JS / TypeScript

```html
<div id="hero" style="width: 640px; height: 400px"></div>

<div id="track" style="height: 300vh; position: relative">
  <div style="position: sticky; top: 48px; height: 70vh">
    <div id="sequence" style="width: 100%; height: 100%"></div>
  </div>
</div>
```

```ts
import { ImageStage } from "threejs-canvas-lite";

// 1. Mount one shared WebGL2 canvas
const stage = new ImageStage({ dpr: [1, 2] }).mount(document.body);

// 2. Attach an interactive WebGL plane to any DOM element
const heroPlane = stage.addPlane({
  element: document.getElementById("hero")!,
  source: "/images/hero.webp",
  fit: "cover",
  effect: "wave-hover",
  borderRadius: 16,
  onLoad: ({ width, height }) => console.log(`Loaded ${width}x${height}`),
  onHoverChange: (hovered) => console.log("Hovered:", hovered),
});

// 3. Attach a multi-image sticky scroll sequence
const seq = stage.addScrollSequence({
  element: document.getElementById("sequence")!,
  trackElement: document.getElementById("track")!,
  images: ["/images/frame-1.webp", "/images/frame-2.webp", "/images/frame-3.webp"],
  fit: "cover",
  transition: "wave",
  borderRadius: 20,
});

// 4. Dynamically update props at any time
heroPlane.update({ effect: "rgb-shift", borderRadius: 24 });
seq.update({ transition: "zoom" });

// 5. Inspect live GPU memory (0 leaked geometries/textures after removal)
console.log(stage.getMemoryInfo()); // { geometries: 2, textures: 4, programs: 1 }

// 6. Deterministic cleanup
window.addEventListener("beforeunload", () => {
  stage.removePlane(heroPlane);
  stage.removeScrollSequence(seq);
  stage.destroy();
});
```

---

### 2. React & Next.js (SSR)

Wrap your page or section in `<ImageStageProvider>` and render `<ImagePlane3D />` or `<ScrollImageSequence />` anywhere inside it. In Next.js App Router, mark the component with `"use client"`.

```tsx
"use client";

import { useRef, useState } from "react";
import {
  ImageStageProvider,
  ImagePlane3D,
  ScrollImageSequence,
  useImagePlane,
} from "threejs-canvas-lite/react";

export function GalleryPage() {
  const [hovered, setHovered] = useState(false);
  const [trackEl, setTrackEl] = useState<HTMLElement | undefined>(undefined);

  return (
    <ImageStageProvider dpr={[1, 2]}>
      {/* Standard GPU Image Card */}
      <ImagePlane3D
        source="/images/mountain.webp"
        fit="cover"
        effect="tilt-3d"
        borderRadius={16}
        onHoverChange={setHovered}
        style={{ width: "100%", maxWidth: 520, aspectRatio: "16 / 10" }}
      />
      <p>Card hovered: {hovered ? "Yes" : "No"}</p>

      {/* 2.5D Depth Map Portrait */}
      <ImagePlane3D
        source={{
          color: "/images/portrait.webp",
          depth: "/images/portrait-depth.png",
        }}
        fit="cover"
        effect="depth-2.5d"
        borderRadius={16}
        style={{ width: "100%", maxWidth: 520, aspectRatio: "16 / 10" }}
      />

      {/* 300vh Sticky Scroll Sequence */}
      <div
        ref={(el) => {
          if (el && el !== trackEl) setTrackEl(el);
        }}
        style={{ height: "300vh", position: "relative" }}
      >
        <div style={{ position: "sticky", top: 64, height: "70vh" }}>
          <ScrollImageSequence
            images={["/images/1.webp", "/images/2.webp", "/images/3.webp"]}
            trackElement={trackEl}
            transition="dissolve"
            fit="cover"
            borderRadius={20}
            style={{ width: "100%", height: "100%" }}
          />
        </div>
      </div>
    </ImageStageProvider>
  );
}
```

#### Using the `useImagePlane` Hook Directly

```tsx
function CustomCard() {
  const ref = useRef<HTMLDivElement>(null);
  const planeRef = useImagePlane(ref, {
    source: "/images/card.webp",
    effect: "wave-hover",
    borderRadius: 12,
  });

  return (
    <div
      ref={ref}
      onClick={() => planeRef.current?.animateUniforms({ uHover: 1 }, { duration: 0.4 })}
      style={{ width: 400, height: 260 }}
    />
  );
}
```

---

### 3. Vue 3 & Nuxt 3

`ImageStageProvider` uses Vue's `provide` / `inject` to share one `ImageStage` across all descendant `ImagePlane3D` and `ScrollImageSequence` components.

```vue
<script setup lang="ts">
import { ref } from "vue";
import {
  ImageStageProvider,
  ImagePlane3D,
  ScrollImageSequence,
} from "threejs-canvas-lite/vue";

const trackRef = ref<HTMLElement | undefined>(undefined);
const transition = ref<"dissolve" | "wipe" | "zoom" | "wave">("wave");

function onPlaneLoad(info: { width: number; height: number }) {
  console.log("Texture loaded:", info.width, info.height);
}
</script>

<template>
  <ImageStageProvider>
    <ImagePlane3D
      source="/images/aurora.webp"
      fit="cover"
      effect="parallax"
      :border-radius="16"
      :on-load="onPlaneLoad"
      style="width: 520px; height: 320px"
    />

    <div ref="trackRef" style="height: 300vh; position: relative">
      <div style="position: sticky; top: 64px; height: 70vh">
        <ScrollImageSequence
          :images="['/images/1.webp', '/images/2.webp', '/images/3.webp']"
          :track-element="trackRef"
          :transition="transition"
          fit="cover"
          :border-radius="20"
          style="width: 100%; height: 100%"
        />
      </div>
    </div>
  </ImageStageProvider>
</template>
```

#### Using the `useImagePlane` Composable

```ts
import { ref } from "vue";
import { useImagePlane } from "threejs-canvas-lite/vue";

const el = ref<HTMLElement | null>(null);
const plane = useImagePlane(el, () => ({
  source: "/images/card.webp",
  effect: "rgb-shift",
  borderRadius: 12,
}));
```

---

### 4. Angular 16–19 (Standalone)

Both `<image-plane-3d>` and `<scroll-image-sequence>` are **standalone Angular components** that automatically run the WebGL RAF loop outside Angular's change detection via `NgZone.runOutsideAngular`, eliminating zone churn on scroll and pointer movement. Events (`onLoad`, `onHoverChange`) re-enter `NgZone` cleanly so template bindings update as expected.

```ts
import { Component } from "@angular/core";
import {
  ImagePlane3dComponent,
  ScrollImageSequenceComponent,
} from "threejs-canvas-lite/angular";

@Component({
  selector: "app-showcase",
  standalone: true,
  imports: [ImagePlane3dComponent, ScrollImageSequenceComponent],
  template: `
    <image-plane-3d
      source="/images/hero.webp"
      fit="cover"
      effect="wave-hover"
      [borderRadius]="16"
      (onHoverChange)="hovered = $event"
      style="width: 520px; height: 320px"
    ></image-plane-3d>

    <div #scrollTrack style="height: 300vh; position: relative">
      <div style="position: sticky; top: 64px; height: 70vh">
        <scroll-image-sequence
          [images]="images"
          [trackElement]="scrollTrack"
          fit="cover"
          transition="wipe"
          [borderRadius]="20"
          style="width: 100%; height: 100%"
        ></scroll-image-sequence>
      </div>
    </div>
  `,
})
export class ShowcaseComponent {
  hovered = false;
  images = ["/images/1.webp", "/images/2.webp", "/images/3.webp"];
}
```

---

## Built-in Shader Effects (`effect`)

| Preset | Visual Behavior | Interactive Inputs |
| --- | --- | --- |
| `'none'` | Crisp aspect-fitted image/video plane with anti-aliased SDF rounded corners. | `fit`, `borderRadius` |
| `'parallax'` | Scroll-linked vertical/horizontal UV parallax + smooth scroll-velocity Z-bend in vertex shader. | Scroll position & velocity, `parallaxStrength` |
| `'wave-hover'` | Radial sinusoidal ripple emanating from the cursor + subtle hover zoom. | `uMouse`, `uHover`, `uTime` |
| `'rgb-shift'` | Chromatic aberration R/G/B channel split driven by pointer offset and scroll velocity. | `uMouse`, `uHover`, `uScrollVelocity` |
| `'tilt-3d'` | Smoothly damped 3D perspective card rotation (`rotateX`, `rotateY`, `z` lift) + subtle specular sheen. | `uMouse`, `uHover`, `tiltStrength` |
| `'depth-2.5d'` | 3D photo parallax displacement using a paired grayscale depth map (`{ color, depth }`). | `uDepthMap`, `uMouse`, `depthStrength` |

---

## Scroll Transitions (`transition`)

Used by `ScrollSequence` / `<ScrollImageSequence>` when interpolating between `uTexture` and `uNextTexture` across `progress` (`0` to `1`):

| Mode | Description |
| --- | --- |
| `'dissolve'` | Smooth crossfade between consecutive images. |
| `'wipe'` | Angled directional soft-edge wipe across the viewport. |
| `'zoom'` | Current frame zooms out while the next frame zooms in seamlessly. |
| `'wave'` | Sinusoidal wave-front distortion sweep between frames. |

---

## Complete API & Properties Reference

### `ImageStage`

```ts
const stage = new ImageStage(options?: ImageStageOptions);
```

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `dpr` | `[number, number]` | `[1, 2]` | Clamped device pixel ratio range `[min, max]`. |
| `antialias` | `boolean` | `true` | Enable WebGL MSAA antialiasing. |
| `alpha` | `boolean` | `true` | Transparent WebGL canvas background. |
| `powerPreference` | `WebGLPowerPreference` | `'high-performance'` | GPU power preference hint. |
| `respectReducedMotion` | `boolean` | `true` | Falls back to static `<img>` elements if `prefers-reduced-motion: reduce` is active. |

**Methods & Properties:**
- `stage.mount(container?: HTMLElement): this` — Lazily initializes WebGL2 and mounts the shared canvas (defaults to `document.body`). Safe no-op in SSR/Node.
- `stage.addPlane(options: ImagePlaneOptions): ImagePlane` — Registers a DOM-synced WebGL plane.
- `stage.removePlane(plane: ImagePlane): void` — Unobserves and disposes a plane's geometry, material, and texture references.
- `stage.addScrollSequence(options: ScrollSequenceOptions): ScrollSequence` — Registers a multi-image scroll sequence.
- `stage.removeScrollSequence(sequence: ScrollSequence): void` — Disposes the sequence and releases all preloaded textures.
- `stage.getMemoryInfo(): { geometries: number; textures: number; programs: number }` — Live readout from `THREE.WebGLRenderer.info.memory`.
- `stage.destroy(): void` — Cancels RAF, disconnects observers, removes listeners, disposes all planes/textures, removes the `<canvas>`, and calls `renderer.dispose()`.

---

### `ImagePlane3D` / `stage.addPlane()`

| Prop / Option | Type | Default | Description |
| --- | --- | --- | --- |
| `source` | `MediaSource` | **required** | Image/video URL or `{ color, depth?, placeholder? }`. |
| `nextSource` | `MediaSource` | `undefined` | Optional secondary source for manual transitions via `progress`. |
| `fit` | `'cover' \| 'contain'` | `'cover'` | CSS-style UV aspect-ratio fitting without distortion. |
| `effect` | `EffectPreset` | `'none'` | One of `'none'`, `'parallax'`, `'wave-hover'`, `'rgb-shift'`, `'tilt-3d'`, `'depth-2.5d'`. |
| `borderRadius` | `number` | `0` | Anti-aliased SDF corner radius in CSS pixels. |
| `progress` | `number` | `0` | Transition blend progress (`0` to `1`). |
| `transition` | `TransitionMode` | `'dissolve'` | `'dissolve'`, `'wipe'`, `'zoom'`, or `'wave'`. |
| `parallaxStrength` | `number` | `0.14` | Parallax travel intensity (for `effect="parallax"`). |
| `tiltStrength` | `number` | `0.22` | Max tilt radians (for `effect="tilt-3d"`). |
| `depthStrength` | `number` | `0.045` | Depth UV displacement strength (for `effect="depth-2.5d"`). |
| `fragmentShader` | `string` | built-in | Custom GLSL fragment shader (escape hatch). |
| `vertexShader` | `string` | built-in | Custom GLSL vertex shader override. |
| `uniforms` | `Record<string, unknown>` | `undefined` | Custom uniforms merged with the built-in uniforms. |
| `onLoad` | `(info: { width, height, source }) => void` | `undefined` | Fired when the primary texture loads. |
| `onHoverChange` | `(hovered: boolean) => void` | `undefined` | Fired when the pointer enters or leaves the plane. |

---

### `ScrollImageSequence` / `stage.addScrollSequence()`

| Prop / Option | Type | Default | Description |
| --- | --- | --- | --- |
| `images` | `MediaSource[]` | **required** | Ordered array of images/videos to transition across. |
| `trackElement` | `HTMLElement` | `undefined` | Optional tall scroll container (e.g. `300vh`) to auto-drive `progress` (`0..1`) on scroll. |
| `progress` | `number` | `0` | Manual normalized progress (`0` to `1`) if not using `trackElement`. |
| `transition` | `TransitionMode` | `'dissolve'` | `'dissolve'`, `'wipe'`, `'zoom'`, or `'wave'`. |
| `fit` | `'cover' \| 'contain'` | `'cover'` | CSS-style UV aspect fitting. |
| `effect` | `EffectPreset` | `'none'` | Optional shader preset layered on top of the sequence. |
| `borderRadius` | `number` | `0` | SDF rounded corner radius in CSS pixels. |
| `onLoad` | `(info: { width, height, source }) => void` | `undefined` | Fired when the initial frame loads. |
| `onHoverChange` | `(hovered: boolean) => void` | `undefined` | Fired when pointer hover state changes. |

---

### `MediaSource` Formats (Images, Video & 2.5D Depth Maps)

`TextureCache` automatically handles:
- **Raster & Vector Images**: `.webp`, `.avif`, `.jpg`, `.jpeg`, `.png`, `.svg`, `data:` URIs, `blob:` URLs.
- **HTML5 Video Textures**: `.mp4`, `.webm` (auto-configured with `muted`, `loop`, `playsInline`, `crossOrigin = 'anonymous'`).
- **Paired 2.5D Depth Maps**:
  ```ts
  source={{
    color: "/photos/portrait.webp",
    depth: "/photos/portrait-depth.png", // white = foreground, black = background
    placeholder: "/photos/portrait-blur.jpg",
  }}
  ```

---

### `Animator` & GSAP / Motion Integration

Use the built-in zero-dependency tween runner or expose any scalar uniform to GSAP / Motion:

```ts
import { animateTo } from "threejs-canvas-lite";

// Built-in tween runner (supports linear, easeInQuad, easeOutQuad, easeInOutQuad, easeOutCubic, easeInOutCubic, easeOutQuart, easeOutExpo, or custom fn)
const anim = plane.animateUniforms(
  { uProgress: 1 },
  { duration: 0.65, easing: "easeOutExpo" },
);
await anim.finished;

// GSAP / Motion compatible numeric accessor
const progressAccessor = plane.getUniformAccessor("uProgress");
if (progressAccessor) {
  // Works with GSAP: gsap.to(progressAccessor, { value: 1, duration: 0.8 });
  // Or built-in animateTo:
  animateTo(progressAccessor, { value: 1 }, { duration: 0.8, easing: "easeInOutCubic" });
}
```

---

## Custom GLSL Shader Escape Hatch

Pass any `fragmentShader` string and `threejs-canvas-lite` automatically injects and keeps all standard uniforms updated every frame:

| Uniform | GLSL Type | Description |
| --- | --- | --- |
| `uTexture` | `sampler2D` | Primary media texture. |
| `uNextTexture` | `sampler2D` | Secondary transition texture. |
| `uDepthMap` | `sampler2D` | Grayscale 2.5D depth map (when provided). |
| `uProgress` | `float` | Transition progress (`0.0` to `1.0`). |
| `uHover` | `float` | Smoothly damped hover factor (`0.0` to `1.0`). |
| `uMouse` | `vec2` | Smoothly damped pointer UV inside the plane (`[0..1]`). |
| `uScrollVelocity` | `float` | Smoothly decaying vertical scroll velocity. |
| `uTime` | `float` | Elapsed time in seconds. |
| `uResolution` | `vec2` | Plane dimensions `[width, height]` in CSS pixels. |
| `uRadius` | `float` | Border radius in CSS pixels. |

```ts
import * as THREE from "three";

stage.addPlane({
  element: document.getElementById("custom-card")!,
  source: "/images/artwork.webp",
  borderRadius: 20,
  uniforms: {
    uAccent: new THREE.Color("#6ee7b7"),
  },
  fragmentShader: /* glsl */ `
    uniform vec3 uAccent;

    void main() {
      float dist = distance(vUv, uMouse);
      float pulse = 0.5 + 0.5 * sin(uTime * 2.5 - dist * 12.0);
      vec4 tex = texture2D(uTexture, vUv);
      float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
      vec3 duotone = mix(vec3(0.05, 0.08, 0.16), uAccent, luma);
      vec3 color = mix(tex.rgb, duotone, 0.35 + 0.45 * uHover * pulse);

      // Anti-aliased SDF rounded corners
      vec2 p = (vUv - 0.5) * uResolution;
      vec2 halfSize = uResolution * 0.5;
      float r = min(uRadius, min(halfSize.x, halfSize.y));
      vec2 q = abs(p) - halfSize + vec2(r);
      float sdf = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
      float alpha = 1.0 - smoothstep(-0.75, 0.75, sdf);

      if (alpha < 0.001) discard;
      gl_FragColor = vec4(color, alpha);
    }
  `,
});
```

---

## Accessibility, SSR & Performance

- **Reduced Motion**: When `prefers-reduced-motion: reduce` is enabled (and `respectReducedMotion` is `true`, the default), `ImageStage` skips WebGL initialization and renders crisp static `<img>` tags inside your placeholder containers.
- **Zero-Context Fallback**: If a browser or headless environment lacks WebGL2, the engine transparently falls back to `<img>` elements without throwing.
- **Offscreen & Hidden Tab Pausing**: When every registered plane is outside the `IntersectionObserver` viewport margin or `document.hidden` is `true`, the RAF loop halts completely (0% GPU/CPU usage).
- **Zero GPU Leaks**: Every `.removePlane()`, `.removeScrollSequence()`, and `.destroy()` decrements `TextureCache` ref counts and disposes geometries, materials, and unreferenced textures.

---

## Running the Multi-Framework Playground Locally

The repository includes an isolated Vite playground (`playground/`) featuring a top **Framework Switcher** (`Vanilla` | `React` | `Vue 3` | `Angular`), offline procedural canvas textures, all 6 presets, a `300vh` sticky `ScrollImageSequence`, a custom GLSL card, and a live `WebGLRenderer.info.memory` badge verifying `0` leaked geometries/textures on tab unmount.

```bash
git clone https://github.com/mkkotcherla/threejs-canvas-lite.git
cd threejs-canvas-lite
npm install

npm run dev        # Start the multi-framework Vite playground
npm run test       # Run Vitest unit & lifecycle tests
npm run typecheck  # Strict TypeScript check
npm run lint       # Biome lint & format check
npm run build      # Build dual ESM (.mjs) + CJS (.cjs) + .d.mts/.d.cts via tsdown
npm run dev:build  # Production build of the playground
```

---

## Author & License

**Author:** Kotcherla Murali Krishna ([github.com/mkkotcherla](https://github.com/mkkotcherla))  
**License:** [MIT](./LICENSE)

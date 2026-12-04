import type { ImageStage, ModelHandle } from "threejs-canvas-lite";
import { getPlaygroundAssets } from "./assets.js";

type HeroMode = "depth" | "scroll" | "model";

export function mountHeroShowcase(root: HTMLElement, stage: ImageStage): () => void {
  const assets = getPlaygroundAssets();

  root.innerHTML = `
    <section class="hero-showcase">
      <div class="hero-grid">
        <div class="hero-copy">
          <div class="hero-eyebrow">Hero Section Showcase · Single Shared WebGL2 Stage</div>
          <h1 class="hero-title">GPU-Accelerated 2.5D Images, Scroll Morphs &amp; 3D Models.</h1>
          <p class="hero-subtitle">
            Drop DOM-synced WebGL planes, sticky scroll transitions, and <code>.glb</code> product models
            into any Vanilla, React, Vue 3, or Angular landing page—with zero runtime dependencies.
          </p>
          <div class="hero-modes" data-hero-modes>
            <button type="button" class="pill active" data-mode="depth">1. 2.5D Depth + Emblem</button>
            <button type="button" class="pill" data-mode="scroll">2. Sticky Scroll Morph</button>
            <button type="button" class="pill" data-mode="model">3. Interactive 3D Model</button>
          </div>
          <div class="hero-actions">
            <a class="cta-primary" href="#framework-demos">Explore Framework Demos ↓</a>
            <a class="cta-secondary" href="https://github.com/mkkotcherla/threejs-canvas-lite" target="_blank" rel="noreferrer">GitHub Docs</a>
          </div>
        </div>
        <div class="hero-visual-col" data-hero-visual></div>
      </div>
    </section>
  `;

  const rawVisualCol = root.querySelector<HTMLElement>("[data-hero-visual]");
  const modeBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-mode]"));
  if (!rawVisualCol) return () => {};
  const visualCol: HTMLElement = rawVisualCol;

  let activeCleanup: (() => void) | null = null;
  let currentMode: HeroMode | null = null;

  function setHeroMode(mode: HeroMode): void {
    if (currentMode === mode) return;
    activeCleanup?.();
    activeCleanup = null;
    currentMode = mode;

    for (const btn of modeBtns) {
      btn.classList.toggle("active", btn.dataset.mode === mode);
    }

    if (mode === "depth") {
      visualCol.innerHTML = `
        <div class="hero-stage-card">
          <div class="hero-depth-target" data-depth-target></div>
          <div class="hero-emblem-badge" data-emblem-target title="Procedural .glb 3D Product Emblem"></div>
          <button type="button" class="hero-effect-toggle" data-effect-toggle>Effect: depth-2.5d (Click for wave-hover)</button>
        </div>
      `;
      const depthEl = visualCol.querySelector<HTMLElement>("[data-depth-target]");
      const emblemEl = visualCol.querySelector<HTMLElement>("[data-emblem-target]");
      const toggleBtn = visualCol.querySelector<HTMLButtonElement>("[data-effect-toggle]");
      if (!depthEl || !emblemEl || !toggleBtn) return;

      let useWave = false;
      const plane = stage.addPlane({
        element: depthEl,
        source: assets.depthPair,
        fit: "cover",
        effect: "depth-2.5d",
        borderRadius: 20,
      });
      const emblem: ModelHandle = stage.addModel(emblemEl, {
        source: assets.modelGlbUrl,
        autoRotate: 0.9,
        tilt3d: true,
        padding: 0.88,
      });

      const onToggle = () => {
        useWave = !useWave;
        plane.update({ effect: useWave ? "wave-hover" : "depth-2.5d" });
        toggleBtn.textContent = useWave
          ? "Effect: wave-hover (Click for depth-2.5d)"
          : "Effect: depth-2.5d (Click for wave-hover)";
      };
      toggleBtn.addEventListener("click", onToggle);

      activeCleanup = () => {
        toggleBtn.removeEventListener("click", onToggle);
        stage.removePlane(plane);
        stage.removeModel(emblem);
        visualCol.innerHTML = "";
      };
    } else if (mode === "scroll") {
      visualCol.innerHTML = `
        <div class="hero-scroll-track" data-hero-track>
          <div class="hero-scroll-sticky">
            <div class="hero-scroll-viewport" data-hero-seq></div>
            <span class="hero-hint">Scroll page to morph hero product visuals (wave transition)</span>
          </div>
        </div>
      `;
      const trackEl = visualCol.querySelector<HTMLElement>("[data-hero-track]");
      const seqEl = visualCol.querySelector<HTMLElement>("[data-hero-seq]");
      if (!trackEl || !seqEl) return;

      const seq = stage.addScrollSequence({
        element: seqEl,
        trackElement: trackEl,
        images: [...assets.cards],
        fit: "cover",
        transition: "wave",
        borderRadius: 20,
      });

      activeCleanup = () => {
        stage.removeScrollSequence(seq);
        visualCol.innerHTML = "";
      };
    } else {
      visualCol.innerHTML = `
        <div class="hero-stage-card hero-model-card">
          <div class="hero-model-target" data-hero-model></div>
          <span class="hero-hint">Move cursor over model · modelsPlugin() + autoRotate + tilt-3d</span>
        </div>
      `;
      const modelEl = visualCol.querySelector<HTMLElement>("[data-hero-model]");
      if (!modelEl) return;

      const model = stage.addModel(modelEl, {
        source: assets.modelGlbUrl,
        autoRotate: 0.7,
        tilt3d: true,
        tiltStrength: 0.85,
        padding: 0.82,
      });

      activeCleanup = () => {
        stage.removeModel(model);
        visualCol.innerHTML = "";
      };
    }
  }

  const handlers: Array<[HTMLButtonElement, () => void]> = [];
  for (const btn of modeBtns) {
    const mode = btn.dataset.mode as HeroMode;
    const fn = () => setHeroMode(mode);
    btn.addEventListener("click", fn);
    handlers.push([btn, fn]);
  }

  setHeroMode("depth");

  return () => {
    for (const [btn, fn] of handlers) {
      btn.removeEventListener("click", fn);
    }
    activeCleanup?.();
    activeCleanup = null;
    root.innerHTML = "";
  };
}

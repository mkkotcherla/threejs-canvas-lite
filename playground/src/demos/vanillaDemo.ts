import * as THREE from "three";
import type { ImageStage, TransitionMode } from "threejs-canvas-lite";
import { CUSTOM_GLSL_FRAGMENT, getPlaygroundAssets } from "../assets.js";

const TRANSITIONS: TransitionMode[] = ["dissolve", "wipe", "zoom", "wave"];

export function mountVanillaDemo(root: HTMLElement, stage: ImageStage): () => void {
  const assets = getPlaygroundAssets();
  const planes: ReturnType<ImageStage["addPlane"]>[] = [];

  root.innerHTML = `
    <section class="hero">
      <h1>Vanilla JS Core Engine</h1>
      <p>Single shared WebGL2 canvas synchronized to DOM rects via ResizeObserver &amp; IntersectionObserver.</p>
    </section>
    <div class="grid" data-grid></div>
    <section class="scroll-section">
      <div class="scroll-header">
        <div>
          <h2 style="margin:0">300vh Sticky ScrollImageSequence</h2>
          <p style="margin:4px 0 0;color:var(--muted);font-size:14px">Scroll through 3 GPU-interpolated frames with switchable transition shaders.</p>
        </div>
        <div class="transition-pills" data-pills></div>
      </div>
      <div class="scroll-track" data-track>
        <div class="scroll-sticky">
          <div class="scroll-viewport" data-seq></div>
        </div>
      </div>
    </section>
    <section class="custom-section">
      <h2 style="margin:0 0 8px">Custom GLSL Escape Hatch</h2>
      <p style="margin:0 0 16px;color:var(--muted);font-size:14px">Custom fragmentShader with auto-injected uTexture, uHover, uMouse, uTime, uResolution, and uRadius.</p>
      <div class="custom-stage" data-custom></div>
    </section>
  `;

  const grid = root.querySelector<HTMLElement>("[data-grid]");
  const track = root.querySelector<HTMLElement>("[data-track]");
  const seqEl = root.querySelector<HTMLElement>("[data-seq]");
  const pills = root.querySelector<HTMLElement>("[data-pills]");
  const customEl = root.querySelector<HTMLElement>("[data-custom]");
  if (!grid || !track || !seqEl || !pills || !customEl) return () => {};

  for (const preset of assets.presets) {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
      <div class="card-stage"></div>
      <div class="card-meta"><code>effect="${preset.effect}"</code><span>${preset.label}</span></div>
    `;
    grid.appendChild(card);
    const target = card.querySelector<HTMLElement>(".card-stage");
    if (!target) continue;
    planes.push(
      stage.addPlane({
        element: target,
        source: preset.source,
        fit: "cover",
        effect: preset.effect,
        borderRadius: 12,
      }),
    );
  }

  let activeTransition: TransitionMode = "dissolve";
  const seq = stage.addScrollSequence({
    element: seqEl,
    trackElement: track,
    images: [...assets.cards],
    fit: "cover",
    borderRadius: 20,
    transition: activeTransition,
  });

  const pillHandlers: Array<[HTMLButtonElement, () => void]> = [];
  for (const mode of TRANSITIONS) {
    const btn = document.createElement("button");
    btn.className = `pill ${mode === activeTransition ? "active" : ""}`;
    btn.textContent = mode;
    const onClick = () => {
      activeTransition = mode;
      seq.update({ transition: mode });
      for (const [b] of pillHandlers) {
        b.classList.toggle("active", b.textContent === mode);
      }
    };
    btn.addEventListener("click", onClick);
    pillHandlers.push([btn, onClick]);
    pills.appendChild(btn);
  }

  planes.push(
    stage.addPlane({
      element: customEl,
      source: assets.cards[2],
      fit: "cover",
      borderRadius: 20,
      fragmentShader: CUSTOM_GLSL_FRAGMENT,
      uniforms: { uAccent: new THREE.Color("#6ee7b7") },
    }),
  );

  return () => {
    for (const [btn, fn] of pillHandlers) {
      btn.removeEventListener("click", fn);
    }
    stage.removeScrollSequence(seq);
    for (const plane of planes) {
      stage.removePlane(plane);
    }
    root.innerHTML = "";
  };
}

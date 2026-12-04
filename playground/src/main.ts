import "./styles.css";
import { ImageStage } from "threejs-canvas-lite";
import { ktx2Plugin } from "threejs-canvas-lite/ktx2";
import { modelsPlugin } from "threejs-canvas-lite/models";
import { mountAngularDemo } from "./demos/angularDemo.js";
import { mountReactDemo } from "./demos/reactDemo.js";
import { mountVanillaDemo } from "./demos/vanillaDemo.js";
import { mountVueDemo } from "./demos/vueDemo.js";
import { mountHeroShowcase } from "./heroShowcase.js";

type FrameworkTab = "vanilla" | "react" | "vue" | "angular";

const TABS: Array<{ id: FrameworkTab; label: string }> = [
  { id: "vanilla", label: "Vanilla" },
  { id: "react", label: "React" },
  { id: "vue", label: "Vue 3" },
  { id: "angular", label: "Angular" },
];

const appRoot = document.getElementById("app");
if (!appRoot) throw new Error("Missing #app container");
appRoot.innerHTML = `
  <header class="topbar">
    <div class="brand">
      threejs-canvas-lite <span>v0.1.0</span>
    </div>
    <nav class="tabs" data-tabs></nav>
    <div class="memory-badge" data-memory>
      <span class="memory-dot"></span>
      <span data-mem-live>Geometries: 0 · Textures: 0</span>
      <span class="leaks-zero" data-mem-unmount>(Unmount check: 0 / 0)</span>
    </div>
  </header>
  <main class="main-shell">
    <div data-hero-root></div>
    <div id="framework-demos" data-demo-root></div>
  </main>
`;

function requireEl(parent: ParentNode, selector: string): HTMLElement {
  const el = parent.querySelector<HTMLElement>(selector);
  if (!el) throw new Error(`Missing playground element: ${selector}`);
  return el;
}

const tabsEl = requireEl(appRoot, "[data-tabs]");
const heroRoot = requireEl(appRoot, "[data-hero-root]");
const demoRoot = requireEl(appRoot, "[data-demo-root]");
const memLiveEl = requireEl(appRoot, "[data-mem-live]");
const memUnmountEl = requireEl(appRoot, "[data-mem-unmount]");

const sharedStage = new ImageStage({ dpr: [1, 2] })
  .use(ktx2Plugin())
  .use(modelsPlugin())
  .mount(document.body);

const unmountHero = mountHeroShowcase(heroRoot, sharedStage);

let activeTab: FrameworkTab | null = null;
let unmountActive: (() => void) | null = null;

function refreshMemoryBadge(): void {
  const mem = sharedStage.getMemoryInfo();
  memLiveEl.textContent = `Geometries: ${mem.geometries} · Textures: ${mem.textures}`;
}

function switchTab(next: FrameworkTab): void {
  if (activeTab === next) return;

  const beforeTabMem = sharedStage.getMemoryInfo();
  if (unmountActive) {
    unmountActive();
    unmountActive = null;
    const afterUnmount = sharedStage.getMemoryInfo();
    const freedGeom = Math.max(0, beforeTabMem.geometries - afterUnmount.geometries);
    const freedTex = Math.max(0, beforeTabMem.textures - afterUnmount.textures);
    memUnmountEl.textContent = `(Freed: ${freedGeom} geom / ${freedTex} tex · Active: ${afterUnmount.geometries}/${afterUnmount.textures})`;
  }

  activeTab = next;
  for (const btn of tabsEl.querySelectorAll<HTMLButtonElement>("button")) {
    btn.classList.toggle("active", btn.dataset.tab === next);
  }

  if (next === "vanilla") {
    unmountActive = mountVanillaDemo(demoRoot, sharedStage);
  } else if (next === "react") {
    unmountActive = mountReactDemo(demoRoot, sharedStage);
  } else if (next === "vue") {
    unmountActive = mountVueDemo(demoRoot, sharedStage);
  } else {
    unmountActive = mountAngularDemo(demoRoot, sharedStage);
  }

  refreshMemoryBadge();
}

for (const tab of TABS) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "tab-btn";
  btn.dataset.tab = tab.id;
  btn.textContent = tab.label;
  btn.addEventListener("click", () => switchTab(tab.id));
  tabsEl.appendChild(btn);
}

const memTimer = window.setInterval(refreshMemoryBadge, 250);
window.addEventListener("beforeunload", () => {
  window.clearInterval(memTimer);
  unmountActive?.();
  unmountHero();
  sharedStage.destroy();
});

switchTab("vanilla");

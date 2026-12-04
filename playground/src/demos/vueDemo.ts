import * as THREE from "three";
import type { ImageStage, TransitionMode } from "threejs-canvas-lite";
import { ImagePlane3D, ImageStageProvider, ScrollImageSequence } from "threejs-canvas-lite/vue";
import { createApp, defineComponent, h, ref } from "vue";
import { CUSTOM_GLSL_FRAGMENT, getPlaygroundAssets } from "../assets.js";

const TRANSITIONS: TransitionMode[] = ["dissolve", "wipe", "zoom", "wave"];

export function mountVueDemo(root: HTMLElement, stage: ImageStage): () => void {
  const assets = getPlaygroundAssets();

  const VuePlayground = defineComponent({
    name: "VuePlayground",
    setup() {
      const transition = ref<TransitionMode>("dissolve");
      const trackRef = ref<HTMLElement | undefined>(undefined);
      const customUniforms = { uAccent: new THREE.Color("#f472b6") };

      return () =>
        h(ImageStageProvider, { stage }, () => [
          h("section", { class: "hero" }, [
            h("h1", "Vue 3 Adapter"),
            h(
              "p",
              "Composition API provide/inject ImageStageProvider, ImagePlane3D, and ScrollImageSequence.",
            ),
          ]),
          h(
            "div",
            { class: "grid" },
            assets.presets.map((preset) =>
              h("div", { class: "card", key: preset.effect }, [
                h(ImagePlane3D, {
                  class: "card-stage",
                  source: preset.source,
                  fit: "cover",
                  effect: preset.effect,
                  borderRadius: 12,
                }),
                h("div", { class: "card-meta" }, [
                  h("code", `effect="${preset.effect}"`),
                  h("span", preset.label),
                ]),
              ]),
            ),
          ),
          h("section", { class: "scroll-section" }, [
            h("div", { class: "scroll-header" }, [
              h("div", [
                h("h2", { style: "margin:0" }, "300vh Sticky ScrollImageSequence"),
                h(
                  "p",
                  { style: "margin:4px 0 0;color:var(--muted);font-size:14px" },
                  "Reactive Vue 3 transition prop driving GPU crossfade.",
                ),
              ]),
              h(
                "div",
                { class: "transition-pills" },
                TRANSITIONS.map((mode) =>
                  h(
                    "button",
                    {
                      type: "button",
                      class: `pill ${transition.value === mode ? "active" : ""}`,
                      onClick: () => {
                        transition.value = mode;
                      },
                    },
                    mode,
                  ),
                ),
              ),
            ]),
            h(
              "div",
              {
                class: "scroll-track",
                ref: (el) => {
                  trackRef.value = (el as HTMLElement | null) ?? undefined;
                },
              },
              [
                h("div", { class: "scroll-sticky" }, [
                  h(ScrollImageSequence, {
                    class: "scroll-viewport",
                    images: [...assets.cards],
                    trackElement: trackRef.value,
                    fit: "cover",
                    borderRadius: 20,
                    transition: transition.value,
                  }),
                ]),
              ],
            ),
          ]),
          h("section", { class: "custom-section" }, [
            h("h2", { style: "margin:0 0 8px" }, "Custom GLSL Escape Hatch"),
            h(
              "p",
              { style: "margin:0 0 16px;color:var(--muted);font-size:14px" },
              "Custom fragmentShader bound directly on Vue ImagePlane3D.",
            ),
            h(ImagePlane3D, {
              class: "custom-stage",
              source: assets.cards[1],
              fit: "cover",
              borderRadius: 20,
              fragmentShader: CUSTOM_GLSL_FRAGMENT,
              uniforms: customUniforms,
            }),
          ]),
        ]);
    },
  });

  const app = createApp(VuePlayground);
  app.mount(root);
  return () => {
    app.unmount();
    root.innerHTML = "";
  };
}

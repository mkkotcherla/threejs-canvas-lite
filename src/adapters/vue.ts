import {
  type InjectionKey,
  type PropType,
  type Ref,
  defineComponent,
  h,
  inject,
  onBeforeUnmount,
  onMounted,
  provide,
  ref,
  shallowRef,
  watch,
} from "vue";
import type { ImagePlane } from "../core/ImagePlane.js";
import { ImageStage } from "../core/ImageStage.js";
import type { ScrollSequence } from "../core/ScrollSequence.js";
import type { ModelHandle, StagePlugin } from "../core/plugin.js";
import type {
  EffectPreset,
  FitMode,
  ImagePlaneOptions,
  MediaLoadInfo,
  MediaSource,
  ModelLoadInfo,
  TransitionMode,
} from "../core/types.js";

const STAGE_KEY: InjectionKey<ImageStage> = Symbol("threejs-canvas-lite:stage");

export const ImageStageProvider = defineComponent({
  name: "ImageStageProvider",
  props: {
    stage: { type: Object as PropType<ImageStage>, default: undefined },
    plugins: { type: Array as PropType<StagePlugin[]>, default: undefined },
  },
  setup(props, { slots }) {
    const stage = props.stage ?? new ImageStage();
    for (const p of props.plugins ?? []) stage.use(p);
    provide(STAGE_KEY, stage);
    onMounted(() => stage.mount());
    onBeforeUnmount(() => {
      if (!props.stage) stage.destroy();
    });
    return () => slots.default?.();
  },
});

export function useImagePlane(
  elRef: Ref<HTMLElement | null>,
  getOpts: () => Omit<ImagePlaneOptions, "element">,
) {
  const stage = inject(STAGE_KEY);
  const plane = shallowRef<ImagePlane | null>(null);
  onMounted(() => {
    if (stage && elRef.value) plane.value = stage.addPlane({ ...getOpts(), element: elRef.value });
  });
  watch(getOpts, (next) => plane.value?.update(next), { deep: true });
  onBeforeUnmount(() => {
    if (stage && plane.value) stage.removePlane(plane.value);
    plane.value = null;
  });
  return plane;
}

export const ImagePlane3D = defineComponent({
  name: "ImagePlane3D",
  props: {
    source: { type: [String, Object] as PropType<MediaSource>, required: true },
    fit: { type: String as PropType<FitMode>, default: "cover" },
    effect: { type: String as PropType<EffectPreset>, default: "none" },
    borderRadius: { type: Number, default: 0 },
    progress: { type: Number, default: 0 },
    transition: { type: String as PropType<TransitionMode>, default: "dissolve" },
    fragmentShader: { type: String, default: undefined },
    uniforms: { type: Object as PropType<Record<string, unknown>>, default: undefined },
    onLoad: { type: Function as PropType<(info: MediaLoadInfo) => void>, default: undefined },
    onHoverChange: { type: Function as PropType<(hovered: boolean) => void>, default: undefined },
  },
  setup(props) {
    const el = ref<HTMLElement | null>(null);
    useImagePlane(el, () => ({ ...props }));
    return () => h("div", { ref: el });
  },
});

export const ScrollImageSequence = defineComponent({
  name: "ScrollImageSequence",
  props: {
    images: { type: Array as PropType<MediaSource[]>, required: true },
    trackElement: { type: Object as PropType<HTMLElement>, default: undefined },
    progress: { type: Number, default: 0 },
    fit: { type: String as PropType<FitMode>, default: "cover" },
    effect: { type: String as PropType<EffectPreset>, default: "none" },
    borderRadius: { type: Number, default: 0 },
    transition: { type: String as PropType<TransitionMode>, default: "dissolve" },
    onLoad: { type: Function as PropType<(info: MediaLoadInfo) => void>, default: undefined },
    onHoverChange: { type: Function as PropType<(hovered: boolean) => void>, default: undefined },
  },
  setup(props) {
    const stage = inject(STAGE_KEY);
    const el = ref<HTMLElement | null>(null);
    let seq: ScrollSequence | null = null;
    onMounted(() => {
      if (stage && el.value) seq = stage.addScrollSequence({ ...props, element: el.value });
    });
    watch(
      () => ({ ...props }),
      (next) => seq?.update(next),
      { deep: true },
    );
    onBeforeUnmount(() => {
      if (stage && seq) stage.removeScrollSequence(seq);
      seq = null;
    });
    return () => h("div", { ref: el });
  },
});

export const Model3D = defineComponent({
  name: "Model3D",
  props: {
    source: { type: String, required: true },
    autoRotate: { type: [Boolean, Number] as PropType<boolean | number>, default: true },
    tilt3d: { type: Boolean, default: true },
    tiltStrength: { type: Number, default: 0.55 },
    scale: { type: Number, default: 1 },
    padding: { type: Number, default: 0.78 },
    animation: {
      type: [Boolean, Number, String] as PropType<boolean | number | string>,
      default: undefined,
    },
    onLoad: { type: Function as PropType<(info: ModelLoadInfo) => void>, default: undefined },
    onHoverChange: { type: Function as PropType<(hovered: boolean) => void>, default: undefined },
  },
  setup(props) {
    const stage = inject(STAGE_KEY);
    const el = ref<HTMLElement | null>(null);
    let model: ModelHandle | null = null;
    onMounted(() => {
      if (stage && el.value) model = stage.addModel(el.value, { ...props });
    });
    watch(
      () => ({ ...props }),
      (next) => model?.update(next),
      { deep: true },
    );
    onBeforeUnmount(() => {
      if (stage && model) stage.removeModel(model);
      model = null;
    });
    return () => h("div", { ref: el });
  },
});

import {
  type CSSProperties,
  type ReactNode,
  type RefObject,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
} from "react";
import type { ImagePlane } from "../core/ImagePlane.js";
import { ImageStage } from "../core/ImageStage.js";
import type { ScrollSequence } from "../core/ScrollSequence.js";
import type { ModelHandle, StagePlugin } from "../core/plugin.js";
import type {
  ImagePlaneOptions,
  ImageStageOptions,
  Model3DOptions,
  ScrollSequenceOptions,
} from "../core/types.js";

const StageCtx = createContext<ImageStage | null>(null);

export interface ImageStageProviderProps extends ImageStageOptions {
  stage?: ImageStage;
  plugins?: StagePlugin[];
  children?: ReactNode;
}
export function ImageStageProvider({
  stage: ext,
  plugins,
  children,
  ...opts
}: ImageStageProviderProps) {
  const optsRef = useRef(opts);
  const pluginsRef = useRef(plugins);
  const stage = useMemo(() => {
    const s = ext ?? new ImageStage(optsRef.current);
    for (const p of pluginsRef.current ?? []) s.use(p);
    return s;
  }, [ext]);
  useEffect(() => {
    stage.mount();
    return () => {
      if (!ext) stage.destroy();
    };
  }, [stage, ext]);
  return <StageCtx.Provider value={stage}>{children}</StageCtx.Provider>;
}

export type PlaneProps = Omit<ImagePlaneOptions, "element"> & {
  className?: string;
  style?: CSSProperties;
};
export function useImagePlane(
  ref: RefObject<HTMLElement | null>,
  opts: Omit<ImagePlaneOptions, "element">,
) {
  const stage = useContext(StageCtx);
  const planeRef = useRef<ImagePlane | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  useEffect(() => {
    if (!stage || !ref.current) return;
    const plane = stage.addPlane({
      ...optsRef.current,
      fragmentShader: opts.fragmentShader,
      vertexShader: opts.vertexShader,
      element: ref.current,
    });
    planeRef.current = plane;
    return () => {
      stage.removePlane(plane);
      planeRef.current = null;
    };
  }, [stage, ref, opts.fragmentShader, opts.vertexShader]);
  useEffect(() => {
    planeRef.current?.update(optsRef.current);
  });
  return planeRef;
}

export function ImagePlane3D({ className, style, ...opts }: PlaneProps) {
  const ref = useRef<HTMLDivElement>(null);
  useImagePlane(ref, opts);
  return <div ref={ref} className={className} style={style} />;
}

export type ScrollSequenceProps = Omit<ScrollSequenceOptions, "element"> & {
  className?: string;
  style?: CSSProperties;
};
export function ScrollImageSequence({ className, style, ...opts }: ScrollSequenceProps) {
  const stage = useContext(StageCtx);
  const ref = useRef<HTMLDivElement>(null);
  const seqRef = useRef<ScrollSequence | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  useEffect(() => {
    if (!stage || !ref.current) return;
    const seq = stage.addScrollSequence({ ...optsRef.current, element: ref.current });
    seqRef.current = seq;
    return () => {
      stage.removeScrollSequence(seq);
      seqRef.current = null;
    };
  }, [stage]);
  useEffect(() => {
    seqRef.current?.update(optsRef.current);
  });
  return <div ref={ref} className={className} style={style} />;
}

export type Model3DProps = Model3DOptions & {
  className?: string;
  style?: CSSProperties;
};
export function Model3D({ className, style, ...opts }: Model3DProps) {
  const stage = useContext(StageCtx);
  const ref = useRef<HTMLDivElement>(null);
  const modelRef = useRef<ModelHandle | null>(null);
  const optsRef = useRef(opts);
  optsRef.current = opts;
  useEffect(() => {
    if (!stage || !ref.current) return;
    const model = stage.addModel(ref.current, optsRef.current);
    modelRef.current = model;
    return () => {
      stage.removeModel(model);
      modelRef.current = null;
    };
  }, [stage]);
  useEffect(() => {
    modelRef.current?.update(optsRef.current);
  });
  return <div ref={ref} className={className} style={style} />;
}

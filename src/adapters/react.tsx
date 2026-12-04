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
import type { ImagePlaneOptions, ImageStageOptions, ScrollSequenceOptions } from "../core/types.js";

const StageCtx = createContext<ImageStage | null>(null);

export interface ImageStageProviderProps extends ImageStageOptions {
  stage?: ImageStage;
  children?: ReactNode;
}
export function ImageStageProvider({ stage: ext, children, ...opts }: ImageStageProviderProps) {
  const optsRef = useRef(opts);
  const stage = useMemo(() => ext ?? new ImageStage(optsRef.current), [ext]);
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

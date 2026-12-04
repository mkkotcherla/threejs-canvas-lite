import { useMemo, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import * as THREE from "three";
import type { ImageStage, TransitionMode } from "threejs-canvas-lite";
import { ImagePlane3D, ImageStageProvider, ScrollImageSequence } from "threejs-canvas-lite/react";
import { CUSTOM_GLSL_FRAGMENT, getPlaygroundAssets } from "../assets.js";

const TRANSITIONS: TransitionMode[] = ["dissolve", "wipe", "zoom", "wave"];

function ReactPlayground({ stage }: { stage: ImageStage }) {
  const assets = useMemo(() => getPlaygroundAssets(), []);
  const [transition, setTransition] = useState<TransitionMode>("dissolve");
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [trackEl, setTrackEl] = useState<HTMLElement | undefined>(undefined);
  const customUniforms = useMemo(() => ({ uAccent: new THREE.Color("#60a5fa") }), []);

  return (
    <ImageStageProvider stage={stage}>
      <section className="hero">
        <h1>React 19 Adapter</h1>
        <p>
          Declarative <code>&lt;ImageStageProvider&gt;</code>, <code>&lt;ImagePlane3D /&gt;</code>,
          and <code>&lt;ScrollImageSequence /&gt;</code> sharing one WebGL context.
        </p>
      </section>

      <div className="grid">
        {assets.presets.map((preset) => (
          <div className="card" key={preset.effect}>
            <ImagePlane3D
              className="card-stage"
              source={preset.source}
              fit="cover"
              effect={preset.effect}
              borderRadius={12}
            />
            <div className="card-meta">
              <code>effect="{preset.effect}"</code>
              <span>{preset.label}</span>
            </div>
          </div>
        ))}
      </div>

      <section className="scroll-section">
        <div className="scroll-header">
          <div>
            <h2 style={{ margin: 0 }}>300vh Sticky ScrollImageSequence</h2>
            <p style={{ margin: "4px 0 0", color: "var(--muted)", fontSize: 14 }}>
              React-controlled GPU transition mode with sticky scroll tracking.
            </p>
          </div>
          <div className="transition-pills">
            {TRANSITIONS.map((mode) => (
              <button
                key={mode}
                type="button"
                className={`pill ${transition === mode ? "active" : ""}`}
                onClick={() => setTransition(mode)}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
        <div
          className="scroll-track"
          ref={(el) => {
            trackRef.current = el;
            if (el && el !== trackEl) setTrackEl(el);
          }}
        >
          <div className="scroll-sticky">
            <ScrollImageSequence
              className="scroll-viewport"
              images={[...assets.cards]}
              trackElement={trackEl}
              fit="cover"
              borderRadius={20}
              transition={transition}
            />
          </div>
        </div>
      </section>

      <section className="custom-section">
        <h2 style={{ margin: "0 0 8px" }}>Custom GLSL Escape Hatch</h2>
        <p style={{ margin: "0 0 16px", color: "var(--muted)", fontSize: 14 }}>
          Custom duotone pulse shader reacting to hover &amp; pointer position.
        </p>
        <ImagePlane3D
          className="custom-stage"
          source={assets.cards[0]}
          fit="cover"
          borderRadius={20}
          fragmentShader={CUSTOM_GLSL_FRAGMENT}
          uniforms={customUniforms}
        />
      </section>
    </ImageStageProvider>
  );
}

export function mountReactDemo(root: HTMLElement, stage: ImageStage): () => void {
  const reactRoot = createRoot(root);
  reactRoot.render(<ReactPlayground stage={stage} />);
  return () => {
    reactRoot.unmount();
    root.innerHTML = "";
  };
}

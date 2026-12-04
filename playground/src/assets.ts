import type { DepthMediaSource, EffectPreset, MediaSource } from "threejs-canvas-lite";

function createCanvasTextureUrl(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): string {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    draw(ctx, width, height);
  }
  return canvas.toDataURL("image/png");
}

function makeArtworkCard(
  title: string,
  subtitle: string,
  colors: [string, string, string],
  accent: string,
): string {
  return createCanvasTextureUrl(960, 600, (ctx, w, h) => {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, colors[0]);
    grad.addColorStop(0.55, colors[1]);
    grad.addColorStop(1, colors[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle geometric grid
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Glowing orb
    const orb = ctx.createRadialGradient(w * 0.72, h * 0.35, 16, w * 0.72, h * 0.35, 210);
    orb.addColorStop(0, accent);
    orb.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.35, 210, 0, Math.PI * 2);
    ctx.fill();

    // Floating rings
    ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(w * 0.72, h * 0.35, 120, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 56px Inter, system-ui, sans-serif";
    ctx.fillText(title, 56, h - 112);

    ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
    ctx.font = "500 24px ui-monospace, monospace";
    ctx.fillText(subtitle, 56, h - 68);
  });
}

function makeDepthPair(): DepthMediaSource {
  const color = createCanvasTextureUrl(960, 600, (ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#0b132b");
    bg.addColorStop(1, "#1c2541");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Midground mountain silhouette
    ctx.fillStyle = "#3a506b";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.lineTo(w * 0.32, h * 0.38);
    ctx.lineTo(w * 0.62, h * 0.62);
    ctx.lineTo(w * 0.85, h * 0.32);
    ctx.lineTo(w, h * 0.55);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Foreground sphere
    const sphere = ctx.createRadialGradient(w * 0.5 - 30, h * 0.5 - 30, 18, w * 0.5, h * 0.5, 150);
    sphere.addColorStop(0, "#5bc0be");
    sphere.addColorStop(0.65, "#3a86ff");
    sphere.addColorStop(1, "#1b263b");
    ctx.fillStyle = sphere;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, 145, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffffff";
    ctx.font = "700 44px Inter, system-ui, sans-serif";
    ctx.fillText("2.5D DEPTH MAP", 52, h - 64);
  });

  const depth = createCanvasTextureUrl(960, 600, (ctx, w, h) => {
    // Far background = dark
    ctx.fillStyle = "#141414";
    ctx.fillRect(0, 0, w, h);

    // Midground mountain = mid gray
    ctx.fillStyle = "#6e6e6e";
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    ctx.lineTo(w * 0.32, h * 0.38);
    ctx.lineTo(w * 0.62, h * 0.62);
    ctx.lineTo(w * 0.85, h * 0.32);
    ctx.lineTo(w, h * 0.55);
    ctx.lineTo(w, h);
    ctx.lineTo(0, h);
    ctx.closePath();
    ctx.fill();

    // Foreground sphere = bright white radial gradient
    const sphere = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, 155);
    sphere.addColorStop(0, "#ffffff");
    sphere.addColorStop(0.8, "#c8c8c8");
    sphere.addColorStop(1, "#222222");
    ctx.fillStyle = sphere;
    ctx.beginPath();
    ctx.arc(w * 0.5, h * 0.5, 155, 0, Math.PI * 2);
    ctx.fill();
  });

  return { color, depth };
}

export interface PlaygroundAssets {
  cards: [string, string, string];
  depthPair: DepthMediaSource;
  modelGlbUrl: string;
  presets: Array<{ effect: EffectPreset; label: string; source: MediaSource }>;
}

/**
 * Generates an offline, spec-compliant glTF 2.0 binary (.glb) Data URI of a faceted
 * low-poly crystal octahedron product emblem with metallic PBR shading.
 */
function createProceduralGlbDataUrl(): string {
  const top: [number, number, number] = [0, 1.25, 0];
  const bot: [number, number, number] = [0, -1.25, 0];
  const r0: [number, number, number] = [1, 0, 0];
  const r1: [number, number, number] = [0, 0, 1];
  const r2: [number, number, number] = [-1, 0, 0];
  const r3: [number, number, number] = [0, 0, -1];

  const faces: Array<
    [[number, number, number], [number, number, number], [number, number, number]]
  > = [
    [top, r1, r0],
    [top, r2, r1],
    [top, r3, r2],
    [top, r0, r3],
    [bot, r0, r1],
    [bot, r1, r2],
    [bot, r2, r3],
    [bot, r3, r0],
  ];

  const posArr = new Float32Array(faces.length * 9);
  const normArr = new Float32Array(faces.length * 9);

  let pIdx = 0;
  let nIdx = 0;
  for (const [a, b, c] of faces) {
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    const fx = nx / len;
    const fy = ny / len;
    const fz = nz / len;

    for (const v of [a, b, c]) {
      posArr[pIdx++] = v[0];
      posArr[pIdx++] = v[1];
      posArr[pIdx++] = v[2];
      normArr[nIdx++] = fx;
      normArr[nIdx++] = fy;
      normArr[nIdx++] = fz;
    }
  }

  const binBytes = new Uint8Array(posArr.byteLength + normArr.byteLength);
  binBytes.set(new Uint8Array(posArr.buffer), 0);
  binBytes.set(new Uint8Array(normArr.buffer), posArr.byteLength);

  const gltfJson = JSON.stringify({
    asset: { version: "2.0", generator: "threejs-canvas-lite" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: "ProductEmblem" }],
    materials: [
      {
        name: "EmeraldMetal",
        pbrMetallicRoughness: {
          baseColorFactor: [0.43, 0.91, 0.72, 1.0],
          metallicFactor: 0.65,
          roughnessFactor: 0.24,
        },
        emissiveFactor: [0.04, 0.12, 0.16],
      },
    ],
    meshes: [
      {
        primitives: [
          {
            attributes: { POSITION: 0, NORMAL: 1 },
            material: 0,
          },
        ],
      },
    ],
    buffers: [{ byteLength: binBytes.byteLength }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: posArr.byteLength, target: 34962 },
      { buffer: 0, byteOffset: posArr.byteLength, byteLength: normArr.byteLength, target: 34962 },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 24,
        type: "VEC3",
        min: [-1, -1.25, -1],
        max: [1, 1.25, 1],
      },
      {
        bufferView: 1,
        componentType: 5126,
        count: 24,
        type: "VEC3",
      },
    ],
  });

  const encoder = new TextEncoder();
  const rawJsonBytes = encoder.encode(gltfJson);
  const jsonPad = (4 - (rawJsonBytes.byteLength % 4)) % 4;
  const jsonBytes = new Uint8Array(rawJsonBytes.byteLength + jsonPad);
  jsonBytes.set(rawJsonBytes);
  jsonBytes.fill(0x20, rawJsonBytes.byteLength);

  const totalLength = 12 + 8 + jsonBytes.byteLength + 8 + binBytes.byteLength;
  const glb = new ArrayBuffer(totalLength);
  const view = new DataView(glb);
  const out = new Uint8Array(glb);

  // Header
  view.setUint32(0, 0x46546c67, true); // "glTF"
  view.setUint32(4, 2, true); // version 2
  view.setUint32(8, totalLength, true);

  // JSON chunk
  view.setUint32(12, jsonBytes.byteLength, true);
  view.setUint32(16, 0x4e4f534a, true); // "JSON"
  out.set(jsonBytes, 20);

  // BIN chunk
  const binOffset = 20 + jsonBytes.byteLength;
  view.setUint32(binOffset, binBytes.byteLength, true);
  view.setUint32(binOffset + 4, 0x004e4942, true); // "BIN\0"
  out.set(binBytes, binOffset + 8);

  let binary = "";
  for (let i = 0; i < out.length; i++) {
    binary += String.fromCharCode(out[i] ?? 0);
  }
  return `data:model/gltf-binary;base64,${btoa(binary)}`;
}

let cachedAssets: PlaygroundAssets | null = null;

export function getPlaygroundAssets(): PlaygroundAssets {
  if (cachedAssets) return cachedAssets;

  const card1 = makeArtworkCard(
    "SOLAR NEBULA",
    "WEBGL2 SHARED STAGE · 01",
    ["#1d1145", "#4c1d95", "#be185d"],
    "rgba(251, 146, 60, 0.9)",
  );
  const card2 = makeArtworkCard(
    "AURORA FIELD",
    "GPU SHADER ENGINE · 02",
    ["#052e16", "#0f766e", "#1d4ed8"],
    "rgba(110, 231, 183, 0.9)",
  );
  const card3 = makeArtworkCard(
    "PRISM DRIFT",
    "SCROLL TRANSITIONS · 03",
    ["#172554", "#312e81", "#0f172a"],
    "rgba(96, 165, 250, 0.95)",
  );
  const depthPair = makeDepthPair();
  const modelGlbUrl = createProceduralGlbDataUrl();

  cachedAssets = {
    cards: [card1, card2, card3],
    depthPair,
    modelGlbUrl,
    presets: [
      { effect: "none", label: "Crisp Cover + SDF Radius", source: card1 },
      { effect: "parallax", label: "Scroll Parallax + Z-Bend", source: card2 },
      { effect: "wave-hover", label: "Radial Ripple + Zoom", source: card3 },
      { effect: "rgb-shift", label: "Chromatic Aberration", source: card1 },
      { effect: "tilt-3d", label: "Damped 3D Card Tilt", source: card2 },
      { effect: "depth-2.5d", label: "Paired Depth Displacement", source: depthPair },
    ],
  };

  return cachedAssets;
}

export const CUSTOM_GLSL_FRAGMENT = /* glsl */ `
uniform vec3 uAccent;

void main() {
  vec2 uv = vUv;
  float dist = distance(uv, uMouse);
  float pulse = 0.5 + 0.5 * sin(uTime * 2.5 - dist * 12.0);
  vec4 tex = texture2D(uTexture, uv);
  float luma = dot(tex.rgb, vec3(0.299, 0.587, 0.114));
  vec3 duotone = mix(vec3(0.05, 0.08, 0.16), uAccent, luma);
  vec3 finalColor = mix(tex.rgb, duotone, 0.35 + 0.45 * uHover * pulse);

  // SDF rounded corners
  vec2 p = (vUv - 0.5) * uResolution;
  vec2 halfSize = uResolution * 0.5;
  float r = min(uRadius, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - halfSize + vec2(r);
  float sdf = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  float alpha = 1.0 - smoothstep(-0.75, 0.75, sdf);

  if (alpha < 0.001) discard;
  gl_FragColor = vec4(finalColor, alpha);
}
`;

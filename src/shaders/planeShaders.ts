import type { EffectPreset, FitMode, TransitionMode } from "../core/types.js";

export const EFFECT_ID: Record<EffectPreset, number> = {
  none: 0,
  parallax: 1,
  "wave-hover": 2,
  "rgb-shift": 3,
  "tilt-3d": 4,
  "depth-2.5d": 5,
};

export const TRANSITION_ID: Record<TransitionMode, number> = {
  dissolve: 0,
  wipe: 1,
  zoom: 2,
  wave: 3,
};

export const FIT_ID: Record<FitMode, number> = {
  cover: 0,
  contain: 1,
};

export const DEFAULT_VERTEX_SHADER = /* glsl */ `
uniform float uTime;
uniform float uHover;
uniform vec2 uMouse;
uniform float uScrollVelocity;
uniform int uEffect;
uniform vec2 uResolution;

varying vec2 vUv;

void main() {
  vUv = uv;
  vec3 pos = position;

  // Parallax: scroll-velocity Z-bend
  if (uEffect == 1) {
    float bend = sin(uv.y * 3.14159265) * clamp(uScrollVelocity, -40.0, 40.0) * 0.65;
    pos.z += bend;
  }

  // Wave-hover: gentle radial Z-ripple around pointer
  if (uEffect == 2 && uHover > 0.001) {
    float dist = distance(uv, uMouse);
    float wave = sin(dist * 24.0 - uTime * 5.0) * exp(-dist * 4.0) * uHover * 10.0;
    pos.z += wave;
  }

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

export const STANDARD_UNIFORMS_HEADER = /* glsl */ `
uniform sampler2D uTexture;
uniform sampler2D uNextTexture;
uniform sampler2D uDepthMap;
uniform float uHasTexture;
uniform float uHasNextTexture;
uniform float uHasDepthMap;
uniform float uProgress;
uniform float uHover;
uniform vec2 uMouse;
uniform float uScrollVelocity;
uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uMediaResolution;
uniform vec2 uNextMediaResolution;
uniform float uRadius;
varying vec2 vUv;
`;

export const DEFAULT_FRAGMENT_SHADER = /* glsl */ `
precision highp float;

uniform sampler2D uTexture;
uniform sampler2D uNextTexture;
uniform sampler2D uDepthMap;
uniform float uHasTexture;
uniform float uHasNextTexture;
uniform float uHasDepthMap;
uniform float uProgress;
uniform float uHover;
uniform vec2 uMouse;
uniform float uScrollVelocity;
uniform float uTime;
uniform vec2 uResolution;
uniform vec2 uMediaResolution;
uniform vec2 uNextMediaResolution;
uniform float uRadius;
uniform int uFit;
uniform int uEffect;
uniform int uTransition;
uniform float uParallaxOffset;
uniform float uParallaxStrength;
uniform float uDepthStrength;

varying vec2 vUv;

vec2 fitUv(vec2 uv, vec2 planeRes, vec2 mediaRes, int fitMode) {
  float planeAspect = max(planeRes.x, 1.0) / max(planeRes.y, 1.0);
  float mediaAspect = max(mediaRes.x, 1.0) / max(mediaRes.y, 1.0);
  vec2 scale = vec2(1.0);

  if (fitMode == 0) {
    // cover
    if (planeAspect > mediaAspect) {
      scale.y = mediaAspect / planeAspect;
    } else {
      scale.x = planeAspect / mediaAspect;
    }
  } else {
    // contain
    if (planeAspect > mediaAspect) {
      scale.x = planeAspect / mediaAspect;
    } else {
      scale.y = mediaAspect / planeAspect;
    }
  }

  return (uv - 0.5) * scale + 0.5;
}

float roundedBoxSDF(vec2 centerPos, vec2 halfSize, float radius) {
  float r = min(radius, min(halfSize.x, halfSize.y));
  vec2 q = abs(centerPos) - halfSize + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 sampleFitted(sampler2D tex, vec2 uv, vec2 mediaRes) {
  vec2 fUv = fitUv(uv, uResolution, mediaRes, uFit);
  if (uFit == 1) {
    if (fUv.x < 0.0 || fUv.x > 1.0 || fUv.y < 0.0 || fUv.y > 1.0) {
      return vec4(0.0);
    }
  }
  return texture2D(tex, clamp(fUv, 0.001, 0.999));
}

void main() {
  if (uHasTexture < 0.5) {
    discard;
  }

  vec2 uv = vUv;

  // Effect 1: Parallax
  if (uEffect == 1) {
    float zoom = 1.0 - clamp(uParallaxStrength, 0.0, 0.25);
    vec2 pUv = (uv - 0.5) * zoom + 0.5;
    pUv.y += uParallaxOffset * uParallaxStrength * 0.5;
    pUv.x += (uMouse.x - 0.5) * uHover * uParallaxStrength * 0.15;
    uv = pUv;
  }

  // Effect 2: Wave-hover
  if (uEffect == 2) {
    float dist = distance(uv, uMouse);
    float ripple = sin(dist * 26.0 - uTime * 6.0) * exp(-dist * 4.5) * 0.025 * uHover;
    vec2 dir = normalize(uv - uMouse + vec2(0.0001));
    float zoom = mix(1.0, 0.94, uHover);
    uv = (uv - 0.5) * zoom + 0.5 + dir * ripple;
  }

  // Effect 5: Depth 2.5D parallax
  if (uEffect == 5 && uHasDepthMap > 0.5) {
    vec2 dUv = fitUv(uv, uResolution, uMediaResolution, uFit);
    float depth = texture2D(uDepthMap, clamp(dUv, 0.001, 0.999)).r;
    vec2 offset = (uMouse - 0.5) * (depth - 0.5) * uDepthStrength * mix(0.35, 1.0, uHover);
    uv = (uv - 0.5) * 0.96 + 0.5 + offset;
  }

  vec4 color;

  // Effect 3: RGB-shift chromatic aberration
  if (uEffect == 3) {
    float velShift = clamp(abs(uScrollVelocity) * 0.0008, 0.0, 0.025);
    vec2 pointerShift = (uMouse - 0.5) * 0.018 * uHover;
    vec2 shift = pointerShift + vec2(velShift, velShift * 0.4);
    float r = sampleFitted(uTexture, uv + shift, uMediaResolution).r;
    vec4 gSample = sampleFitted(uTexture, uv, uMediaResolution);
    float b = sampleFitted(uTexture, uv - shift, uMediaResolution).b;
    color = vec4(r, gSample.g, b, gSample.a);
  } else {
    color = sampleFitted(uTexture, uv, uMediaResolution);
  }

  // Effect 4: Tilt-3D subtle specular highlight
  if (uEffect == 4 && uHover > 0.001) {
    float highlight = exp(-distance(vUv, uMouse) * 3.5) * 0.14 * uHover;
    color.rgb += vec3(highlight);
  }

  // Multi-image GPU transitions when uNextTexture is active
  if (uHasNextTexture > 0.5 && uProgress > 0.0001) {
    float p = clamp(uProgress, 0.0, 1.0);
    if (uTransition == 0) {
      // Dissolve
      vec4 nextColor = sampleFitted(uNextTexture, uv, uNextMediaResolution);
      color = mix(color, nextColor, smoothstep(0.0, 1.0, p));
    } else if (uTransition == 1) {
      // Wipe
      float edge = vUv.x * 0.8 + vUv.y * 0.2;
      float mask = smoothstep(p * 1.15 - 0.15, p * 1.15, edge);
      vec4 nextColor = sampleFitted(uNextTexture, uv, uNextMediaResolution);
      color = mix(nextColor, color, mask);
    } else if (uTransition == 2) {
      // Zoom
      vec2 curZoomUv = (uv - 0.5) * mix(1.0, 0.82, p) + 0.5;
      vec2 nxtZoomUv = (uv - 0.5) * mix(1.18, 1.0, p) + 0.5;
      vec4 curSample = sampleFitted(uTexture, curZoomUv, uMediaResolution);
      vec4 nxtSample = sampleFitted(uNextTexture, nxtZoomUv, uNextMediaResolution);
      color = mix(curSample, nxtSample, smoothstep(0.0, 1.0, p));
    } else {
      // Wave
      float wave = sin(vUv.y * 16.0 + p * 6.2831853) * 0.04 * sin(p * 3.14159265);
      float mask = smoothstep(p * 1.2 - 0.2, p * 1.2, vUv.x + wave);
      vec4 curSample = sampleFitted(uTexture, uv + vec2(wave, 0.0), uMediaResolution);
      vec4 nxtSample = sampleFitted(uNextTexture, uv - vec2(wave, 0.0), uNextMediaResolution);
      color = mix(nxtSample, curSample, mask);
    }
  }

  // Anti-aliased SDF rounded corners
  if (uRadius > 0.0) {
    vec2 pixelPos = (vUv - 0.5) * uResolution;
    float dist = roundedBoxSDF(pixelPos, uResolution * 0.5, uRadius);
    float alpha = 1.0 - smoothstep(-0.75, 0.75, dist);
    color.a *= alpha;
  }

  if (color.a < 0.001) {
    discard;
  }

  gl_FragColor = color;
}
`;

export function buildCustomFragmentShader(userFragmentShader: string): string {
  const hasTextureUniform = /uniform\s+sampler2D\s+uTexture\b/.test(userFragmentShader);
  if (hasTextureUniform) {
    return userFragmentShader;
  }
  return `precision highp float;\n${STANDARD_UNIFORMS_HEADER}\n${userFragmentShader}`;
}

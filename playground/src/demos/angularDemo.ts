import "@angular/compiler";
import "zone.js";
import { CommonModule } from "@angular/common";
import { type ApplicationRef, Component } from "@angular/core";
import { bootstrapApplication } from "@angular/platform-browser";
import * as THREE from "three";
import type { ImageStage, TransitionMode } from "threejs-canvas-lite";
import { ImagePlane3dComponent, ScrollImageSequenceComponent } from "threejs-canvas-lite/angular";
import { CUSTOM_GLSL_FRAGMENT, getPlaygroundAssets } from "../assets.js";

const TRANSITIONS: TransitionMode[] = ["dissolve", "wipe", "zoom", "wave"];

export function mountAngularDemo(root: HTMLElement, stage: ImageStage): () => void {
  const assets = getPlaygroundAssets();
  const hostTag = "ng-playground-root";
  const hostEl = document.createElement(hostTag);
  root.appendChild(hostEl);

  @Component({
    selector: hostTag,
    standalone: true,
    imports: [CommonModule, ImagePlane3dComponent, ScrollImageSequenceComponent],
    template: `
      <section class="hero">
        <h1>Angular Standalone Adapter</h1>
        <p>Standalone <code>&lt;image-plane-3d&gt;</code> &amp; <code>&lt;scroll-image-sequence&gt;</code> running WebGL RAF outside Angular change detection via <code>NgZone.runOutsideAngular</code>.</p>
      </section>

      <div class="grid">
        <div class="card" *ngFor="let preset of presets">
          <image-plane-3d
            class="card-stage"
            [stage]="stage"
            [source]="preset.source"
            fit="cover"
            [effect]="preset.effect"
            [borderRadius]="12"
          ></image-plane-3d>
          <div class="card-meta">
            <code>effect="{{ preset.effect }}"</code>
            <span>{{ preset.label }}</span>
          </div>
        </div>
      </div>

      <section class="scroll-section">
        <div class="scroll-header">
          <div>
            <h2 style="margin:0">300vh Sticky ScrollImageSequence</h2>
            <p style="margin:4px 0 0;color:var(--muted);font-size:14px">Angular template binding with zero zone churn during scroll.</p>
          </div>
          <div class="transition-pills">
            <button
              *ngFor="let mode of transitions"
              type="button"
              class="pill"
              [class.active]="transition === mode"
              (click)="transition = mode"
            >{{ mode }}</button>
          </div>
        </div>
        <div class="scroll-track" #scrollTrack>
          <div class="scroll-sticky">
            <scroll-image-sequence
              class="scroll-viewport"
              [stage]="stage"
              [images]="cards"
              [trackElement]="scrollTrack"
              fit="cover"
              [borderRadius]="20"
              [transition]="transition"
            ></scroll-image-sequence>
          </div>
        </div>
      </section>

      <section class="custom-section">
        <h2 style="margin:0 0 8px">Custom GLSL Escape Hatch</h2>
        <p style="margin:0 0 16px;color:var(--muted);font-size:14px">Custom fragmentShader on Angular standalone component.</p>
        <image-plane-3d
          class="custom-stage"
          [stage]="stage"
          [source]="cards[2]"
          fit="cover"
          [borderRadius]="20"
          [fragmentShader]="customShader"
          [uniforms]="customUniforms"
        ></image-plane-3d>
      </section>
    `,
  })
  class AngularPlaygroundComponent {
    readonly stage = stage;
    readonly presets = assets.presets;
    readonly cards = [...assets.cards];
    readonly transitions = TRANSITIONS;
    readonly customShader = CUSTOM_GLSL_FRAGMENT;
    readonly customUniforms = { uAccent: new THREE.Color("#fbbf24") };
    transition: TransitionMode = "dissolve";
  }

  let appRef: ApplicationRef | null = null;
  let cancelled = false;

  void bootstrapApplication(AngularPlaygroundComponent).then((ref) => {
    if (cancelled) {
      ref.destroy();
    } else {
      appRef = ref;
    }
  });

  return () => {
    cancelled = true;
    appRef?.destroy();
    appRef = null;
    root.innerHTML = "";
  };
}

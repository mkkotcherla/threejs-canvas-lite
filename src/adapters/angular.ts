import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  NgZone,
  type OnChanges,
  type OnDestroy,
  type OnInit,
  Output,
  inject,
} from "@angular/core";
import type { ImagePlane } from "../core/ImagePlane.js";
import { ImageStage } from "../core/ImageStage.js";
import type { ScrollSequence } from "../core/ScrollSequence.js";
import type { ModelHandle } from "../core/plugin.js";
import type {
  EffectPreset,
  FitMode,
  MediaLoadInfo,
  MediaSource,
  ModelLoadInfo,
  TransitionMode,
} from "../core/types.js";

let sharedStage: ImageStage | null = null;
let sharedRefs = 0;
function acquireStage(zone: NgZone, custom?: ImageStage): ImageStage {
  if (custom) {
    zone.runOutsideAngular(() => custom.mount());
    return custom;
  }
  if (!sharedStage) {
    sharedStage = new ImageStage();
    zone.runOutsideAngular(() => sharedStage?.mount());
  }
  sharedRefs += 1;
  return sharedStage;
}
function releaseStage(custom?: ImageStage): void {
  if (custom) return;
  sharedRefs = Math.max(0, sharedRefs - 1);
  if (sharedRefs === 0 && sharedStage) {
    sharedStage.destroy();
    sharedStage = null;
  }
}

@Component({
  selector: "image-plane-3d",
  standalone: true,
  template: "",
  host: { style: "display:block" },
})
export class ImagePlane3dComponent implements OnInit, OnChanges, OnDestroy {
  private readonly el = inject(ElementRef<HTMLElement>);
  private readonly ngZone = inject(NgZone);
  private activeStage: ImageStage | null = null;
  private plane: ImagePlane | null = null;
  @Input() stage?: ImageStage;
  @Input({ required: true }) source!: MediaSource;
  @Input() fit: FitMode = "cover";
  @Input() effect: EffectPreset = "none";
  @Input() borderRadius = 0;
  @Input() progress = 0;
  @Input() transition: TransitionMode = "dissolve";
  @Input() fragmentShader?: string;
  @Input() uniforms?: Record<string, unknown>;
  @Output() onLoad = new EventEmitter<MediaLoadInfo>();
  @Output() onHoverChange = new EventEmitter<boolean>();

  ngOnInit(): void {
    const stage = acquireStage(this.ngZone, this.stage);
    this.activeStage = stage;
    this.ngZone.runOutsideAngular(() => {
      this.plane = stage.addPlane({
        element: this.el.nativeElement,
        source: this.source,
        fit: this.fit,
        effect: this.effect,
        borderRadius: this.borderRadius,
        progress: this.progress,
        transition: this.transition,
        fragmentShader: this.fragmentShader,
        uniforms: this.uniforms,
        onLoad: (i) => this.ngZone.run(() => this.onLoad.emit(i)),
        onHoverChange: (h) => this.ngZone.run(() => this.onHoverChange.emit(h)),
      });
    });
  }
  ngOnChanges(): void {
    this.plane?.update({
      source: this.source,
      fit: this.fit,
      effect: this.effect,
      borderRadius: this.borderRadius,
      progress: this.progress,
      transition: this.transition,
      uniforms: this.uniforms,
    });
  }
  ngOnDestroy(): void {
    if (this.activeStage && this.plane) this.activeStage.removePlane(this.plane);
    releaseStage(this.stage);
    this.plane = null;
  }
}

@Component({
  selector: "scroll-image-sequence",
  standalone: true,
  template: "",
  host: { style: "display:block" },
})
export class ScrollImageSequenceComponent implements OnInit, OnChanges, OnDestroy {
  private readonly el = inject(ElementRef<HTMLElement>);
  private readonly ngZone = inject(NgZone);
  private activeStage: ImageStage | null = null;
  private seq: ScrollSequence | null = null;
  @Input() stage?: ImageStage;
  @Input({ required: true }) images: MediaSource[] = [];
  @Input() trackElement?: HTMLElement;
  @Input() progress = 0;
  @Input() fit: FitMode = "cover";
  @Input() effect: EffectPreset = "none";
  @Input() borderRadius = 0;
  @Input() transition: TransitionMode = "dissolve";
  @Output() onLoad = new EventEmitter<MediaLoadInfo>();
  @Output() onHoverChange = new EventEmitter<boolean>();

  ngOnInit(): void {
    const stage = acquireStage(this.ngZone, this.stage);
    this.activeStage = stage;
    this.ngZone.runOutsideAngular(() => {
      this.seq = stage.addScrollSequence({
        element: this.el.nativeElement,
        images: this.images,
        trackElement: this.trackElement,
        progress: this.progress,
        fit: this.fit,
        effect: this.effect,
        borderRadius: this.borderRadius,
        transition: this.transition,
        onLoad: (i) => this.ngZone.run(() => this.onLoad.emit(i)),
        onHoverChange: (h) => this.ngZone.run(() => this.onHoverChange.emit(h)),
      });
    });
  }
  ngOnChanges(): void {
    this.seq?.update({
      images: this.images,
      trackElement: this.trackElement,
      progress: this.progress,
      fit: this.fit,
      effect: this.effect,
      borderRadius: this.borderRadius,
      transition: this.transition,
    });
  }
  ngOnDestroy(): void {
    if (this.activeStage && this.seq) this.activeStage.removeScrollSequence(this.seq);
    releaseStage(this.stage);
    this.seq = null;
  }
}

@Component({
  selector: "model-3d",
  standalone: true,
  template: "",
  host: { style: "display:block" },
})
export class Model3dComponent implements OnInit, OnChanges, OnDestroy {
  private readonly el = inject(ElementRef<HTMLElement>);
  private readonly ngZone = inject(NgZone);
  private activeStage: ImageStage | null = null;
  private model: ModelHandle | null = null;
  @Input() stage?: ImageStage;
  @Input({ required: true }) source!: string;
  @Input() autoRotate: boolean | number = true;
  @Input() tilt3d = true;
  @Input() tiltStrength = 0.55;
  @Input() scale = 1;
  @Input() padding = 0.78;
  @Input() animation?: boolean | number | string;
  @Output() onLoad = new EventEmitter<ModelLoadInfo>();
  @Output() onHoverChange = new EventEmitter<boolean>();

  ngOnInit(): void {
    const stage = acquireStage(this.ngZone, this.stage);
    this.activeStage = stage;
    this.ngZone.runOutsideAngular(() => {
      this.model = stage.addModel(this.el.nativeElement, {
        source: this.source,
        autoRotate: this.autoRotate,
        tilt3d: this.tilt3d,
        tiltStrength: this.tiltStrength,
        scale: this.scale,
        padding: this.padding,
        animation: this.animation,
        onLoad: (i) => this.ngZone.run(() => this.onLoad.emit(i)),
        onHoverChange: (h) => this.ngZone.run(() => this.onHoverChange.emit(h)),
      });
    });
  }
  ngOnChanges(): void {
    this.model?.update({
      source: this.source,
      autoRotate: this.autoRotate,
      tilt3d: this.tilt3d,
      tiltStrength: this.tiltStrength,
      scale: this.scale,
      padding: this.padding,
      animation: this.animation,
    });
  }
  ngOnDestroy(): void {
    if (this.activeStage && this.model) this.activeStage.removeModel(this.model);
    releaseStage(this.stage);
    this.model = null;
  }
}

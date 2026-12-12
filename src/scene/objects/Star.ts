import * as THREE from 'three';
import type { Palette, SceneObject, StarConfig } from '../../types';
import { easeOutBack, lerp } from '../../utils/math';

const POINTS = 5;
const MIN_SCALE = 0.0001;
// Mức pha trắng cho tia sáng so với màu sao, và bán kính lõi (tỉ lệ kích thước texture).
const GLINT_WHITEN = 0.5;
const CORE_RADIUS_RATIO = 0.12;
// Điểm dừng của dải gradient tia sáng: mờ ở hai đầu, sáng nhất ở giữa.
const RAY_STOPS: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.35, 0.3],
  [0.5, 1],
  [0.65, 0.3],
  [1, 0],
];

/** Vẽ tia sáng chữ thập mảnh + lõi mềm lên canvas, trắng trên nền đen (để dùng với blending cộng). */
function drawGlint(size: number, lineWidth: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D không khả dụng');
  const c = size / 2;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'lighter';

  const horizontal = ctx.createLinearGradient(0, 0, size, 0);
  const vertical = ctx.createLinearGradient(0, 0, 0, size);
  for (const [stop, alpha] of RAY_STOPS) {
    horizontal.addColorStop(stop, `rgba(255,255,255,${alpha})`);
    vertical.addColorStop(stop, `rgba(255,255,255,${alpha})`);
  }
  ctx.fillStyle = horizontal;
  ctx.fillRect(0, c - lineWidth / 2, size, lineWidth);
  ctx.fillStyle = vertical;
  ctx.fillRect(c - lineWidth / 2, 0, lineWidth, size);

  const core = ctx.createRadialGradient(c, c, 0, c, c, size * CORE_RADIUS_RATIO);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = core;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

export class Star implements SceneObject {
  readonly object3d = new THREE.Group();

  private readonly geometry: THREE.ExtrudeGeometry;
  private readonly material = new THREE.MeshBasicMaterial();
  private readonly glintTexture: THREE.CanvasTexture;
  private readonly glintMaterial: THREE.SpriteMaterial;
  private readonly glint: THREE.Sprite;
  private readonly baseColor = new THREE.Color();
  private readonly scratch = new THREE.Color();
  private elapsed = 0;
  private revealScale = 1;
  private flash = 0;

  constructor(
    private readonly config: StarConfig,
    palette: Palette,
    baseY: number,
  ) {
    this.geometry = this.createGeometry();
    // Hai tấm sao cắt nhau vuông góc để luôn nhìn thấy khi cây xoay.
    const front = new THREE.Mesh(this.geometry, this.material);
    const cross = new THREE.Mesh(this.geometry, this.material);
    cross.rotation.y = Math.PI / 2;

    this.glintTexture = new THREE.CanvasTexture(drawGlint(config.glintTextureSize, config.glintLineWidth));
    this.glintTexture.colorSpace = THREE.SRGBColorSpace;
    this.glintMaterial = new THREE.SpriteMaterial({
      map: this.glintTexture,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    this.glint = new THREE.Sprite(this.glintMaterial);
    this.glint.scale.set(config.glintSize, config.glintSize, 1);

    this.object3d.add(front, cross, this.glint);
    this.object3d.position.y = baseY + config.outerRadius * config.centerLiftRatio;
    this.setPalette(palette);
  }

  update(delta: number): void {
    this.elapsed += delta;
    const { pulseSpeed, pulseAmount, spinSpeed, glintOpacity, glintSize, flashBoost } = this.config;
    const pulse = Math.sin(this.elapsed * pulseSpeed);
    const pulse01 = 0.5 + 0.5 * pulse;
    this.object3d.scale.setScalar(Math.max(this.revealScale, MIN_SCALE) * (1 + pulseAmount * pulse));
    this.object3d.rotation.y += spinSpeed * delta;
    this.material.color.copy(this.scratch.copy(this.baseColor).multiplyScalar(1 - pulseAmount * (1 - pulse)));

    const flashScale = 1 + this.flash * flashBoost;
    this.glint.scale.set(glintSize * flashScale, glintSize * flashScale, 1);
    this.glintMaterial.opacity = Math.min(1, lerp(glintOpacity[0], glintOpacity[1], pulse01) + this.flash);
  }

  /** Sao bật ra với độ nảy; tia sáng loé mạnh ở giữa khoảng thời gian rồi dịu lại. */
  reveal(progress: number): void {
    this.revealScale = easeOutBack(progress, this.config.popOvershoot);
    this.flash = Math.sin(Math.PI * progress);
    this.object3d.visible = progress > 0;
  }

  setPalette(palette: Palette): void {
    this.baseColor.setHex(palette.star);
    this.material.color.copy(this.baseColor);
    this.glintMaterial.color.copy(this.baseColor).lerp(this.scratch.set(0xffffff), GLINT_WHITEN);
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.glintTexture.dispose();
    this.glintMaterial.dispose();
    this.object3d.removeFromParent();
  }

  private createGeometry(): THREE.ExtrudeGeometry {
    const { outerRadius, innerRadius, depth } = this.config;
    const shape = new THREE.Shape();
    const vertices = POINTS * 2;
    for (let i = 0; i < vertices; i++) {
      const radius = i % 2 === 0 ? outerRadius : innerRadius;
      const angle = Math.PI / 2 + (i * Math.PI) / POINTS;
      const x = Math.cos(angle) * radius;
      const y = Math.sin(angle) * radius;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    shape.closePath();
    const geometry = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    geometry.translate(0, 0, -depth / 2);
    return geometry;
  }
}

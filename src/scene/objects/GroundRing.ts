import * as THREE from 'three';
import type { GroundRingConfig, MandalaElement, Palette, SceneObject } from '../../types';
import { easeOutCubic, lerp } from '../../utils/math';

const TAU = Math.PI * 2;

interface MandalaLayer {
  readonly mesh: THREE.Mesh;
  readonly geometry: THREE.CircleGeometry;
  readonly material: THREE.MeshBasicMaterial;
  readonly texture: THREE.CanvasTexture;
  readonly speed: number;
  /** +1 / -1: chiều của phần xoay thêm khi intro, để hai lớp quay ngược nhau. */
  readonly spinSign: number;
  angle: number;
}

/** Vẽ một phần tử mandala (nét trắng trên nền đen); bán kính tính theo px. */
function drawElement(
  ctx: CanvasRenderingContext2D,
  element: MandalaElement,
  radiusPx: number,
  linePx: number,
): void {
  ctx.lineWidth = linePx * element.width;
  ctx.beginPath();
  if (element.kind === 'circle') {
    ctx.arc(0, 0, element.radius * radiusPx, 0, TAU);
  } else if (element.kind === 'dashes') {
    const pitch = TAU / element.count;
    for (let k = 0; k < element.count; k++) {
      const start = k * pitch;
      ctx.moveTo(Math.cos(start) * element.radius * radiusPx, Math.sin(start) * element.radius * radiusPx);
      ctx.arc(0, 0, element.radius * radiusPx, start, start + pitch * element.fill);
    }
  } else {
    for (let k = 0; k < element.count; k++) {
      const a = (k / element.count) * TAU;
      ctx.moveTo(Math.cos(a) * element.from * radiusPx, Math.sin(a) * element.from * radiusPx);
      ctx.lineTo(Math.cos(a) * element.to * radiusPx, Math.sin(a) * element.to * radiusPx);
    }
  }
  ctx.stroke();
}

function drawMandala(
  size: number,
  pattern: readonly MandalaElement[],
  lineWidthWorld: number,
  layerRadiusWorld: number,
): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D không khả dụng');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = '#fff';
  ctx.lineCap = 'butt';
  const radiusPx = size / 2;
  // Đổi độ dày nét từ đơn vị thế giới sang px của texture để mọi lớp có nét dày như nhau trên màn hình.
  const linePx = (lineWidthWorld / layerRadiusWorld) * radiusPx;
  pattern.forEach((element) => drawElement(ctx, element, radiusPx, linePx));
  return canvas;
}

export class GroundRing implements SceneObject {
  readonly object3d = new THREE.Group();

  private readonly layers: MandalaLayer[];
  private spinOffset = 0;

  constructor(
    private readonly config: GroundRingConfig,
    palette: Palette,
  ) {
    // Xoay -90 độ quanh X để mặt phẳng XY nằm ngang; trục Z cục bộ thành trục Y thế giới.
    this.object3d.rotation.x = -Math.PI / 2;
    this.object3d.position.y = config.y;
    const innerRadius = config.outerRadius * config.innerRatio;
    this.layers = [
      this.createLayer(config.outerPattern, config.outerRadius, config.outerSpeed, 1, 0),
      this.createLayer(config.innerPattern, innerRadius, config.innerSpeed, -1, config.innerLift),
    ];
    this.setPalette(palette);
  }

  update(delta: number): void {
    for (const layer of this.layers) {
      layer.angle += layer.speed * delta;
      layer.mesh.rotation.z = layer.angle + layer.spinSign * this.spinOffset;
    }
  }

  /** Vòng sàn hiện dần, phóng từ nhỏ lên và xoay thêm một đoạn rồi chậm lại. */
  reveal(progress: number): void {
    const { introStartScale, introSpin } = this.config;
    const eased = easeOutCubic(progress);
    this.object3d.scale.setScalar(lerp(introStartScale, 1, eased));
    this.spinOffset = (1 - eased) * introSpin;
    for (const layer of this.layers) layer.material.opacity = progress;
    this.object3d.visible = progress > 0;
  }

  setPalette(palette: Palette): void {
    for (const layer of this.layers)
      layer.material.color.setHex(palette.ring).multiplyScalar(this.config.brightness);
  }

  dispose(): void {
    for (const layer of this.layers) {
      layer.geometry.dispose();
      layer.material.dispose();
      layer.texture.dispose();
    }
    this.object3d.removeFromParent();
  }

  private createLayer(
    pattern: readonly MandalaElement[],
    radius: number,
    speed: number,
    spinSign: number,
    lift: number,
  ): MandalaLayer {
    const { textureSize, lineWidth, anisotropy, segments } = this.config;
    const texture = new THREE.CanvasTexture(drawMandala(textureSize, pattern, lineWidth, radius));
    texture.colorSpace = THREE.SRGBColorSpace;
    // Anisotropic + mipmap để nét mảnh không bị mất khi nhìn xiên từ trên cao.
    texture.anisotropy = anisotropy;
    const geometry = new THREE.CircleGeometry(radius, segments);
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.z = lift;
    this.object3d.add(mesh);
    return { mesh, geometry, material, texture, speed, spinSign, angle: 0 };
  }
}

import * as THREE from 'three';
import type { GroundRingConfig, MandalaElement, Palette, RingStyle, SceneObject } from '../../types';
import { easeOutCubic, lerp } from '../../utils/math';

const TAU = Math.PI * 2;

interface MandalaLayer {
  readonly mesh: THREE.Mesh;
  readonly geometry: THREE.CircleGeometry;
  readonly material: THREE.MeshBasicMaterial;
  texture: THREE.CanvasTexture;
  readonly speed: number;
  readonly spinSign: number;
  angle: number;
}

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
    for (let k = 0; k < element.count; k += 1) {
      const start = k * pitch;
      ctx.moveTo(Math.cos(start) * element.radius * radiusPx, Math.sin(start) * element.radius * radiusPx);
      ctx.arc(0, 0, element.radius * radiusPx, start, start + pitch * element.fill);
    }
  } else {
    for (let k = 0; k < element.count; k += 1) {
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
  const linePx = (lineWidthWorld / layerRadiusWorld) * radiusPx;
  pattern.forEach((element) => drawElement(ctx, element, radiusPx, linePx));
  return canvas;
}

function drawPolygon(ctx: CanvasRenderingContext2D, sides: number, r: number, offset = 0): void {
  ctx.beginPath();
  for (let i = 0; i < sides; i += 1) {
    const a = offset + (i / sides) * TAU;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
}

function drawMiniHeart(ctx: CanvasRenderingContext2D, size: number): void {
  ctx.beginPath();
  ctx.moveTo(0, size * 0.55);
  ctx.bezierCurveTo(size, -size * 0.05, size * 0.85, -size * 0.8, size * 0.35, -size * 0.65);
  ctx.bezierCurveTo(size * 0.1, -size * 0.55, 0, -size * 0.3, 0, -size * 0.25);
  ctx.bezierCurveTo(0, -size * 0.3, -size * 0.1, -size * 0.55, -size * 0.35, -size * 0.65);
  ctx.bezierCurveTo(-size * 0.85, -size * 0.8, -size, -size * 0.05, 0, size * 0.55);
  ctx.closePath();
  ctx.stroke();
}

function drawFourPointStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r);
  ctx.closePath();
  ctx.fill();
}

function drawRingDesign(
  size: number,
  style: RingStyle,
  isOuter: boolean,
  pattern: readonly MandalaElement[],
  lineWidthWorld: number,
  layerRadiusWorld: number,
): HTMLCanvasElement {
  if (style === 'mandala') return drawMandala(size, pattern, lineWidthWorld, layerRadiusWorld);

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D không khả dụng');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, size, size);
  ctx.translate(size / 2, size / 2);
  ctx.strokeStyle = '#fff';
  ctx.fillStyle = '#fff';
  ctx.lineCap = 'round';
  const radiusPx = size / 2;
  const linePx = (lineWidthWorld / layerRadiusWorld) * radiusPx;
  ctx.lineWidth = linePx;

  if (style === 'snowflake') {
    if (isOuter) {
      drawPolygon(ctx, 6, radiusPx * 0.94, Math.PI / 6);
      drawPolygon(ctx, 6, radiusPx * 0.9, 0);
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.98, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * radiusPx * 0.56, Math.sin(a) * radiusPx * 0.56);
        ctx.lineTo(Math.cos(a) * radiusPx * 0.95, Math.sin(a) * radiusPx * 0.95);
        ctx.stroke();
        const bx = Math.cos(a) * radiusPx * 0.78;
        const by = Math.sin(a) * radiusPx * 0.78;
        for (const s of [-1, 1]) {
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.lineTo(bx + Math.cos(a + s * 0.7) * radiusPx * 0.12, by + Math.sin(a + s * 0.7) * radiusPx * 0.12);
          ctx.stroke();
        }
      }
    } else {
      drawPolygon(ctx, 6, radiusPx * 0.92, 0);
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.65, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TAU;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * radiusPx * 0.25, Math.sin(a) * radiusPx * 0.25);
        ctx.lineTo(Math.cos(a) * radiusPx * 0.92, Math.sin(a) * radiusPx * 0.92);
        ctx.stroke();
      }
    }
  } else if (style === 'starburst') {
    const spikes = 8;
    const outerR = radiusPx * (isOuter ? 0.97 : 0.92);
    const innerR = radiusPx * (isOuter ? 0.72 : 0.56);
    ctx.beginPath();
    for (let i = 0; i < spikes * 2; i += 1) {
      const a = (i / (spikes * 2)) * TAU + (isOuter ? 0 : Math.PI / 8);
      const r = i % 2 === 0 ? outerR : innerR;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();

    const dots = isOuter ? 24 : 16;
    const dotR = radiusPx * (isOuter ? 0.87 : 0.78);
    for (let i = 0; i < dots; i += 1) {
      const a = (i / dots) * TAU;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * dotR, Math.sin(a) * dotR, linePx * 0.65, 0, TAU);
      ctx.fill();
    }
    if (!isOuter) {
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.45, 0, TAU);
      ctx.stroke();
    }
  } else if (style === 'waves') {
    const petals = isOuter ? 16 : 12;
    const baseR = radiusPx * (isOuter ? 0.84 : 0.74);
    const amp = radiusPx * (isOuter ? 0.08 : 0.09);
    ctx.beginPath();
    const steps = 180;
    for (let i = 0; i <= steps; i += 1) {
      const a = (i / steps) * TAU;
      const r = baseR + Math.sin(a * petals) * amp;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();

    if (isOuter) {
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.96, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < petals; i += 1) {
        const a = ((i + 0.5) / petals) * TAU;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * radiusPx * 0.92, Math.sin(a) * radiusPx * 0.92, linePx * 0.6, 0, TAU);
        ctx.fill();
      }
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.52, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.92, 0, TAU);
      ctx.stroke();
    }
  } else if (style === 'compass') {
    if (isOuter) {
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.97, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.84, 0, TAU);
      ctx.stroke();
      for (let i = 0; i < 48; i += 1) {
        const a = (i / 48) * TAU;
        const major = i % 4 === 0;
        const from = radiusPx * (major ? 0.75 : 0.88);
        const to = radiusPx * 0.96;
        ctx.lineWidth = linePx * (major ? 1.25 : 0.6);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * from, Math.sin(a) * from);
        ctx.lineTo(Math.cos(a) * to, Math.sin(a) * to);
        ctx.stroke();
      }
      ctx.lineWidth = linePx;
      // 4 mũi kim la bàn chính.
      for (let i = 0; i < 4; i += 1) {
        const a = (i * Math.PI) / 2;
        ctx.save();
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(radiusPx * 0.99, 0);
        ctx.lineTo(radiusPx * 0.86, radiusPx * 0.045);
        ctx.lineTo(radiusPx * 0.72, 0);
        ctx.lineTo(radiusPx * 0.86, -radiusPx * 0.045);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    } else {
      for (let i = 0; i < 4; i += 1) {
        const start = (i * Math.PI) / 2 + 0.18;
        ctx.beginPath();
        ctx.arc(0, 0, radiusPx * 0.86, start, start + Math.PI / 2 - 0.36);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, radiusPx * 0.62, start - 0.25, start + Math.PI / 2 - 0.55);
        ctx.stroke();
      }
      drawPolygon(ctx, 4, radiusPx * 0.45, Math.PI / 4);
    }
  } else if (style === 'hearts') {
    if (isOuter) {
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.97, 0, TAU);
      ctx.stroke();
      const count = 12;
      for (let i = 0; i < count; i += 1) {
        const a = (i / count) * TAU;
        ctx.save();
        ctx.rotate(a);
        ctx.translate(0, -radiusPx * 0.82);
        ctx.lineWidth = linePx * 0.85;
        drawMiniHeart(ctx, radiusPx * 0.075);
        ctx.restore();
      }
    } else {
      ctx.setLineDash([linePx * 1.8, linePx * 1.4]);
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.92, 0, TAU);
      ctx.stroke();
      ctx.setLineDash([]);
      const count = 6;
      for (let i = 0; i < count; i += 1) {
        const a = (i / count) * TAU;
        ctx.save();
        ctx.rotate(a);
        ctx.translate(0, -radiusPx * 0.68);
        ctx.lineWidth = linePx * 0.9;
        drawMiniHeart(ctx, radiusPx * 0.1);
        ctx.restore();
      }
    }
  } else {
    // orbit (quỹ đạo tối giản & lấp lánh)
    if (isOuter) {
      ctx.lineWidth = linePx * 0.7;
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.95, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.78, 0.2, TAU - 0.5);
      ctx.stroke();
      for (let i = 0; i < 6; i += 1) {
        const a = (i / 6) * TAU + 0.3;
        const r = i % 2 === 0 ? radiusPx * 0.95 : radiusPx * 0.78;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * r, Math.sin(a) * r, linePx * 1.15, 0, TAU);
        ctx.fill();
      }
      for (let i = 0; i < 4; i += 1) {
        const a = (i / 4) * TAU + Math.PI / 4;
        drawFourPointStar(ctx, Math.cos(a) * radiusPx * 0.86, Math.sin(a) * radiusPx * 0.86, radiusPx * 0.055);
      }
    } else {
      ctx.lineWidth = linePx * 0.7;
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.9, 0, Math.PI * 1.35);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, radiusPx * 0.58, Math.PI * 0.4, TAU + 0.1);
      ctx.stroke();
      for (let i = 0; i < 3; i += 1) {
        const a = (i / 3) * TAU;
        drawFourPointStar(ctx, Math.cos(a) * radiusPx * 0.9, Math.sin(a) * radiusPx * 0.9, radiusPx * 0.075);
      }
    }
  }

  return canvas;
}

export class GroundRing implements SceneObject {
  readonly object3d = new THREE.Group();

  private readonly layers: MandalaLayer[];
  private spinOffset = 0;
  private style: RingStyle = 'mandala';

  constructor(
    private readonly config: GroundRingConfig,
    palette: Palette,
  ) {
    this.object3d.rotation.x = -Math.PI / 2;
    this.object3d.position.y = config.y;
    const innerRadius = config.outerRadius * config.innerRatio;
    this.layers = [
      this.createLayer(config.outerPattern, config.outerRadius, config.outerSpeed, 1, 0, true),
      this.createLayer(config.innerPattern, innerRadius, config.innerSpeed, -1, config.innerLift, false),
    ];
    this.setPalette(palette);
  }

  setStyle(next: RingStyle): void {
    if (this.style === next) return;
    this.style = next;
    const { textureSize, lineWidth, anisotropy, outerPattern, innerPattern, outerRadius, innerRatio } =
      this.config;
    const innerRadius = outerRadius * innerRatio;
    this.layers.forEach((layer, idx) => {
      const isOuter = idx === 0;
      const pattern = isOuter ? outerPattern : innerPattern;
      const radius = isOuter ? outerRadius : innerRadius;
      const nextTex = new THREE.CanvasTexture(
        drawRingDesign(textureSize, next, isOuter, pattern, lineWidth, radius),
      );
      nextTex.colorSpace = THREE.SRGBColorSpace;
      nextTex.anisotropy = anisotropy;
      layer.texture.dispose();
      layer.texture = nextTex;
      layer.material.map = nextTex;
      layer.material.needsUpdate = true;
    });
  }

  update(delta: number): void {
    for (const layer of this.layers) {
      layer.angle += layer.speed * delta;
      layer.mesh.rotation.z = layer.angle + layer.spinSign * this.spinOffset;
    }
  }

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
    isOuter: boolean,
  ): MandalaLayer {
    const { textureSize, lineWidth, anisotropy, segments } = this.config;
    const texture = new THREE.CanvasTexture(
      drawRingDesign(textureSize, this.style, isOuter, pattern, lineWidth, radius),
    );
    texture.colorSpace = THREE.SRGBColorSpace;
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

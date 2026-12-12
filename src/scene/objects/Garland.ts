import * as THREE from 'three';
import type { GarlandConfig, Palette, SceneObject, TreeSurface } from '../../types';
import { blinkLevel, easeOutBack, lerp, progressIn, randRange, smoothstep } from '../../utils/math';

const TAU = Math.PI * 2;
const MIN_SCALE = 0.0001;
const SATURATION = 1;
const INDICES_PER_QUAD = 6;

/** Một đám hạt (THREE.Points) với màu theo đỉnh, cộng sáng (additive). */
interface ParticleSet {
  readonly points: THREE.Points;
  readonly geometry: THREE.BufferGeometry;
  readonly material: THREE.PointsMaterial;
  readonly positions: Float32Array;
  readonly colors: Float32Array;
  readonly positionAttribute: THREE.BufferAttribute;
  readonly colorAttribute: THREE.BufferAttribute;
}

function createParticleSet(count: number, size: number): ParticleSet {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const positionAttribute = new THREE.BufferAttribute(positions, 3);
  const colorAttribute = new THREE.BufferAttribute(colors, 3);
  positionAttribute.setUsage(THREE.DynamicDrawUsage);
  colorAttribute.setUsage(THREE.DynamicDrawUsage);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', positionAttribute);
  geometry.setAttribute('color', colorAttribute);
  const material = new THREE.PointsMaterial({
    size,
    sizeAttenuation: false,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  });
  const points = new THREE.Points(geometry, material);
  // Hạt di chuyển liên tục nên bỏ qua frustum culling.
  points.frustumCulled = false;
  return { points, geometry, material, positions, colors, positionAttribute, colorAttribute };
}

export class Garland implements SceneObject {
  readonly object3d = new THREE.Group();

  private readonly bulbGeometry: THREE.SphereGeometry;
  private readonly bulbMaterial = new THREE.MeshBasicMaterial();
  private readonly bulbs: THREE.InstancedMesh;
  private readonly wireGeometry: THREE.TubeGeometry;
  private readonly wireMaterial = new THREE.MeshBasicMaterial();
  private readonly swirl: ParticleSet;
  private readonly dust: ParticleSet;
  private readonly bulbT: Float32Array;
  private readonly bulbPositions: Float32Array;
  private readonly phases: Float32Array;
  private readonly swirlAngles: Float32Array;
  private readonly dustBase: Float32Array;
  private readonly dustPhases: Float32Array;
  private readonly dustSpeeds: Float32Array;
  private readonly scratch = new THREE.Color();
  private readonly rainbow = new THREE.Color();
  private readonly matrix = new THREE.Matrix4();
  private readonly position = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly rotation = new THREE.Quaternion();
  private colors: THREE.Color[] = [];
  private elapsed = 0;
  // Trạng thái hoạt cảnh: mặc định là trạng thái cuối (cây mọc đủ, dây đã rủ hết, đã ổn định, không còn vòng cầu vồng).
  private growth = 1;
  private drape = 1;
  private settle = 1;
  private swirlAlpha = 0;

  constructor(
    private readonly config: GarlandConfig,
    palette: Palette,
    private readonly surface: TreeSurface,
  ) {
    const { bulbCount, bulbRadius, sphereSegments, chaseWaves, swirl, dust } = config;
    this.bulbGeometry = new THREE.SphereGeometry(bulbRadius, sphereSegments, sphereSegments);
    this.bulbs = new THREE.InstancedMesh(this.bulbGeometry, this.bulbMaterial, bulbCount);
    this.bulbs.frustumCulled = false;
    this.bulbT = new Float32Array(bulbCount);
    this.bulbPositions = new Float32Array(bulbCount * 3);
    this.phases = new Float32Array(bulbCount);
    this.placeBulbs();
    this.wireGeometry = this.createWire();
    const wire = new THREE.Mesh(this.wireGeometry, this.wireMaterial);
    wire.frustumCulled = false;

    this.swirl = createParticleSet(swirl.count, swirl.size);
    this.swirlAngles = new Float32Array(swirl.count);
    this.dust = createParticleSet(dust.count, dust.size);
    this.dustBase = new Float32Array(dust.count * 3);
    this.dustPhases = new Float32Array(dust.count);
    this.dustSpeeds = new Float32Array(dust.count);
    this.seedParticles();

    this.object3d.add(this.bulbs, wire, this.swirl.points, this.dust.points);
    // Pha theo vị trí dọc dây tạo hiệu ứng sáng chạy dọc đường xoắn.
    for (let i = 0; i < bulbCount; i++) this.phases[i] = (i / bulbCount) * chaseWaves * TAU;
    this.applyFront();
    this.setPalette(palette);
  }

  update(delta: number): void {
    this.elapsed += delta;
    this.applyChase();
    this.updateParticles();
  }

  /**
   * progress 0..1: đoạn đầu (growFraction) vòng cầu vồng và bụi lấp lánh đi theo mũi tăng trưởng của cây
   * (dây và bóng đèn còn ẩn); từ drapeStart dây và bóng đèn rủ dần từ đỉnh xuống chân cây, đồng thời
   * bóng đổi từ cầu vồng sang màu palette. Vòng cầu vồng tắt dần trong khoảng [growFraction, drapeStart],
   * tức ngay khi cây mọc xong và trước khi dây bắt đầu rủ.
   */
  reveal(progress: number): void {
    const { growFraction, drapeStart, swirl } = this.config;
    this.growth = progressIn(progress, 0, growFraction);
    const drapeLinear = progressIn(progress, drapeStart, 1);
    // Rủ chậm, đều quanh thân cây; chỉ êm ở lúc bắt đầu và lúc chạm chân cây.
    this.drape = smoothstep(0, 1, drapeLinear);
    this.settle = drapeLinear;
    const swirlFadeOut = progressIn(progress, growFraction, drapeStart);
    this.swirlAlpha = progressIn(progress, 0, swirl.fadeIn) * (1 - swirlFadeOut);
    this.applyFront();
  }

  setPalette(palette: Palette): void {
    this.colors = palette.garland.map((hex) => new THREE.Color(hex));
    this.wireMaterial.color.copy(this.colors[0]).multiplyScalar(this.config.wireBrightness);
    this.applyChase();
  }

  dispose(): void {
    this.bulbs.dispose();
    this.bulbGeometry.dispose();
    this.bulbMaterial.dispose();
    this.wireGeometry.dispose();
    this.wireMaterial.dispose();
    for (const set of [this.swirl, this.dust]) {
      set.geometry.dispose();
      set.material.dispose();
    }
    this.object3d.removeFromParent();
  }

  /** Độ cao thế giới tương ứng với tham số xoắn t (0..1). */
  private heightAt(t: number): number {
    const { heightRange } = this.config;
    return (
      this.surface.minY + (this.surface.maxY - this.surface.minY) * lerp(heightRange[0], heightRange[1], t)
    );
  }

  /** Điểm trên đường xoắn ốc: góc tăng đều theo t, bán kính bám theo bóng dáng nón. */
  private helixPoint(t: number, out: THREE.Vector3): THREE.Vector3 {
    const y = this.heightAt(t);
    const angle = t * this.config.turns * TAU;
    const radius = this.surface.radiusAt(y) + this.config.surfaceOffset;
    return out.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
  }

  private placeBulbs(): void {
    const { bulbCount } = this.config;
    for (let i = 0; i < bulbCount; i++) {
      const t = i / (bulbCount - 1);
      this.bulbT[i] = t;
      this.helixPoint(t, this.position).toArray(this.bulbPositions, i * 3);
    }
  }

  private createWire(): THREE.TubeGeometry {
    const { wireSegments, wireRadius, wireRadialSegments } = this.config;
    const points: THREE.Vector3[] = [];
    for (let i = 0; i <= wireSegments; i++)
      points.push(this.helixPoint(i / wireSegments, new THREE.Vector3()));
    const curve = new THREE.CatmullRomCurve3(points);
    return new THREE.TubeGeometry(curve, wireSegments, wireRadius, wireRadialSegments, false);
  }

  private seedParticles(): void {
    const { swirl, dust } = this.config;
    for (let i = 0; i < swirl.count; i++) this.swirlAngles[i] = (i / swirl.count) * TAU;
    const yMin = this.surface.minY;
    const yMax = this.surface.maxY + dust.topExtension;
    for (let i = 0; i < dust.count; i++) {
      const y = randRange(yMin, yMax);
      const radius =
        this.surface.radiusAt(y) * randRange(dust.radiusScale[0], dust.radiusScale[1]) + dust.edgeSoftness;
      const angle = randRange(0, TAU);
      this.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius).toArray(this.dustBase, i * 3);
      this.dustPhases[i] = randRange(0, TAU);
      this.dustSpeeds[i] = randRange(dust.twinkleSpeed[0], dust.twinkleSpeed[1]);
    }
  }

  /** Bóng đèn và dây rủ dần từ đỉnh (t=1) xuống chân (t=0) theo `drape`; mỗi bóng nảy ra khi mũi rủ đi qua. */
  private applyFront(): void {
    const { popWidth, popOvershoot, wireSegments, wireRadialSegments } = this.config;
    const reach = this.drape * (1 + popWidth);
    for (let i = 0; i < this.bulbs.count; i++) {
      const local = progressIn(reach - (1 - this.bulbT[i]), 0, popWidth);
      this.scale.setScalar(Math.max(easeOutBack(local, popOvershoot), MIN_SCALE));
      this.position.fromArray(this.bulbPositions, i * 3);
      this.bulbs.setMatrixAt(i, this.matrix.compose(this.position, this.rotation, this.scale));
    }
    this.bulbs.instanceMatrix.needsUpdate = true;
    // Chỉ số TubeGeometry xếp theo từng đoạn dọc đường cong nên phần đỉnh là phần đuôi của dải chỉ số.
    const firstSegment = Math.floor((1 - this.drape) * wireSegments);
    const indicesPerSegment = wireRadialSegments * INDICES_PER_QUAD;
    this.wireGeometry.setDrawRange(
      firstSegment * indicesPerSegment,
      (wireSegments - firstSegment) * indicesPerSegment,
    );
  }

  private applyChase(): void {
    const { chaseSpeed, chaseFloor, brightness, swirl } = this.config;
    const bulbCount = this.bulbs.count;
    const scale = lerp(1, brightness, this.settle);
    for (let i = 0; i < bulbCount; i++) {
      const base = this.colors[i % this.colors.length];
      const level = blinkLevel(this.elapsed, this.phases[i], -chaseSpeed, chaseFloor) * scale;
      this.scratch.copy(base).multiplyScalar(level);
      if (this.settle < 1) {
        const hue = (i / bulbCount + this.elapsed * swirl.hueSpeed) % 1;
        this.rainbow.setHSL(hue, SATURATION, swirl.lightness).multiplyScalar(scale);
        this.scratch.lerp(this.rainbow, 1 - this.settle);
      }
      this.bulbs.setColorAt(i, this.scratch);
    }
    if (this.bulbs.instanceColor) this.bulbs.instanceColor.needsUpdate = true;
  }

  private updateParticles(): void {
    const frontY = this.heightAt(this.growth);
    this.updateSwirl(frontY);
    this.updateDust(frontY);
  }

  /** Vòng hạt cầu vồng quay quanh cây ở độ cao mũi tăng trưởng. */
  private updateSwirl(frontY: number): void {
    const { swirl } = this.config;
    const { positions, colors, positionAttribute, colorAttribute } = this.swirl;
    const radius = this.surface.radiusAt(frontY) + swirl.radiusOffset;
    for (let i = 0; i < swirl.count; i++) {
      const angle = this.swirlAngles[i] + this.elapsed * swirl.speed;
      const y =
        frontY +
        Math.sin(angle * 3 + this.elapsed * swirl.wobbleSpeed) * swirl.wobble +
        ((i % 3) - 1) * swirl.spread;
      const k = i * 3;
      positions[k] = Math.cos(angle) * radius;
      positions[k + 1] = y;
      positions[k + 2] = Math.sin(angle) * radius;
      const hue = (i / swirl.count + this.elapsed * swirl.hueSpeed) % 1;
      this.scratch
        .setHSL(hue, SATURATION, swirl.lightness)
        .multiplyScalar(this.swirlAlpha)
        .toArray(colors, k);
    }
    positionAttribute.needsUpdate = true;
    colorAttribute.needsUpdate = true;
  }

  /** Bụi lấp lánh trôi nhẹ, chỉ sáng ở phần cây chưa mọc (phía trên mũi tăng trưởng). */
  private updateDust(frontY: number): void {
    const { dust } = this.config;
    const { positions, colors, positionAttribute, colorAttribute } = this.dust;
    for (let i = 0; i < dust.count; i++) {
      const k = i * 3;
      const baseY = this.dustBase[k + 1];
      const drift = Math.sin(this.elapsed * dust.driftSpeed + this.dustPhases[i]) * dust.drift;
      positions[k] = this.dustBase[k];
      positions[k + 1] = baseY + drift;
      positions[k + 2] = this.dustBase[k + 2];
      const twinkle = 0.5 + 0.5 * Math.sin(this.elapsed * this.dustSpeeds[i] + this.dustPhases[i]);
      const above = smoothstep(frontY, frontY + dust.edgeSoftness, baseY);
      const level = twinkle * twinkle * above * this.swirlAlpha * dust.brightness;
      colors[k] = level;
      colors[k + 1] = level;
      colors[k + 2] = level;
    }
    positionAttribute.needsUpdate = true;
    colorAttribute.needsUpdate = true;
  }
}

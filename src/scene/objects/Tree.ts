import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Palette, SceneObject, TreeConfig, TreeSurface } from '../../types';
import { easeOutBack, easeOutCubic, lerp, mulberry32, progressIn, smoothstep } from '../../utils/math';

const MIN_SCALE = 0.0001;
/** Tỉ lệ bán kính trong cùng (so với mép) nơi búi lá còn được rải. */
const INNER_RADIUS_RATIO = 0.08;
/** Độ thụt vào trong của gốc búi so với mặt nón. */
const TUFT_SINK = 0.03;
/** Mức pha giữa hướng dốc mặt nón và hướng thẳng ra ngoài (0 = theo dốc, 1 = ra ngoài). */
const OUTWARD_BLEND = 0.45;
/** Chiều cao tối đa (tỉ lệ chiều cao tầng) của các búi viền. */
const RIM_HEIGHT_RATIO = 0.04;
/** Độ chúc xuống của búi viền (thành phần y của hướng). */
const RIM_DROOP = 0.35;
/** Số giá trị ngẫu nhiên lưu cho mỗi búi: trộn màu, độ sáng, lệch hue, lệch bão hòa. */
const RAND_STRIDE = 4;

interface Tier {
  readonly group: THREE.Group;
  readonly tufts: THREE.InstancedMesh;
  /** Vị trí dọc theo chiều cao tầng (0 = mép dưới, 1 = đỉnh) cho từng búi, dùng để tô gradient. */
  readonly heightT: Float32Array;
  /** Giá trị ngẫu nhiên cố định cho từng búi (RAND_STRIDE giá trị mỗi búi). */
  readonly rand: Float32Array;
  readonly baseY: number;
  readonly radius: number;
  readonly height: number;
}

export class Tree implements SceneObject, TreeSurface {
  readonly object3d = new THREE.Group();
  readonly minY: number;
  readonly maxY: number;

  private readonly tiers: Tier[] = [];
  private readonly foliageMaterial = new THREE.MeshStandardMaterial({
    roughness: 0.85,
    metalness: 0,
    flatShading: true,
  });
  private readonly coreMaterial = new THREE.MeshStandardMaterial({ roughness: 0.95, metalness: 0 });
  private readonly trunkMaterial = new THREE.MeshLambertMaterial();
  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly tuftGeometry: THREE.BufferGeometry;
  private readonly trunk: THREE.Mesh;
  private readonly dark = new THREE.Color();
  private readonly light = new THREE.Color();
  private readonly scratch = new THREE.Color();
  private readonly hsl = { h: 0, s: 0, l: 0 };

  constructor(
    private readonly config: TreeConfig,
    palette: Palette,
  ) {
    this.tuftGeometry = this.buildTuftGeometry();
    this.geometries.push(this.tuftGeometry);
    this.buildTiers();
    this.trunk = this.buildTrunk();
    const top = this.tiers[this.tiers.length - 1];
    this.minY = config.trunkHeight;
    this.maxY = top.baseY + top.height;
    this.setPalette(palette);
  }

  /** Bán kính ngoài cùng của cây tại độ cao y (lớn nhất trong các tầng chồng nhau). */
  radiusAt(y: number): number {
    let radius = 0;
    for (const tier of this.tiers) {
      const t = (y - tier.baseY) / tier.height;
      if (t >= 0 && t <= 1) radius = Math.max(radius, tier.radius * (1 - t));
    }
    return radius;
  }

  update(): void {
    // Cây tĩnh: chuyển động do nhóm cha xoay.
  }

  /** Thân cây trồi lên trước, sau đó từng tầng mọc từ dưới lên với hiệu ứng nảy. */
  reveal(progress: number): void {
    const { trunkRevealEnd, tiersRevealStart, tierWindow, popOvershoot } = this.config;
    const trunkT = progressIn(progress, 0, trunkRevealEnd);
    this.trunk.visible = trunkT > 0;
    this.trunk.scale.y = Math.max(easeOutCubic(trunkT), MIN_SCALE);

    const tiersT = progressIn(progress, tiersRevealStart, 1);
    const last = Math.max(1, this.tiers.length - 1);
    this.tiers.forEach((tier, i) => {
      const start = (i / last) * (1 - tierWindow);
      const local = progressIn(tiersT, start, start + tierWindow);
      tier.group.visible = local > 0;
      tier.group.scale.setScalar(Math.max(easeOutBack(local, popOvershoot), MIN_SCALE));
    });
  }

  setPalette(palette: Palette): void {
    this.dark.setHex(palette.foliageDark);
    this.light.setHex(palette.foliageLight);
    const last = Math.max(1, this.tiers.length - 1);
    this.tiers.forEach((tier, i) => {
      const tierFactor = lerp(this.config.bottomFactor, 1, i / last);
      this.paintTier(tier, tierFactor, i === this.tiers.length - 1);
    });
    this.coreMaterial.color.copy(this.dark).multiplyScalar(this.config.coreBrightness);
    this.trunkMaterial.color.setHex(palette.trunk);
  }

  dispose(): void {
    this.tiers.forEach((tier) => tier.tufts.dispose());
    this.geometries.forEach((g) => g.dispose());
    this.foliageMaterial.dispose();
    this.coreMaterial.dispose();
    this.trunkMaterial.dispose();
    this.object3d.removeFromParent();
  }

  /** Tô màu từng búi lá: tối -> sáng theo chiều cao, tầng thấp tối hơn, bóng tầng trên đổ xuống. */
  private paintTier(tier: Tier, tierFactor: number, isTop: boolean): void {
    const { shadowStart, shadowEnd, shadowFactor } = this.config;
    const count = tier.tufts.count;
    for (let i = 0; i < count; i++) {
      const h = tier.heightT[i];
      const o = i * RAND_STRIDE;
      const t = Math.min(1, Math.pow(h, 0.8) * 0.75 + tier.rand[o] * 0.25);
      // Bóng của tầng phía trên đổ xuống phần trên của tầng này (trừ tầng cao nhất vì đỉnh nó lộ ra).
      const shadow = isTop ? 1 : lerp(1, shadowFactor, smoothstep(shadowStart, shadowEnd, h));
      const jitter = lerp(0.8, 1.1, tier.rand[o + 1]);
      this.scratch
        .copy(this.dark)
        .lerp(this.light, t)
        .multiplyScalar(tierFactor * shadow * jitter);
      this.scratch.getHSL(this.hsl);
      this.scratch.setHSL(
        this.hsl.h + (tier.rand[o + 2] - 0.5) * 0.04,
        Math.min(1, Math.max(0, this.hsl.s + (tier.rand[o + 3] - 0.5) * 0.1)),
        this.hsl.l,
      );
      tier.tufts.setColorAt(i, this.scratch);
    }
    if (tier.tufts.instanceColor) tier.tufts.instanceColor.needsUpdate = true;
  }

  /** Một búi gồm nhiều lá kim xòe nhẹ quanh trục +Z, gốc ở gốc tọa độ. */
  private buildTuftGeometry(): THREE.BufferGeometry {
    const { config } = this;
    const rng = mulberry32(config.seed);
    const needles: THREE.BufferGeometry[] = [];
    const matrix = new THREE.Matrix4();
    const spin = new THREE.Matrix4();
    for (let n = 0; n < config.needlesPerTuft; n++) {
      const length = config.needleLength * lerp(0.75, 1.15, rng());
      const needle = new THREE.ConeGeometry(config.needleRadius, length, 3, 1, true);
      // Đưa gốc về gốc tọa độ rồi quay từ +Y sang +Z.
      needle.translate(0, length / 2, 0);
      needle.rotateX(Math.PI / 2);
      // Nghiêng ngẫu nhiên quanh trục búi (ngoại trừ lá đầu tiên nằm đúng trục).
      const tilt = n === 0 ? 0 : config.needleSpread * Math.sqrt(rng());
      const azimuth = rng() * Math.PI * 2;
      matrix.makeRotationX(tilt);
      spin.makeRotationZ(azimuth);
      needle.applyMatrix4(matrix).applyMatrix4(spin);
      needles.push(needle);
    }
    const merged = mergeGeometries(needles, false);
    needles.forEach((needle) => needle.dispose());
    return merged;
  }

  private buildTiers(): void {
    const { config } = this;
    const rng = mulberry32(config.seed + 1);
    let baseY = config.trunkHeight;
    for (let i = 0; i < config.tiers; i++) {
      const radius = config.baseRadius * (1 - i * config.radiusShrink);
      const height = radius * config.heightRatio;
      this.tiers.push(this.createTier(i, baseY, radius, height, rng));
      baseY += height * config.stepRatio;
    }
  }

  private createTier(index: number, baseY: number, radius: number, height: number, rng: () => number): Tier {
    const { config } = this;
    const group = new THREE.Group();
    group.position.y = baseY;
    group.rotation.y = index * config.tierTwist;

    // Lõi tối: lấp khe giữa các búi lá để khe trông như bóng đổ sâu thay vì thấy nền phía sau.
    const coreGeometry = new THREE.ConeGeometry(
      radius * config.coreInset,
      height,
      config.radialSegments,
      1,
      false,
    );
    // Đưa gốc về mép dưới để khi scale thì tầng mọc lên từ đáy.
    coreGeometry.translate(0, height / 2, 0);
    const core = new THREE.Mesh(coreGeometry, this.coreMaterial);
    group.add(core);
    this.geometries.push(coreGeometry);

    const slant = Math.hypot(radius, height);
    const bodyCount = Math.round(Math.PI * radius * slant * config.tuftDensity);
    const rimCount = Math.round(2 * Math.PI * radius * config.rimDensity);
    const count = bodyCount + rimCount;
    const tufts = new THREE.InstancedMesh(this.tuftGeometry, this.foliageMaterial, count);
    const heightT = new Float32Array(count);
    const rand = new Float32Array(count * RAND_STRIDE);

    const position = new THREE.Vector3();
    const direction = new THREE.Vector3();
    const outward = new THREE.Vector3();
    const jitter = new THREE.Vector3();
    const quaternion = new THREE.Quaternion();
    const roll = new THREE.Quaternion();
    const scale = new THREE.Vector3();
    const matrix = new THREE.Matrix4();
    const zAxis = new THREE.Vector3(0, 0, 1);
    const rMin = INNER_RADIUS_RATIO * radius;

    for (let i = 0; i < count; i++) {
      const isRim = i >= bodyCount;
      const theta = rng() * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      outward.set(cos, 0, sin);

      let r: number;
      let y: number;
      if (isRim) {
        r = radius;
        y = height * RIM_HEIGHT_RATIO * rng();
        // Búi viền chĩa ra ngoài và hơi chúc xuống.
        direction.set(cos, -RIM_DROOP, sin).normalize();
      } else {
        // Rải đều theo diện tích mặt nón: r tỉ lệ căn bậc hai của số ngẫu nhiên đều.
        r = radius * Math.sqrt(lerp(INNER_RADIUS_RATIO * INNER_RADIUS_RATIO, 1, rng()));
        r = Math.max(r, rMin);
        y = height * (1 - r / radius);
        // Hướng từ đỉnh xuống điểm đó, pha về phía thẳng ra ngoài.
        direction.set(radius * cos, -height, radius * sin).normalize();
        direction.lerp(outward, OUTWARD_BLEND).normalize();
      }

      jitter.set(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(2 * config.tuftJitter);
      direction.add(jitter).normalize();

      position.set(cos * (r - TUFT_SINK), y, sin * (r - TUFT_SINK));
      quaternion.setFromUnitVectors(zAxis, direction);
      roll.setFromAxisAngle(zAxis, rng() * Math.PI * 2);
      quaternion.multiply(roll);

      const rt = r / radius;
      const s = lerp(config.tuftScale[0], config.tuftScale[1], rng()) * lerp(0.85, 1.2, rt);
      scale.setScalar(s);
      matrix.compose(position, quaternion, scale);
      tufts.setMatrixAt(i, matrix);

      heightT[i] = Math.min(1, Math.max(0, y / height));
      const o = i * RAND_STRIDE;
      rand[o] = rng();
      rand[o + 1] = rng();
      rand[o + 2] = rng();
      rand[o + 3] = rng();
    }
    tufts.instanceMatrix.needsUpdate = true;
    group.add(tufts);
    this.object3d.add(group);
    return { group, tufts, heightT, rand, baseY, radius, height };
  }

  private buildTrunk(): THREE.Mesh {
    const { config } = this;
    const height = config.trunkHeight + config.trunkOverlap;
    const geometry = new THREE.CylinderGeometry(
      config.trunkRadius * config.trunkTaper,
      config.trunkRadius,
      height,
      config.radialSegments,
    );
    geometry.translate(0, height / 2, 0);
    const mesh = new THREE.Mesh(geometry, this.trunkMaterial);
    this.object3d.add(mesh);
    this.geometries.push(geometry);
    return mesh;
  }
}

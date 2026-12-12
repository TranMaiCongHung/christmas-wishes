import * as THREE from 'three';
import type { OrnamentsConfig, Palette, SceneObject, TreeSurface } from '../../types';
import { blinkLevel, easeOutBack, lerp, progressIn, randInt, randRange } from '../../utils/math';

// Slot màu ngẫu nhiên (Uint8), được lấy modulo theo số màu của palette.
const COLOR_SLOT_RANGE = 256;
const MIN_SCALE = 0.0001;

/** Một nhóm instance (bóng hoặc đèn nhỏ) với thông tin nhấp nháy riêng cho từng instance. */
interface Layer {
  readonly mesh: THREE.InstancedMesh;
  readonly colorSlots: Uint8Array;
  readonly phases: Float32Array;
  readonly speeds: Float32Array;
  readonly positions: Float32Array;
  /** Độ cao chuẩn hoá 0..1 của từng instance, dùng để so le hiệu ứng xuất hiện. */
  readonly heights: Float32Array;
  readonly floor: number;
  readonly brightness: number;
  colors: THREE.Color[];
}

export class Ornaments implements SceneObject {
  readonly object3d = new THREE.Group();

  private readonly geometries: THREE.SphereGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly balls: Layer;
  private readonly lights: Layer;
  private readonly scratch = new THREE.Color();
  private readonly matrix = new THREE.Matrix4();
  private readonly position = new THREE.Vector3();
  private readonly scale = new THREE.Vector3();
  private readonly rotation = new THREE.Quaternion();
  private elapsed = 0;

  constructor(
    private readonly config: OrnamentsConfig,
    palette: Palette,
    surface: TreeSurface,
  ) {
    this.balls = this.createLayer(
      config.ballCount,
      config.ballRadius,
      new THREE.MeshLambertMaterial(),
      config.ballBlinkFloor,
      1,
      surface,
    );
    this.lights = this.createLayer(
      config.lightCount,
      config.lightRadius,
      new THREE.MeshBasicMaterial(),
      config.lightBlinkFloor,
      config.lightBrightness,
      surface,
    );
    this.setPalette(palette);
  }

  update(delta: number): void {
    this.elapsed += delta;
    this.applyBlink(this.balls);
    this.applyBlink(this.lights);
  }

  /** Mỗi vật nảy ra theo độ cao: vật thấp xuất hiện trước. */
  reveal(progress: number): void {
    this.revealLayer(this.balls, progress);
    this.revealLayer(this.lights, progress);
  }

  setPalette(palette: Palette): void {
    this.balls.colors = palette.ornaments.map((hex) => new THREE.Color(hex));
    this.lights.colors = palette.lights.map((hex) => new THREE.Color(hex));
    this.applyBlink(this.balls);
    this.applyBlink(this.lights);
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.balls.mesh.dispose();
    this.lights.mesh.dispose();
    this.object3d.removeFromParent();
  }

  private createLayer(
    count: number,
    radius: number,
    material: THREE.Material,
    floor: number,
    brightness: number,
    surface: TreeSurface,
  ): Layer {
    const { sphereSegments, heightRange, surfaceOffset, blinkSpeed } = this.config;
    const geometry = new THREE.SphereGeometry(radius, sphereSegments, sphereSegments);
    const mesh = new THREE.InstancedMesh(geometry, material, count);
    // Instance thay đổi scale mỗi khung trong intro nên bounding sphere cố định sẽ sai.
    mesh.frustumCulled = false;
    const colorSlots = new Uint8Array(count);
    const phases = new Float32Array(count);
    const speeds = new Float32Array(count);
    const positions = new Float32Array(count * 3);
    const heights = new Float32Array(count);
    const span = surface.maxY - surface.minY;
    for (let i = 0; i < count; i++) {
      // 1 - sqrt(u) dồn nhiều vật xuống dưới, tương ứng diện tích mặt nón lớn hơn ở đáy.
      const t = lerp(heightRange[0], heightRange[1], 1 - Math.sqrt(Math.random()));
      const y = surface.minY + span * t;
      const angle = randRange(0, Math.PI * 2);
      const r = surface.radiusAt(y) + surfaceOffset + radius;
      this.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r).toArray(positions, i * 3);
      heights[i] = t;
      colorSlots[i] = randInt(COLOR_SLOT_RANGE);
      phases[i] = randRange(0, Math.PI * 2);
      speeds[i] = randRange(blinkSpeed[0], blinkSpeed[1]);
    }
    this.geometries.push(geometry);
    this.materials.push(material);
    this.object3d.add(mesh);
    const layer: Layer = {
      mesh,
      colorSlots,
      phases,
      speeds,
      positions,
      heights,
      floor,
      brightness,
      colors: [],
    };
    this.revealLayer(layer, 1);
    return layer;
  }

  private revealLayer(layer: Layer, progress: number): void {
    const { staggerSpan, popOvershoot } = this.config;
    const { mesh, positions, heights } = layer;
    for (let i = 0; i < mesh.count; i++) {
      const start = heights[i] * staggerSpan;
      const local = progressIn(progress, start, start + 1 - staggerSpan);
      this.scale.setScalar(Math.max(easeOutBack(local, popOvershoot), MIN_SCALE));
      this.position.fromArray(positions, i * 3);
      mesh.setMatrixAt(i, this.matrix.compose(this.position, this.rotation, this.scale));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }

  private applyBlink(layer: Layer): void {
    const { mesh, colorSlots, phases, speeds, floor, brightness, colors } = layer;
    for (let i = 0; i < mesh.count; i++) {
      const base = colors[colorSlots[i] % colors.length];
      const level = blinkLevel(this.elapsed, phases[i], speeds[i], floor) * brightness;
      mesh.setColorAt(i, this.scratch.copy(base).multiplyScalar(level));
    }
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }
}

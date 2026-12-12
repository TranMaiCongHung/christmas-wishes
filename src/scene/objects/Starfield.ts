import * as THREE from 'three';
import type { SceneObject, StarfieldConfig } from '../../types';
import { blinkLevel, randInt, randRange } from '../../utils/math';

export class Starfield implements SceneObject {
  readonly object3d: THREE.Points;

  private readonly geometry = new THREE.BufferGeometry();
  private readonly material: THREE.PointsMaterial;
  private readonly baseColors: Float32Array;
  private readonly phases: Float32Array;
  private readonly speeds: Float32Array;
  private readonly colorAttribute: THREE.BufferAttribute;
  private elapsed = 0;
  private fade = 1;

  constructor(private readonly config: StarfieldConfig) {
    const { count } = config;
    this.baseColors = new Float32Array(count * 3);
    this.phases = new Float32Array(count);
    this.speeds = new Float32Array(count);
    const positions = new Float32Array(count * 3);
    this.fillStars(positions);
    this.colorAttribute = new THREE.BufferAttribute(new Float32Array(this.baseColors), 3);
    this.colorAttribute.setUsage(THREE.DynamicDrawUsage);
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('color', this.colorAttribute);
    this.material = new THREE.PointsMaterial({
      size: config.size,
      sizeAttenuation: false,
      vertexColors: true,
    });
    this.object3d = new THREE.Points(this.geometry, this.material);
    // Điểm nằm rất xa nên tắt frustum culling để bounding sphere không loại nhầm.
    this.object3d.frustumCulled = false;
  }

  update(delta: number): void {
    this.elapsed += delta;
    const colors = this.colorAttribute.array as Float32Array;
    for (let i = 0; i < this.config.count; i++) {
      const level =
        blinkLevel(this.elapsed, this.phases[i], this.speeds[i], this.config.twinkleFloor) * this.fade;
      const k = i * 3;
      colors[k] = this.baseColors[k] * level;
      colors[k + 1] = this.baseColors[k + 1] * level;
      colors[k + 2] = this.baseColors[k + 2] * level;
    }
    this.colorAttribute.needsUpdate = true;
  }

  /** Bầu trời sao sáng dần lên. */
  reveal(progress: number): void {
    this.fade = progress;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.object3d.removeFromParent();
  }

  private fillStars(positions: Float32Array): void {
    const { count, radius, tanSpread, tanCenterY, twinkleSpeed, colors } = this.config;
    const tint = new THREE.Color();
    const point = new THREE.Vector3();
    for (let i = 0; i < count; i++) {
      // Hướng (x, y, -1) với x,y ngẫu nhiên trong vùng camera nhìn thấy, rồi chuẩn hoá lên mặt cầu phía sau cây.
      point
        .set(randRange(-tanSpread[0], tanSpread[0]), tanCenterY + randRange(-tanSpread[1], tanSpread[1]), -1)
        .normalize()
        .multiplyScalar(randRange(radius[0], radius[1]));
      point.toArray(positions, i * 3);
      tint.setHex(colors[randInt(colors.length)]).multiplyScalar(this.pickBrightness());
      tint.toArray(this.baseColors, i * 3);
      this.phases[i] = randRange(0, Math.PI * 2);
      this.speeds[i] = randRange(twinkleSpeed[0], twinkleSpeed[1]);
    }
  }

  /** Phần lớn sao mờ (ra ký tự `.` `:`), một số ít sáng hơn. */
  private pickBrightness(): number {
    const { dimBrightness, brightBrightness, brightChance } = this.config;
    const range = Math.random() < brightChance ? brightBrightness : dimBrightness;
    return randRange(range[0], range[1]);
  }
}

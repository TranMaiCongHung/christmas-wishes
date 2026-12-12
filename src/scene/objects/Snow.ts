import * as THREE from 'three';
import type { SceneObject, SnowConfig, SnowLayer } from '../../types';
import { clamp, randInt, randRange } from '../../utils/math';

// Toạ độ đặt thẳng trong clip space nên tuyết phủ kín khung nhìn ở mọi camera, vị trí cuộn và tỉ lệ màn hình.
// position = (x 0..1, y 0..1, pha lắc); motion = (tốc độ rơi, biên độ lắc, tốc độ lắc).
const VERTEX_SHADER = `
uniform float uTime;
uniform float uPixelRatio;
uniform float uDepth;
uniform float uMargin;
attribute vec3 color;
attribute vec3 motion;
attribute float size;
attribute float alpha;
varying vec3 vColor;
varying float vAlpha;

void main() {
  float span = 1.0 + uMargin;
  float y = fract(position.y - uTime * motion.x);
  float x = (position.x * 2.0 - 1.0) * span + motion.y * sin(uTime * motion.z + position.z);
  gl_Position = vec4(x, (y * 2.0 - 1.0) * span, uDepth, 1.0);
  gl_PointSize = size * uPixelRatio;
  vColor = color;
  vAlpha = alpha;
}
`;

const FRAGMENT_SHADER = `
uniform float uOpacity;
varying vec3 vColor;
varying float vAlpha;

void main() {
  float dist = length(gl_PointCoord - 0.5);
  float soft = 1.0 - smoothstep(0.15, 0.5, dist);
  if (soft <= 0.0) discard;
  gl_FragColor = vec4(vColor, soft * vAlpha * uOpacity);
}
`;

/** Tuyết rơi nền, chuyển động hoàn toàn trong vertex shader (không tải lại buffer mỗi khung hình). */
export class Snow implements SceneObject {
  readonly object3d: THREE.Points;

  private readonly geometry = new THREE.BufferGeometry();
  private readonly material: THREE.ShaderMaterial;
  private readonly time = { value: 0 };
  private readonly pixelRatio = { value: 1 };
  private readonly opacity = { value: 1 };
  private readonly viewport = new THREE.Vector2();

  /** `animate = false` (người dùng giảm chuyển động): không hiện tuyết. */
  constructor(
    private readonly config: SnowConfig,
    animate: boolean,
  ) {
    this.fillFlakes();
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        uTime: this.time,
        uPixelRatio: this.pixelRatio,
        uOpacity: this.opacity,
        uDepth: { value: config.depth },
        uMargin: { value: config.edgeMargin },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
    });
    this.object3d = new THREE.Points(this.geometry, this.material);
    this.object3d.frustumCulled = false;
    this.object3d.visible = animate;
    this.object3d.onBeforeRender = (renderer) => this.fitViewport(renderer);
  }

  update(delta: number): void {
    this.time.value += delta;
  }

  /** Hiện dần cùng intro. */
  reveal(progress: number): void {
    this.opacity.value = progress;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.object3d.removeFromParent();
  }

  /** Số bông tỉ lệ theo diện tích màn hình (ít hơn trên điện thoại); cỡ bông theo pixel CSS. */
  private fitViewport(renderer: THREE.WebGLRenderer): void {
    const { count, minCount, fullCountArea } = this.config;
    this.pixelRatio.value = renderer.getPixelRatio();
    renderer.getSize(this.viewport);
    const wanted = (count * this.viewport.x * this.viewport.y) / fullCountArea;
    this.geometry.setDrawRange(0, Math.round(clamp(wanted, minCount, count)));
  }

  private fillFlakes(): void {
    const { count, colors, brightness, sway, swaySpeed } = this.config;
    const positions = new Float32Array(count * 3);
    const tints = new Float32Array(count * 3);
    const motions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const alphas = new Float32Array(count);
    const tint = new THREE.Color();
    for (let i = 0; i < count; i++) {
      // Lớp được chọn ngẫu nhiên nên phần đầu buffer (khi vẽ ít bông) vẫn đủ mọi lớp.
      const layer = this.pickLayer();
      positions.set([Math.random(), Math.random(), randRange(0, Math.PI * 2)], i * 3);
      tint.setHex(colors[randInt(colors.length)]).multiplyScalar(brightness);
      tint.toArray(tints, i * 3);
      motions.set([randRange(...layer.speed), randRange(...sway), randRange(...swaySpeed)], i * 3);
      sizes[i] = randRange(...layer.size);
      alphas[i] = layer.alpha;
    }
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.geometry.setAttribute('color', new THREE.BufferAttribute(tints, 3));
    this.geometry.setAttribute('motion', new THREE.BufferAttribute(motions, 3));
    this.geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    this.geometry.setAttribute('alpha', new THREE.BufferAttribute(alphas, 1));
  }

  private pickLayer(): SnowLayer {
    let roll = Math.random();
    for (const layer of this.config.layers) {
      roll -= layer.share;
      if (roll < 0) return layer;
    }
    return this.config.layers[0];
  }
}

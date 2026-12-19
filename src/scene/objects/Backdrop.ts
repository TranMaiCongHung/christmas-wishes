import * as THREE from 'three';
import type { BackgroundStyle, SceneObject } from '../../types';

const MODE_INDEX: Record<BackgroundStyle, number> = {
  night: 0,
  aurora: 1,
  midnight: 2,
  'warm-hearth': 3,
  twilight: 4,
  galaxy: 5,
  'forest-mist': 6,
  'candy-sky': 7,
  'frost-dawn': 8,
};

const VERTEX_SHADER = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.9999, 1.0);
}
`;

// Toàn bộ màu giữ dưới ngưỡng bloom (0.75) để không làm loá cây thông và sticker.
const FRAGMENT_SHADER = `
uniform float uTime;
uniform float uMode;
varying vec2 vUv;

float band(vec2 uv, float baseY, float amp, float freq, float speed, float width, float phase) {
  float wave = baseY
    + sin(uv.x * freq + uTime * speed + phase) * amp
    + sin(uv.x * (freq * 2.1) - uTime * (speed * 0.7) + phase * 1.7) * (amp * 0.45);
  float d = abs(uv.y - wave);
  float ribbon = exp(-(d * d) / (width * width));
  float curtain = 0.65 + 0.35 * sin(uv.x * 16.0 + uTime * 0.9 + phase);
  float fadeTop = smoothstep(1.02, 0.78, uv.y);
  float fadeBottom = smoothstep(0.2, 0.45, uv.y);
  return ribbon * curtain * fadeTop * fadeBottom;
}

void main() {
  vec2 uv = vUv;
  vec3 col = vec3(0.0);

  if (uMode < 0.5) {
    col = vec3(0.0);
  } else if (uMode < 1.5) {
    // Cực quang (Aurora borealis)
    col = mix(vec3(0.01, 0.025, 0.055), vec3(0.005, 0.012, 0.032), uv.y);
    float b1 = band(uv, 0.66, 0.075, 4.2, 0.42, 0.095, 0.0);
    float b2 = band(uv, 0.74, 0.06, 5.4, -0.34, 0.08, 2.1);
    float b3 = band(uv, 0.58, 0.05, 3.5, 0.28, 0.07, 4.3);
    col += vec3(0.05, 0.36, 0.28) * b1;
    col += vec3(0.09, 0.22, 0.42) * b2;
    col += vec3(0.22, 0.11, 0.38) * b3;
  } else if (uMode < 2.5) {
    // Đêm xanh băng giá (Midnight)
    col = mix(vec3(0.02, 0.055, 0.13), vec3(0.005, 0.015, 0.045), uv.y);
    float moonGlow = exp(-pow(length((uv - vec2(0.76, 0.78)) * vec2(1.4, 1.0)), 2.0) * 6.0);
    col += vec3(0.08, 0.15, 0.26) * moonGlow;
  } else if (uMode < 3.5) {
    // Đêm Noel ấm áp (Warm hearth)
    col = mix(vec3(0.14, 0.03, 0.03), vec3(0.025, 0.008, 0.014), uv.y);
    float glow = exp(-pow(length((uv - vec2(0.5, 0.28)) * vec2(1.0, 1.4)), 2.0) * 4.2);
    col += vec3(0.14, 0.06, 0.02) * glow;
  } else if (uMode < 4.5) {
    // Hoàng hôn tím (Twilight)
    vec3 bottom = vec3(0.15, 0.06, 0.14);
    vec3 mid = vec3(0.065, 0.035, 0.14);
    vec3 top = vec3(0.012, 0.012, 0.045);
    col = uv.y < 0.45 ? mix(bottom, mid, uv.y / 0.45) : mix(mid, top, (uv.y - 0.45) / 0.55);
  } else if (uMode < 5.5) {
    // Ngân hà (Galaxy)
    col = mix(vec3(0.012, 0.008, 0.035), vec3(0.005, 0.004, 0.02), uv.y);
    float diag = uv.y - (uv.x * 0.55 + 0.22);
    float wave = sin(uv.x * 5.0 + uTime * 0.18) * 0.045 + sin(uv.x * 11.0 - uTime * 0.12) * 0.02;
    float d = diag + wave;
    float core = exp(-(d * d) / 0.018);
    float halo = exp(-(d * d) / 0.075);
    col += vec3(0.16, 0.07, 0.28) * halo;
    col += vec3(0.06, 0.18, 0.34) * core * (0.7 + 0.3 * sin(uv.x * 7.0 + uTime * 0.25));
    col += vec3(0.24, 0.08, 0.22) * core * (0.5 + 0.5 * cos(uv.x * 9.0 - uTime * 0.2));
  } else if (uMode < 6.5) {
    // Rừng thông sương mù (Forest mist)
    col = mix(vec3(0.02, 0.09, 0.07), vec3(0.005, 0.025, 0.022), uv.y);
    float mist1 = band(uv, 0.28, 0.04, 3.2, 0.22, 0.12, 0.4);
    float mist2 = band(uv, 0.42, 0.035, 4.6, -0.18, 0.11, 2.5);
    col += vec3(0.06, 0.2, 0.16) * (mist1 + mist2 * 0.7);
  } else if (uMode < 7.5) {
    // Mây hồng pastel (Candy sky)
    vec3 bottom = vec3(0.22, 0.09, 0.15);
    vec3 mid = vec3(0.14, 0.075, 0.2);
    vec3 top = vec3(0.04, 0.025, 0.095);
    col = uv.y < 0.5 ? mix(bottom, mid, uv.y / 0.5) : mix(mid, top, (uv.y - 0.5) / 0.5);
    float c1 = exp(-pow(length((uv - vec2(0.28 + sin(uTime * 0.12) * 0.04, 0.55)) * vec2(1.2, 2.4)), 2.0) * 5.0);
    float c2 = exp(-pow(length((uv - vec2(0.72 + cos(uTime * 0.1) * 0.04, 0.68)) * vec2(1.1, 2.5)), 2.0) * 5.0);
    col += vec3(0.16, 0.07, 0.12) * (c1 + c2);
  } else {
    // Bình minh tuyết (Frost dawn)
    vec3 bottom = vec3(0.22, 0.14, 0.11);
    vec3 mid = vec3(0.065, 0.15, 0.24);
    vec3 top = vec3(0.018, 0.045, 0.105);
    col = uv.y < 0.32 ? mix(bottom, mid, uv.y / 0.32) : mix(mid, top, (uv.y - 0.32) / 0.68);
  }

  gl_FragColor = vec4(col, 1.0);
}
`;

/** Nền trời WebGL phía sau cây thông và bầu trời sao. */
export class Backdrop implements SceneObject {
  readonly object3d: THREE.Mesh;

  private readonly geometry = new THREE.PlaneGeometry(2, 2);
  private readonly material: THREE.ShaderMaterial;
  private readonly time = { value: 0 };
  private readonly mode = { value: 0 };

  constructor(initialStyle: BackgroundStyle = 'night') {
    this.material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: {
        uTime: this.time,
        uMode: this.mode,
      },
      depthTest: false,
      depthWrite: false,
    });
    this.object3d = new THREE.Mesh(this.geometry, this.material);
    this.object3d.frustumCulled = false;
    this.object3d.renderOrder = -10;
    this.setStyle(initialStyle);
  }

  setStyle(style: BackgroundStyle): void {
    this.mode.value = MODE_INDEX[style];
    this.object3d.visible = style !== 'night';
  }

  update(delta: number): void {
    this.time.value += delta;
  }

  dispose(): void {
    this.geometry.dispose();
    this.material.dispose();
    this.object3d.removeFromParent();
  }
}

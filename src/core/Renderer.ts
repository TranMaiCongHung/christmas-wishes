import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import type { CameraConfig, RendererConfig, RendererParams } from '../types';
import { clamp, lerp, smoothstep } from '../utils/math';
import { Loop } from './Loop';

export class Renderer {
  private readonly webgl: THREE.WebGLRenderer;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly loop: Loop;
  private readonly config: RendererConfig;
  private resizeTimer = 0;
  private scroll = 0;

  constructor({ container, scene, onUpdate, config }: RendererParams) {
    this.config = config;
    this.webgl = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.webgl.setPixelRatio(Math.min(window.devicePixelRatio, config.maxPixelRatio));
    this.webgl.outputColorSpace = THREE.SRGBColorSpace;
    this.webgl.toneMapping = THREE.ACESFilmicToneMapping;
    this.webgl.toneMappingExposure = config.toneMappingExposure;
    this.webgl.setClearColor(0x000000, 1);
    this.webgl.domElement.className = 'scene-canvas';
    container.appendChild(this.webgl.domElement);

    this.camera = new THREE.PerspectiveCamera(config.camera.fov, 1, config.camera.near, config.camera.far);

    const size = new THREE.Vector2(window.innerWidth, window.innerHeight);
    this.bloomPass = new UnrealBloomPass(
      size,
      config.bloom.strength,
      config.bloom.radius,
      config.bloom.threshold,
    );
    this.composer = new EffectComposer(this.webgl);
    this.composer.addPass(new RenderPass(scene, this.camera));
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    this.loop = new Loop((delta) => {
      onUpdate(delta);
      this.composer.render(delta);
    }, config.maxDelta);

    window.addEventListener('resize', this.onResize);
    this.resize();
  }

  start(): void {
    this.loop.start();
  }

  /** Đặt tiến trình cuộn (0..1); camera chỉ được dựng lại khi giá trị đổi. */
  setScroll(value: number): void {
    const next = clamp(value, 0, 1);
    if (next === this.scroll) return;
    this.scroll = next;
    this.frameCamera(this.camera, this.config.camera);
  }

  /** Điều chỉnh độ phơi sáng và cường độ loá (bloom) theo độ sáng người dùng chọn (0.45..1.4). */
  setBrightness(value: number): void {
    const next = clamp(value, 0.45, 1.4);
    this.webgl.toneMappingExposure = next;
    this.bloomPass.strength = this.config.bloom.strength * clamp((next - 0.35) / 0.65, 0.15, 1.45);
  }

  dispose(): void {
    window.removeEventListener('resize', this.onResize);
    window.clearTimeout(this.resizeTimer);
    this.loop.stop();
    this.composer.passes.forEach((pass) => pass.dispose());
    this.composer.dispose();
    this.webgl.domElement.remove();
    this.webgl.dispose();
    this.webgl.forceContextLoss();
  }

  private readonly onResize = (): void => {
    window.clearTimeout(this.resizeTimer);
    this.resizeTimer = window.setTimeout(() => this.resize(), this.config.resizeDebounceMs);
  };

  private resize(): void {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.webgl.setPixelRatio(Math.min(window.devicePixelRatio, this.config.maxPixelRatio));
    this.webgl.setSize(width, height);
    this.composer.setPixelRatio(this.webgl.getPixelRatio());
    this.composer.setSize(width, height);
    this.bloomPass.setSize(width, height);
    this.camera.aspect = width / height;
    this.frameCamera(this.camera, this.config.camera);
  }

  /**
   * Đặt camera sao cho cây luôn vừa khung. Cả vòng sàn chỉ được đưa vào khung nếu cần lùi
   * không quá maxZoomOut lần khoảng cách theo chiều dọc; nếu không (màn hình dọc hẹp) thì
   * chỉ đảm bảo phần lõi (cây) và hai bên vòng sàn có thể bị cắt.
   * Tiến trình cuộn (đã làm mượt bằng smoothstep) kéo camera lại gần, nâng điểm nhìn và
   * dịch cây sang trái (màn ngang) hoặc lên trên (màn dọc) bằng view offset.
   */
  private frameCamera(camera: THREE.PerspectiveCamera, cfg: CameraConfig): void {
    const t = smoothstep(0, 1, this.scroll);
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(cfg.fov / 2));
    const distanceV = (cfg.frameHalfHeight * cfg.frameMargin) / tanHalf;
    const distanceRing = (cfg.frameHalfWidth * cfg.frameMargin) / (tanHalf * camera.aspect);
    const distanceCore = (cfg.minHalfWidth * cfg.frameMargin) / (tanHalf * camera.aspect);
    const baseDistance = Math.max(
      distanceV,
      distanceCore,
      Math.min(distanceRing, distanceV * cfg.maxZoomOut),
    );
    const distance = baseDistance * lerp(1, cfg.scroll.closeDistanceFactor, t);
    const elevation = THREE.MathUtils.degToRad(cfg.elevationDeg);
    const [tx, baseTy, tz] = cfg.target;
    const ty = lerp(baseTy, cfg.scroll.closeTargetY, t);
    camera.position.set(tx, ty + distance * Math.sin(elevation), tz + distance * Math.cos(elevation));
    camera.lookAt(tx, ty, tz);

    const width = window.innerWidth;
    const height = window.innerHeight;
    // View offset dương dịch khung nhìn sang phải/xuống dưới, nên nội dung trượt sang trái/lên trên.
    const landscape = camera.aspect >= 1;
    const offsetX = landscape ? t * cfg.scroll.shiftX * width : 0;
    // Màn dọc ở màn đầu: hạ nhẹ cây xuống dưới để tiêu đề & đếm ngược không đè lên ngôi sao.
    const offsetY = landscape ? 0 : lerp(-0.075, cfg.scroll.shiftY, t) * height;
    if (offsetX === 0 && offsetY === 0) camera.clearViewOffset();
    else camera.setViewOffset(width, height, offsetX, offsetY, width, height);
    camera.updateProjectionMatrix();
  }
}

import * as THREE from 'three';
import type { Palette, SceneObject, StarConfig, TopperStyle } from '../../types';
import { easeOutBack, lerp } from '../../utils/math';

const POINTS = 5;
const MIN_SCALE = 0.0001;
const GLINT_WHITEN = 0.5;
const CORE_RADIUS_RATIO = 0.12;
const RAY_STOPS: readonly (readonly [number, number])[] = [
  [0, 0],
  [0.35, 0.3],
  [0.5, 1],
  [0.65, 0.3],
  [1, 0],
];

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

/** Tạo chóp mũ Noel cong rủ tự nhiên (tapered TubeGeometry theo đường cong). */
function createSantaHatBody(): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.05, 0),
    new THREE.Vector3(0.02, 0.28, 0),
    new THREE.Vector3(0.2, 0.56, 0.02),
    new THREE.Vector3(0.46, 0.52, 0.04),
    new THREE.Vector3(0.6, 0.22, 0.05),
  ]);
  const tubularSegments = 24;
  const radialSegments = 16;
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const baseRadius = 0.42;
  const tipRadius = 0.035;

  for (let i = 0; i <= tubularSegments; i += 1) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const n = frames.normals[i];
    const b = frames.binormals[i];
    // Thu nhỏ dần về chóp mũ, phồng nhẹ ở phần dưới cho tự nhiên.
    const r = lerp(baseRadius, tipRadius, Math.pow(t, 0.85));

    for (let j = 0; j <= radialSegments; j += 1) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      const vx = p.x + r * (cos * n.x + sin * b.x);
      const vy = p.y + r * (cos * n.y + sin * b.y);
      const vz = p.z + r * (cos * n.z + sin * b.z);
      positions.push(vx, vy, vz);
      uvs.push(t, j / radialSegments);
    }
  }

  for (let i = 0; i < tubularSegments; i += 1) {
    for (let j = 0; j < radialSegments; j += 1) {
      const a = i * (radialSegments + 1) + j;
      const b = (i + 1) * (radialSegments + 1) + j;
      const c = (i + 1) * (radialSegments + 1) + (j + 1);
      const d = i * (radialSegments + 1) + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export class Star implements SceneObject {
  readonly object3d = new THREE.Group();

  private readonly starGroup = new THREE.Group();
  private readonly santaHatGroup = new THREE.Group();
  private readonly bowGroup = new THREE.Group();
  private readonly snowflakeGroup = new THREE.Group();
  private readonly crownGroup = new THREE.Group();
  private readonly heartGroup = new THREE.Group();
  private readonly moonGroup = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];

  private readonly starMaterial = new THREE.MeshBasicMaterial();
  private readonly snowMaterial = new THREE.MeshBasicMaterial();
  private readonly bowPrimaryMaterial = new THREE.MeshLambertMaterial();
  private readonly bowRibbonMaterial = new THREE.MeshLambertMaterial();
  private readonly crownGoldMaterial = new THREE.MeshLambertMaterial();
  private readonly crownGemMaterial = new THREE.MeshBasicMaterial();
  private readonly heartMaterial = new THREE.MeshBasicMaterial();
  private readonly moonMaterial = new THREE.MeshBasicMaterial();
  private readonly glintTexture: THREE.CanvasTexture;
  private readonly glintMaterial: THREE.SpriteMaterial;
  private readonly glint: THREE.Sprite;
  private readonly baseColor = new THREE.Color();
  private readonly scratch = new THREE.Color();

  private elapsed = 0;
  private revealScale = 1;
  private flash = 0;
  private style: TopperStyle = 'star';

  constructor(
    private readonly config: StarConfig,
    palette: Palette,
    baseY: number,
  ) {
    // 1. Ngôi sao 5 cánh truyền thống
    const starGeo = this.createStarGeometry();
    this.geometries.push(starGeo);
    const front = new THREE.Mesh(starGeo, this.starMaterial);
    const cross = new THREE.Mesh(starGeo, this.starMaterial);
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

    this.starGroup.add(front, cross);

    // 2. Mũ Noel bông trắng rủ nhẹ
    this.buildSantaHat();

    // 3. Nơ ruy băng lớn
    this.buildTopperBow();

    // 4. Bông tuyết pha lê 6 cánh
    this.buildTopperSnowflake();

    // 5. Vương miện hoàng gia
    this.buildCrown();

    // 6. Trái tim phát sáng
    this.buildHeart();

    // 7. Trăng khuyết kèm sao nhỏ
    this.buildMoon();

    this.materials.push(
      this.starMaterial,
      this.snowMaterial,
      this.bowPrimaryMaterial,
      this.bowRibbonMaterial,
      this.crownGoldMaterial,
      this.crownGemMaterial,
      this.heartMaterial,
      this.moonMaterial,
      this.glintMaterial,
    );

    this.object3d.add(
      this.starGroup,
      this.santaHatGroup,
      this.bowGroup,
      this.snowflakeGroup,
      this.crownGroup,
      this.heartGroup,
      this.moonGroup,
      this.glint,
    );
    this.object3d.position.y = baseY + config.outerRadius * config.centerLiftRatio;
    this.setStyle('star');
    this.setPalette(palette);
  }

  setStyle(next: TopperStyle): void {
    this.style = next;
    this.starGroup.visible = next === 'star';
    this.santaHatGroup.visible = next === 'santa-hat';
    this.bowGroup.visible = next === 'bow';
    this.snowflakeGroup.visible = next === 'snowflake';
    this.crownGroup.visible = next === 'crown';
    this.heartGroup.visible = next === 'heart';
    this.moonGroup.visible = next === 'moon';
    this.glint.visible =
      next === 'star' || next === 'snowflake' || next === 'heart' || next === 'moon';
  }

  update(delta: number): void {
    this.elapsed += delta;
    const { pulseSpeed, pulseAmount, spinSpeed, glintOpacity, glintSize, flashBoost } = this.config;
    const pulse = Math.sin(this.elapsed * pulseSpeed);
    const pulse01 = 0.5 + 0.5 * pulse;

    const isSpinning =
      this.style === 'star' ||
      this.style === 'snowflake' ||
      this.style === 'crown' ||
      this.style === 'heart';
    const isGlowing =
      this.style === 'star' ||
      this.style === 'snowflake' ||
      this.style === 'heart' ||
      this.style === 'moon';
    const scaleFactor = isGlowing ? 1 + pulseAmount * pulse : 1 + pulseAmount * 0.25 * pulse;
    this.object3d.scale.setScalar(Math.max(this.revealScale, MIN_SCALE) * scaleFactor);

    if (isSpinning) {
      this.object3d.rotation.y += spinSpeed * (this.style === 'crown' ? 0.65 : 1) * delta;
      this.object3d.rotation.z = 0;
    } else {
      // Mũ Noel, nơ & trăng khuyết lắc nhẹ dịu mắt thay vì quay tròn liên tục.
      this.object3d.rotation.y = Math.sin(this.elapsed * 0.45) * 0.22;
      this.object3d.rotation.z = Math.sin(this.elapsed * 1.1) * 0.04;
    }

    const dimmed = this.scratch.copy(this.baseColor).multiplyScalar(1 - pulseAmount * (1 - pulse));
    this.starMaterial.color.copy(dimmed);
    this.snowMaterial.color.copy(dimmed).multiplyScalar(0.85);
    this.moonMaterial.color.copy(dimmed).multiplyScalar(0.88);

    const flashMultiplier =
      this.style === 'snowflake' ? 0.72 : this.style === 'heart' || this.style === 'moon' ? 0.6 : 1;
    const flashScale = flashMultiplier * (1 + this.flash * flashBoost);
    this.glint.scale.set(glintSize * flashScale, glintSize * flashScale, 1);
    this.glintMaterial.opacity = Math.min(1, lerp(glintOpacity[0], glintOpacity[1], pulse01) + this.flash);
  }

  reveal(progress: number): void {
    this.revealScale = easeOutBack(progress, this.config.popOvershoot);
    this.flash = Math.sin(Math.PI * progress);
    this.object3d.visible = progress > 0;
  }

  setPalette(palette: Palette): void {
    const accent = palette.ornaments[0] ?? 0xd92638;
    this.baseColor.setHex(palette.star);
    this.starMaterial.color.copy(this.baseColor);
    this.snowMaterial.color.copy(this.baseColor).multiplyScalar(0.85);
    this.moonMaterial.color.copy(this.baseColor).multiplyScalar(0.88);
    this.bowPrimaryMaterial.color.setHex(accent);
    this.bowRibbonMaterial.color.setHex(palette.ribbon);
    this.crownGoldMaterial.color.setHex(palette.star).multiplyScalar(0.78);
    this.crownGemMaterial.color.setHex(accent).multiplyScalar(0.85);
    this.heartMaterial.color.setHex(accent).multiplyScalar(0.9);
    this.glintMaterial.color.copy(this.baseColor).lerp(this.scratch.set(0xffffff), GLINT_WHITEN);
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.glintTexture.dispose();
    this.object3d.removeFromParent();
  }

  private createStarGeometry(): THREE.ExtrudeGeometry {
    const { outerRadius, innerRadius, depth } = this.config;
    const shape = new THREE.Shape();
    const vertices = POINTS * 2;
    for (let i = 0; i < vertices; i += 1) {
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

  private buildSantaHat(): void {
    const bodyGeo = createSantaHatBody();
    const puffGeo = new THREE.SphereGeometry(0.135, 10, 8);
    const pomGeo = new THREE.SphereGeometry(0.155, 12, 10);
    this.geometries.push(bodyGeo, puffGeo, pomGeo);

    // Màu dịu hơn trắng tinh để không bị bloom loá thành cục trắng.
    const redMat = new THREE.MeshLambertMaterial({ color: 0xc81d25 });
    const furMat = new THREE.MeshLambertMaterial({ color: 0xd0ced6 });
    this.materials.push(redMat, furMat);

    const body = new THREE.Mesh(bodyGeo, redMat);
    this.santaHatGroup.add(body);

    // Vành bông trắng xếp tròn quanh đáy mũ.
    const puffCount = 14;
    for (let i = 0; i < puffCount; i += 1) {
      const angle = (i / puffCount) * Math.PI * 2;
      const puff = new THREE.Mesh(puffGeo, furMat);
      const scale = 0.9 + (i % 2) * 0.14;
      puff.scale.set(scale * 1.05, scale * 0.88, scale * 1.05);
      puff.position.set(Math.cos(angle) * 0.4, -0.06 + Math.sin(i * 2.1) * 0.015, Math.sin(angle) * 0.4);
      this.santaHatGroup.add(puff);
    }

    // Quả bông tròn ở đầu mũ rủ xuống.
    const pom = new THREE.Mesh(pomGeo, furMat);
    pom.position.set(0.61, 0.19, 0.05);
    this.santaHatGroup.add(pom);

    // Hạ nhẹ để mũ đội vừa khít lên chóp cây.
    this.santaHatGroup.position.set(-0.04, -0.18, 0);
    this.santaHatGroup.rotation.z = -0.08;
    this.santaHatGroup.scale.setScalar(1.22);
  }

  private buildTopperBow(): void {
    const loopGeo = new THREE.TorusGeometry(0.24, 0.085, 10, 20);
    const knotGeo = new THREE.SphereGeometry(0.14, 12, 10);
    const tailGeo = new THREE.BoxGeometry(0.15, 0.56, 0.045);
    this.geometries.push(loopGeo, knotGeo, tailGeo);

    const left = new THREE.Mesh(loopGeo, this.bowPrimaryMaterial);
    left.position.set(-0.27, 0.06, 0);
    left.rotation.set(0, 0.2, 0.25);
    left.scale.set(1.15, 0.8, 0.7);

    const right = new THREE.Mesh(loopGeo, this.bowPrimaryMaterial);
    right.position.set(0.27, 0.06, 0);
    right.rotation.set(0, -0.2, -0.25);
    right.scale.set(1.15, 0.8, 0.7);

    const knot = new THREE.Mesh(knotGeo, this.bowRibbonMaterial);
    knot.scale.set(1.05, 0.9, 0.95);

    const tailL = new THREE.Mesh(tailGeo, this.bowPrimaryMaterial);
    tailL.position.set(-0.18, -0.28, -0.03);
    tailL.rotation.z = -0.28;

    const tailR = new THREE.Mesh(tailGeo, this.bowPrimaryMaterial);
    tailR.position.set(0.18, -0.28, -0.03);
    tailR.rotation.z = 0.28;

    this.bowGroup.add(left, right, knot, tailL, tailR);
    this.bowGroup.scale.setScalar(1.12);
  }

  private buildTopperSnowflake(): void {
    const armGeo = new THREE.BoxGeometry(0.065, 0.92, 0.065);
    const branchGeo = new THREE.BoxGeometry(0.048, 0.28, 0.052);
    const coreGeo = new THREE.OctahedronGeometry(0.16, 0);
    this.geometries.push(armGeo, branchGeo, coreGeo);

    const core = new THREE.Mesh(coreGeo, this.snowMaterial);
    this.snowflakeGroup.add(core);

    for (let i = 0; i < 3; i += 1) {
      const arm = new THREE.Mesh(armGeo, this.snowMaterial);
      arm.rotation.z = (i * Math.PI) / 3;
      this.snowflakeGroup.add(arm);
    }

    for (let i = 0; i < 6; i += 1) {
      const angle = (i * Math.PI) / 3;
      const dx = -Math.sin(angle) * 0.28;
      const dy = Math.cos(angle) * 0.28;
      for (const side of [-1, 1]) {
        const branch = new THREE.Mesh(branchGeo, this.snowMaterial);
        branch.position.set(dx, dy, 0);
        branch.rotation.z = angle + side * 0.68;
        branch.position.x += -Math.sin(branch.rotation.z) * 0.11;
        branch.position.y += Math.cos(branch.rotation.z) * 0.11;
        this.snowflakeGroup.add(branch);
      }
    }
    this.snowflakeGroup.scale.setScalar(1.1);
  }

  private buildCrown(): void {
    const baseGeo = new THREE.TorusGeometry(0.32, 0.065, 10, 24);
    const peakGeo = new THREE.ConeGeometry(0.115, 0.38, 6);
    const gemGeo = new THREE.SphereGeometry(0.062, 10, 8);
    this.geometries.push(baseGeo, peakGeo, gemGeo);

    const band = new THREE.Mesh(baseGeo, this.crownGoldMaterial);
    band.rotation.x = Math.PI / 2;
    band.position.y = -0.14;
    this.crownGroup.add(band);

    const peaks = 5;
    for (let i = 0; i < peaks; i += 1) {
      const a = (i / peaks) * Math.PI * 2;
      const peak = new THREE.Mesh(peakGeo, this.crownGoldMaterial);
      peak.position.set(Math.cos(a) * 0.3, 0.04, Math.sin(a) * 0.3);
      peak.rotation.z = -Math.cos(a) * 0.16;
      peak.rotation.x = Math.sin(a) * 0.16;
      this.crownGroup.add(peak);

      const gem = new THREE.Mesh(gemGeo, this.crownGemMaterial);
      gem.position.set(Math.cos(a) * 0.33, 0.25, Math.sin(a) * 0.33);
      this.crownGroup.add(gem);
    }
    this.crownGroup.position.y = -0.24;
    this.crownGroup.scale.setScalar(1.12);
  }

  private buildHeart(): void {
    const s = new THREE.Shape();
    s.moveTo(0, -0.34);
    s.bezierCurveTo(0.45, -0.02, 0.5, 0.34, 0.22, 0.38);
    s.bezierCurveTo(0.06, 0.4, 0.01, 0.26, 0, 0.2);
    s.bezierCurveTo(-0.01, 0.26, -0.06, 0.4, -0.22, 0.38);
    s.bezierCurveTo(-0.5, 0.34, -0.45, -0.02, 0, -0.34);
    const geo = new THREE.ExtrudeGeometry(s, {
      depth: 0.16,
      bevelEnabled: true,
      bevelSize: 0.03,
      bevelThickness: 0.03,
      bevelSegments: 2,
    });
    geo.center();
    this.geometries.push(geo);

    const mesh = new THREE.Mesh(geo, this.heartMaterial);
    this.heartGroup.add(mesh);
    this.heartGroup.scale.setScalar(1.18);
  }

  private buildMoon(): void {
    const crescent = new THREE.Shape();
    crescent.absarc(0, 0, 0.42, 0.62, Math.PI * 2 - 0.62, false);
    crescent.absarc(0.18, 0.04, 0.33, Math.PI * 2 - 0.9, 0.9, true);
    crescent.closePath();

    const moonGeo = new THREE.ExtrudeGeometry(crescent, { depth: 0.14, bevelEnabled: false });
    moonGeo.center();
    this.geometries.push(moonGeo);
    const moonMesh = new THREE.Mesh(moonGeo, this.moonMaterial);
    this.moonGroup.add(moonMesh);

    // Ngôi sao nhỏ treo gọn bên trong vầng trăng.
    const miniStar = new THREE.Shape();
    for (let i = 0; i < 10; i += 1) {
      const r = i % 2 === 0 ? 0.13 : 0.055;
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      if (i === 0) miniStar.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else miniStar.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    miniStar.closePath();
    const starGeo = new THREE.ExtrudeGeometry(miniStar, { depth: 0.07, bevelEnabled: false });
    starGeo.center();
    this.geometries.push(starGeo);
    const starMesh = new THREE.Mesh(starGeo, this.moonMaterial);
    starMesh.position.set(0.24, 0.1, 0);
    this.moonGroup.add(starMesh);

    this.moonGroup.rotation.z = 0.2;
    this.moonGroup.scale.setScalar(1.15);
  }
}

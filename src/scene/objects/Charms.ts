import * as THREE from 'three';
import type { Palette, SceneObject, TreeDecor, TreeSurface } from '../../types';
import { easeOutBack, lerp, progressIn } from '../../utils/math';

const TAU = Math.PI * 2;
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const MIN_SCALE = 0.0001;
const POP_OVERSHOOT = 1.7;
const STAGGER_SPAN = 0.55;

interface CharmItem {
  readonly object: THREE.Object3D;
  readonly baseScale: number;
  readonly heightT: number;
  readonly phase: number;
  readonly baseRotationZ: number;
}

function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createStarGeometry(outerR: number, innerR: number, depth: number): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i += 1) {
    const angle = (i * Math.PI) / 5 + Math.PI / 2;
    const radius = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: false,
    curveSegments: 1,
  });
  geometry.center();
  return geometry;
}

function createCandyCaneGeometry(): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.16, 0),
    new THREE.Vector3(0, 0.05, 0),
    new THREE.Vector3(0.015, 0.13, 0),
    new THREE.Vector3(0.07, 0.16, 0),
    new THREE.Vector3(0.12, 0.12, 0),
    new THREE.Vector3(0.125, 0.06, 0),
  ]);
  return new THREE.TubeGeometry(curve, 20, 0.028, 7, false);
}

function createCandyCaneTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#fff9f5';
    ctx.fillRect(0, 0, 64, 64);
    ctx.strokeStyle = '#d92638';
    ctx.lineWidth = 14;
    for (let i = -64; i <= 128; i += 28) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i + 64, 64);
      ctx.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(3, 1);
  return texture;
}

type StickerPainter = (ctx: CanvasRenderingContext2D, cx: number, cy: number) => void;

function createStickerTexture(painter: StickerPainter): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, size, size);
    const cx = size / 2;
    const cy = size / 2;
    // Nền giấy kem dịu + viền nâu mảnh để tránh bị bloom loá trắng.
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, TAU);
    ctx.fillStyle = '#e8dfd0';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#7a5c38';
    ctx.stroke();
    painter(ctx, cx, cy);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const STICKER_PAINTERS: readonly StickerPainter[] = [
  // Người tuyết
  (ctx, cx, cy) => {
    ctx.fillStyle = '#edf6ff';
    ctx.strokeStyle = '#8aa8c8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy + 16, 20, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy - 10, 14, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // Khăn quàng đỏ
    ctx.fillStyle = '#d9323a';
    ctx.fillRect(cx - 12, cy + 1, 24, 6);
    ctx.fillRect(cx + 4, cy + 5, 6, 13);
    // Mắt và mũi cà rốt
    ctx.fillStyle = '#222';
    ctx.beginPath();
    ctx.arc(cx - 5, cy - 13, 2.2, 0, TAU);
    ctx.arc(cx + 5, cy - 13, 2.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ff7b24';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 9);
    ctx.lineTo(cx + 12, cy - 6);
    ctx.lineTo(cx, cy - 4);
    ctx.closePath();
    ctx.fill();
    // Mũ len
    ctx.fillStyle = '#22593a';
    ctx.fillRect(cx - 13, cy - 23, 26, 6);
    ctx.fillRect(cx - 9, cy - 35, 18, 13);
  },
  // Mũ Noel
  (ctx, cx, cy) => {
    ctx.fillStyle = '#d92638';
    ctx.beginPath();
    ctx.moveTo(cx - 28, cy + 14);
    ctx.quadraticCurveTo(cx - 6, cy - 38, cx + 26, cy - 10);
    ctx.lineTo(cx + 18, cy + 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f8f8f8';
    ctx.strokeStyle = '#e0e0e0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - 32, cy + 8, 56, 16, 8);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + 27, cy - 7, 9, 0, TAU);
    ctx.fill();
    ctx.stroke();
  },
  // Bánh gừng
  (ctx, cx, cy) => {
    ctx.fillStyle = '#b97236';
    ctx.beginPath();
    ctx.arc(cx, cy - 16, 13, 0, TAU);
    ctx.fill();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#b97236';
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy + 2);
    ctx.lineTo(cx + 22, cy + 2);
    ctx.moveTo(cx, cy - 4);
    ctx.lineTo(cx, cy + 18);
    ctx.moveTo(cx, cy + 16);
    ctx.lineTo(cx - 12, cy + 31);
    ctx.moveTo(cx, cy + 16);
    ctx.lineTo(cx + 12, cy + 31);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(cx - 4, cy - 18, 2.3, 0, TAU);
    ctx.arc(cx + 4, cy - 18, 2.3, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#d9323a';
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 3.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#2d8a4e';
    ctx.beginPath();
    ctx.arc(cx, cy + 14, 3.2, 0, TAU);
    ctx.fill();
  },
  // Chuông vàng
  (ctx, cx, cy) => {
    ctx.fillStyle = '#f2b830';
    ctx.strokeStyle = '#b87d14';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy + 18);
    ctx.quadraticCurveTo(cx - 18, cy - 18, cx, cy - 18);
    ctx.quadraticCurveTo(cx + 18, cy - 18, cx + 22, cy + 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#b87d14';
    ctx.beginPath();
    ctx.arc(cx, cy + 22, 6, 0, TAU);
    ctx.fill();
    // Nơ đỏ trên đầu chuông
    ctx.fillStyle = '#d92638';
    ctx.beginPath();
    ctx.ellipse(cx - 10, cy - 20, 9, 5.5, -0.35, 0, TAU);
    ctx.ellipse(cx + 10, cy - 20, 9, 5.5, 0.35, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx, cy - 20, 4, 0, TAU);
    ctx.fill();
  },
  // Tất Noel
  (ctx, cx, cy) => {
    ctx.fillStyle = '#d92638';
    ctx.beginPath();
    ctx.roundRect(cx - 12, cy - 26, 26, 38, 6);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(cx - 24, cy + 6, 38, 22, 11);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#dcdcdc';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - 15, cy - 30, 32, 11, 5);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2d8a4e';
    ctx.beginPath();
    ctx.arc(cx - 16, cy + 17, 6.5, 0, TAU);
    ctx.fill();
  },
  // Bông tuyết
  (ctx, cx, cy) => {
    ctx.strokeStyle = '#4ba8e0';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI) / 3;
      const ex = cx + Math.cos(a) * 28;
      const ey = cy + Math.sin(a) * 28;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      const bx = cx + Math.cos(a) * 18;
      const by = cy + Math.sin(a) * 18;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a + 0.7) * 9, by + Math.sin(a + 0.7) * 9);
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a - 0.7) * 9, by + Math.sin(a - 0.7) * 9);
      ctx.stroke();
      ctx.lineWidth = 5;
    }
    ctx.fillStyle = '#8ad8ff';
    ctx.beginPath();
    ctx.arc(cx, cy, 5, 0, TAU);
    ctx.fill();
  },
];

/** Các đồ trang trí dễ thương bám quanh tán cây: gấu bông, sao nhỏ, sticker, kẹo gậy và nơ. */
export class Charms implements SceneObject {
  readonly object3d = new THREE.Group();

  private readonly bearsGroup = new THREE.Group();
  private readonly miniStarsGroup = new THREE.Group();
  private readonly stickersGroup = new THREE.Group();
  private readonly candyCanesGroup = new THREE.Group();
  private readonly bowsGroup = new THREE.Group();

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly textures: THREE.Texture[] = [];

  private readonly bearScarfMaterial = new THREE.MeshLambertMaterial();
  private readonly miniStarMaterials: THREE.MeshBasicMaterial[] = [];
  private readonly bowPrimaryMaterial = new THREE.MeshLambertMaterial();
  private readonly bowRibbonMaterial = new THREE.MeshLambertMaterial();

  private readonly items: CharmItem[] = [];
  private readonly spinningStars: CharmItem[] = [];
  private readonly swayingStickers: CharmItem[] = [];
  private elapsed = 0;

  constructor(palette: Palette, surface: TreeSurface) {
    this.object3d.add(
      this.bearsGroup,
      this.miniStarsGroup,
      this.stickersGroup,
      this.candyCanesGroup,
      this.bowsGroup,
    );

    const rng = createRng(20261225);
    this.buildBears(surface, rng);
    this.buildMiniStars(surface, rng);
    this.buildStickers(surface, rng);
    this.buildCandyCanes(surface, rng);
    this.buildBows(surface, rng);

    this.materials.push(this.bearScarfMaterial, this.bowPrimaryMaterial, this.bowRibbonMaterial);
    this.setPalette(palette);
  }

  update(delta: number): void {
    this.elapsed += delta;
    for (const item of this.spinningStars) {
      item.object.rotation.y += delta * 1.15;
    }
    for (const item of this.swayingStickers) {
      const sprite = item.object as THREE.Sprite;
      sprite.material.rotation = item.baseRotationZ + Math.sin(this.elapsed * 1.4 + item.phase) * 0.08;
    }
  }

  reveal(progress: number): void {
    for (const item of this.items) {
      const start = item.heightT * STAGGER_SPAN;
      const local = progressIn(progress, start, start + 1 - STAGGER_SPAN);
      item.object.visible = local > 0;
      const scale = Math.max(easeOutBack(local, POP_OVERSHOOT) * item.baseScale, MIN_SCALE);
      item.object.scale.setScalar(scale);
    }
  }

  setPalette(palette: Palette): void {
    this.bearScarfMaterial.color.setHex(palette.ornaments[0] ?? 0xd92638);
    this.bowPrimaryMaterial.color.setHex(palette.ornaments[0] ?? 0xd92638);
    this.bowRibbonMaterial.color.setHex(palette.ribbon);

    this.miniStarMaterials.forEach((material, i) => {
      const hex = i % 2 === 0 ? palette.star : (palette.lights[i % palette.lights.length] ?? palette.star);
      material.color.setHex(hex).multiplyScalar(0.78);
    });
  }

  setDecor(decor: TreeDecor): void {
    this.bearsGroup.visible = decor.bears;
    this.miniStarsGroup.visible = decor.miniStars;
    this.stickersGroup.visible = decor.stickers;
    this.candyCanesGroup.visible = decor.candyCanes;
    this.bowsGroup.visible = decor.bows;
  }

  dispose(): void {
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
    this.textures.forEach((t) => t.dispose());
    this.object3d.removeFromParent();
  }

  private placeOnSurface(
    object: THREE.Object3D,
    surface: TreeSurface,
    t: number,
    angle: number,
    offset: number,
  ): void {
    const y = lerp(surface.minY, surface.maxY, t);
    const r = surface.radiusAt(y) + offset;
    object.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
  }

  private buildBears(surface: TreeSurface, rng: () => number): void {
    const sphere = new THREE.SphereGeometry(1, 8, 6);
    const scarfGeo = new THREE.TorusGeometry(0.08, 0.022, 6, 12);
    this.geometries.push(sphere, scarfGeo);

    const furMat = new THREE.MeshLambertMaterial({ color: 0xb97a46 });
    const snoutMat = new THREE.MeshLambertMaterial({ color: 0xf2d7b6 });
    const darkMat = new THREE.MeshLambertMaterial({ color: 0x241712 });
    this.materials.push(furMat, snoutMat, darkMat);

    const count = 10;
    for (let i = 0; i < count; i += 1) {
      const t = lerp(0.12, 0.66, (i + rng() * 0.45) / count);
      const angle = i * GOLDEN_ANGLE + 0.35;
      const bear = new THREE.Group();

      const body = new THREE.Mesh(sphere, furMat);
      body.scale.set(0.085, 0.1, 0.075);
      body.position.set(0, -0.07, 0);

      const belly = new THREE.Mesh(sphere, snoutMat);
      belly.scale.set(0.052, 0.065, 0.025);
      belly.position.set(0, -0.07, 0.062);

      const head = new THREE.Mesh(sphere, furMat);
      head.scale.set(0.082, 0.076, 0.076);
      head.position.set(0, 0.065, 0);

      const earL = new THREE.Mesh(sphere, furMat);
      earL.scale.setScalar(0.032);
      earL.position.set(-0.06, 0.125, 0.01);
      const earR = earL.clone();
      earR.position.x = 0.06;

      const snout = new THREE.Mesh(sphere, snoutMat);
      snout.scale.set(0.036, 0.026, 0.028);
      snout.position.set(0, 0.048, 0.066);

      const nose = new THREE.Mesh(sphere, darkMat);
      nose.scale.set(0.014, 0.011, 0.011);
      nose.position.set(0, 0.055, 0.09);

      const eyeL = new THREE.Mesh(sphere, darkMat);
      eyeL.scale.setScalar(0.011);
      eyeL.position.set(-0.028, 0.078, 0.068);
      const eyeR = eyeL.clone();
      eyeR.position.x = 0.028;

      const armL = new THREE.Mesh(sphere, furMat);
      armL.scale.set(0.034, 0.058, 0.034);
      armL.position.set(-0.09, -0.045, 0.015);
      armL.rotation.z = 0.35;
      const armR = armL.clone();
      armR.position.x = 0.09;
      armR.rotation.z = -0.35;

      const legL = new THREE.Mesh(sphere, furMat);
      legL.scale.set(0.038, 0.042, 0.048);
      legL.position.set(-0.045, -0.155, 0.025);
      const legR = legL.clone();
      legR.position.x = 0.045;

      const scarf = new THREE.Mesh(scarfGeo, this.bearScarfMaterial);
      scarf.rotation.x = Math.PI / 2;
      scarf.position.set(0, 0.004, 0);

      bear.add(body, belly, head, earL, earR, snout, nose, eyeL, eyeR, armL, armR, legL, legR, scarf);

      this.placeOnSurface(bear, surface, t, angle, 0.27);
      bear.rotation.y = Math.atan2(bear.position.x, bear.position.z);
      bear.rotation.x = -0.18;
      const baseScale = lerp(1.2, 0.9, t);
      bear.scale.setScalar(baseScale);

      this.bearsGroup.add(bear);
      this.items.push({ object: bear, baseScale, heightT: t, phase: rng() * TAU, baseRotationZ: 0 });
    }
  }

  private buildMiniStars(surface: TreeSurface, rng: () => number): void {
    const geo = createStarGeometry(0.11, 0.048, 0.038);
    this.geometries.push(geo);

    for (let i = 0; i < 3; i += 1) {
      const mat = new THREE.MeshBasicMaterial();
      this.miniStarMaterials.push(mat);
      this.materials.push(mat);
    }

    const count = 18;
    for (let i = 0; i < count; i += 1) {
      const t = lerp(0.1, 0.85, (i + rng() * 0.5) / count);
      const angle = i * GOLDEN_ANGLE + 1.2;
      const mesh = new THREE.Mesh(geo, this.miniStarMaterials[i % this.miniStarMaterials.length]);
      this.placeOnSurface(mesh, surface, t, angle, 0.26);
      mesh.rotation.y = rng() * TAU;
      const baseScale = lerp(1.25, 0.85, t) * lerp(0.85, 1.15, rng());
      mesh.scale.setScalar(baseScale);

      this.miniStarsGroup.add(mesh);
      const item: CharmItem = { object: mesh, baseScale, heightT: t, phase: rng() * TAU, baseRotationZ: 0 };
      this.items.push(item);
      this.spinningStars.push(item);
    }
  }

  private buildStickers(surface: TreeSurface, rng: () => number): void {
    const textures = STICKER_PAINTERS.map((painter) => createStickerTexture(painter));
    this.textures.push(...textures);

    const count = 16;
    for (let i = 0; i < count; i += 1) {
      const t = lerp(0.1, 0.78, (i + rng() * 0.45) / count);
      const angle = i * GOLDEN_ANGLE + 2.4;
      const mat = new THREE.SpriteMaterial({
        map: textures[i % textures.length],
        color: new THREE.Color(0xb0b0b0),
        transparent: true,
        depthWrite: false,
      });
      this.materials.push(mat);
      const sprite = new THREE.Sprite(mat);
      const baseRotationZ = (rng() - 0.5) * 0.35;
      mat.rotation = baseRotationZ;
      this.placeOnSurface(sprite, surface, t, angle, 0.29);
      const baseScale = lerp(0.44, 0.3, t);
      sprite.scale.setScalar(baseScale);

      this.stickersGroup.add(sprite);
      const item: CharmItem = { object: sprite, baseScale, heightT: t, phase: rng() * TAU, baseRotationZ };
      this.items.push(item);
      this.swayingStickers.push(item);
    }
  }

  private buildCandyCanes(surface: TreeSurface, rng: () => number): void {
    const geo = createCandyCaneGeometry();
    const texture = createCandyCaneTexture();
    const mat = new THREE.MeshLambertMaterial({ map: texture });
    this.geometries.push(geo);
    this.textures.push(texture);
    this.materials.push(mat);

    const count = 12;
    for (let i = 0; i < count; i += 1) {
      const t = lerp(0.09, 0.74, (i + rng() * 0.45) / count);
      const angle = i * GOLDEN_ANGLE + 4.1;
      const mesh = new THREE.Mesh(geo, mat);
      this.placeOnSurface(mesh, surface, t, angle, 0.25);
      mesh.rotation.y = Math.atan2(mesh.position.x, mesh.position.z) + (rng() - 0.5) * 0.5;
      mesh.rotation.z = (rng() - 0.5) * 0.4;
      mesh.rotation.x = -0.15;
      const baseScale = lerp(1.3, 0.92, t);
      mesh.scale.setScalar(baseScale);

      this.candyCanesGroup.add(mesh);
      this.items.push({ object: mesh, baseScale, heightT: t, phase: rng() * TAU, baseRotationZ: 0 });
    }
  }

  private buildBows(surface: TreeSurface, rng: () => number): void {
    const loopGeo = new THREE.ConeGeometry(0.068, 0.125, 8);
    const knotGeo = new THREE.SphereGeometry(0.036, 8, 6);
    const tailGeo = new THREE.BoxGeometry(0.032, 0.14, 0.012);
    this.geometries.push(loopGeo, knotGeo, tailGeo);

    const count = 14;
    for (let i = 0; i < count; i += 1) {
      const t = lerp(0.11, 0.8, (i + rng() * 0.45) / count);
      const angle = i * GOLDEN_ANGLE + 5.2;
      const bow = new THREE.Group();
      const mat = i % 3 === 0 ? this.bowRibbonMaterial : this.bowPrimaryMaterial;

      const left = new THREE.Mesh(loopGeo, mat);
      left.rotation.z = -Math.PI / 2;
      left.position.set(-0.068, 0, 0);

      const right = new THREE.Mesh(loopGeo, mat);
      right.rotation.z = Math.PI / 2;
      right.position.set(0.068, 0, 0);

      const knot = new THREE.Mesh(knotGeo, this.bowRibbonMaterial);

      const tailL = new THREE.Mesh(tailGeo, mat);
      tailL.position.set(-0.035, -0.075, -0.005);
      tailL.rotation.z = -0.28;

      const tailR = new THREE.Mesh(tailGeo, mat);
      tailR.position.set(0.035, -0.075, -0.005);
      tailR.rotation.z = 0.28;

      bow.add(left, right, knot, tailL, tailR);

      this.placeOnSurface(bow, surface, t, angle, 0.26);
      bow.rotation.y = Math.atan2(bow.position.x, bow.position.z);
      bow.rotation.x = -0.18;
      const baseScale = lerp(1.25, 0.9, t);
      bow.scale.setScalar(baseScale);

      this.bowsGroup.add(bow);
      this.items.push({ object: bow, baseScale, heightT: t, phase: rng() * TAU, baseRotationZ: 0 });
    }
  }
}

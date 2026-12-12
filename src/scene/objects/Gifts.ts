import * as THREE from 'three';
import type { GiftSpec, GiftsConfig, Palette, SceneObject } from '../../types';
import { easeOutBack, progressIn } from '../../utils/math';

const MIN_SCALE = 0.0001;

export class Gifts implements SceneObject {
  readonly object3d = new THREE.Group();

  private readonly geometry = new THREE.BoxGeometry(1, 1, 1);
  private readonly bodyMaterials: THREE.MeshLambertMaterial[] = [];
  private readonly ribbonMaterial = new THREE.MeshLambertMaterial();
  private readonly groups: THREE.Group[] = [];

  constructor(
    private readonly config: GiftsConfig,
    palette: Palette,
  ) {
    config.gifts.forEach((spec) => {
      const material = new THREE.MeshLambertMaterial();
      const gift = this.createGift(spec, material);
      this.bodyMaterials.push(material);
      this.groups.push(gift);
      this.object3d.add(gift);
    });
    this.setPalette(palette);
  }

  update(): void {
    // Hộp quà tĩnh.
  }

  /** Từng hộp nảy ra lần lượt quanh vị trí của chính nó. */
  reveal(progress: number): void {
    const { staggerSpan, popOvershoot } = this.config;
    const last = Math.max(1, this.groups.length - 1);
    this.groups.forEach((group, i) => {
      const start = (i / last) * staggerSpan;
      const local = progressIn(progress, start, start + 1 - staggerSpan);
      group.visible = local > 0;
      group.scale.setScalar(Math.max(easeOutBack(local, popOvershoot), MIN_SCALE));
    });
  }

  setPalette(palette: Palette): void {
    this.bodyMaterials.forEach((material, i) => {
      const { colorIndex } = this.config.gifts[i];
      material.color.setHex(palette.gifts[colorIndex % palette.gifts.length]);
    });
    this.ribbonMaterial.color.setHex(palette.ribbon);
  }

  dispose(): void {
    this.geometry.dispose();
    this.bodyMaterials.forEach((m) => m.dispose());
    this.ribbonMaterial.dispose();
    this.object3d.removeFromParent();
  }

  /** Hộp quà = thân hộp + hai dải ruy băng vuông góc, dùng chung một BoxGeometry đơn vị. */
  private createGift(spec: GiftSpec, bodyMaterial: THREE.Material): THREE.Group {
    const { ribbonThickness, ribbonOverhang } = this.config;
    const group = new THREE.Group();
    group.position.set(spec.x, spec.height / 2, spec.z);
    group.rotation.y = spec.rotationY;
    group.add(this.createBox(bodyMaterial, spec.width, spec.height, spec.depth));
    group.add(
      this.createBox(
        this.ribbonMaterial,
        ribbonThickness,
        spec.height + ribbonOverhang,
        spec.depth + ribbonOverhang,
      ),
      this.createBox(
        this.ribbonMaterial,
        spec.width + ribbonOverhang,
        spec.height + ribbonOverhang,
        ribbonThickness,
      ),
    );
    return group;
  }

  private createBox(material: THREE.Material, w: number, h: number, d: number): THREE.Mesh {
    const mesh = new THREE.Mesh(this.geometry, material);
    mesh.scale.set(w, h, d);
    return mesh;
  }
}

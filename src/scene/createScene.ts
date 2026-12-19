import * as THREE from 'three';
import { DEFAULT_TREE_DECOR } from '../config/constants';
import type {
  BackgroundStyle,
  IntroConfig,
  Palette,
  Range,
  RingStyle,
  SceneConfig,
  SceneHandle,
  SceneObject,
  TopperStyle,
  TreeDecor,
} from '../types';
import { progressIn } from '../utils/math';
import { createLights } from './lights';
import { Backdrop } from './objects/Backdrop';
import { Charms } from './objects/Charms';
import { Garland } from './objects/Garland';
import { Gifts } from './objects/Gifts';
import { GroundRing } from './objects/GroundRing';
import { Ornaments } from './objects/Ornaments';
import { Snow } from './objects/Snow';
import { Star } from './objects/Star';
import { Starfield } from './objects/Starfield';
import { Tree } from './objects/Tree';

interface IntroStep {
  readonly object: SceneObject;
  readonly window: Range;
}

/** Gắn từng vật thể với khung thời gian của nó trong intro (cây gộp thân + các tầng, dây đèn kéo dài tới khi bóng xuất hiện). */
function createIntroSteps(
  intro: IntroConfig,
  objects: {
    tree: SceneObject;
    star: SceneObject;
    ornaments: SceneObject;
    charms: SceneObject;
    garland: SceneObject;
    gifts: SceneObject;
    ring: SceneObject;
    starfield: SceneObject;
    snow: SceneObject;
  },
): IntroStep[] {
  return [
    { object: objects.starfield, window: intro.starfield },
    { object: objects.snow, window: intro.starfield },
    { object: objects.ring, window: intro.ring },
    { object: objects.gifts, window: intro.gifts },
    { object: objects.tree, window: [intro.trunk[0], intro.tiers[1]] },
    { object: objects.garland, window: [intro.tiers[0], intro.garland[1]] },
    { object: objects.star, window: intro.star },
    { object: objects.ornaments, window: intro.ornaments },
    { object: objects.charms, window: intro.ornaments },
  ];
}

export function createScene(config: SceneConfig, playIntro: boolean): SceneHandle {
  const scene = new THREE.Scene();
  const treeGroup = new THREE.Group();
  const { palette, intro } = config;

  const tree = new Tree(config.tree, palette);
  const star = new Star(config.star, palette, tree.maxY);
  const ornaments = new Ornaments(config.ornaments, palette, tree);
  const charms = new Charms(palette, tree);
  const garland = new Garland(config.garland, palette, tree);
  const gifts = new Gifts(config.gifts, palette);
  const ring = new GroundRing(config.groundRing, palette);
  const starfield = new Starfield(config.starfield);
  const backdrop = new Backdrop('night');
  // Không intro nghĩa là người dùng giảm chuyển động: khi đó không có tuyết rơi.
  const snow = new Snow(config.snow, playIntro);

  const treeParts: SceneObject[] = [tree, star, ornaments, charms, garland, gifts];
  const independent: SceneObject[] = [backdrop, ring, starfield, snow];
  const allObjects = [...treeParts, ...independent];
  const lights = createLights(config.lights);

  treeParts.forEach((part) => treeGroup.add(part.object3d));
  scene.add(treeGroup, lights.object3d);
  independent.forEach((item) => scene.add(item.object3d));

  const steps = createIntroSteps(intro, {
    tree,
    star,
    ornaments,
    charms,
    garland,
    gifts,
    ring,
    starfield,
    snow,
  });
  let introElapsed = 0;
  let introActive = playIntro;
  let rotationEnabled = config.rotationEnabled;
  let rotationSpeed = config.rotationSpeed;
  let decor: TreeDecor = { ...DEFAULT_TREE_DECOR };

  function applyDecorMask(): void {
    charms.setDecor(decor);
    if (introActive) {
      if (!decor.star) star.object3d.visible = false;
      if (!decor.ornaments) ornaments.object3d.visible = false;
      if (!decor.garland) garland.object3d.visible = false;
      if (!decor.gifts) gifts.object3d.visible = false;
      if (!decor.ring) ring.object3d.visible = false;
      if (!decor.snow) snow.object3d.visible = false;
      return;
    }
    star.object3d.visible = decor.star;
    ornaments.object3d.visible = decor.ornaments;
    garland.object3d.visible = decor.garland;
    gifts.object3d.visible = decor.gifts;
    ring.object3d.visible = decor.ring;
    snow.object3d.visible = decor.snow;
  }

  function applyReveal(time: number): void {
    steps.forEach((step) => step.object.reveal?.(progressIn(time, step.window[0], step.window[1])));
    applyDecorMask();
  }

  if (introActive) applyReveal(0);

  return {
    scene,
    update(delta: number): void {
      if (introActive) {
        introElapsed += delta;
        applyReveal(introElapsed);
        // Lần gọi cuối đã đưa mọi progress về 1; sau đó không gọi reveal nữa.
        introActive = introElapsed < intro.duration;
        if (!introActive) applyDecorMask();
      }
      if (rotationEnabled) treeGroup.rotation.y += rotationSpeed * delta;
      allObjects.forEach((item) => item.update(delta));
    },
    setPalette(next: Palette): void {
      allObjects.forEach((item) => item.setPalette?.(next));
    },
    setDecor(next: TreeDecor): void {
      decor = { ...next };
      applyDecorMask();
    },
    setRotationSpeed(speed: number): void {
      rotationSpeed = Math.max(0, Math.min(1.5, speed));
    },
    setRotationEnabled(enabled: boolean): void {
      rotationEnabled = enabled;
    },
    setTopperStyle(style: TopperStyle): void {
      star.setStyle(style);
    },
    setBackgroundStyle(style: BackgroundStyle): void {
      backdrop.setStyle(style);
    },
    setRingStyle(style: RingStyle): void {
      ring.setStyle(style);
    },
    dispose(): void {
      allObjects.forEach((item) => item.dispose());
      lights.dispose();
      treeGroup.removeFromParent();
    },
  };
}

import * as THREE from 'three';
import type { IntroConfig, Palette, Range, SceneConfig, SceneHandle, SceneObject } from '../types';
import { progressIn } from '../utils/math';
import { createLights } from './lights';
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
  ];
}

export function createScene(config: SceneConfig, playIntro: boolean): SceneHandle {
  const scene = new THREE.Scene();
  const treeGroup = new THREE.Group();
  const { palette, intro } = config;

  const tree = new Tree(config.tree, palette);
  const star = new Star(config.star, palette, tree.maxY);
  const ornaments = new Ornaments(config.ornaments, palette, tree);
  const garland = new Garland(config.garland, palette, tree);
  const gifts = new Gifts(config.gifts, palette);
  const ring = new GroundRing(config.groundRing, palette);
  const starfield = new Starfield(config.starfield);
  // Không intro nghĩa là người dùng giảm chuyển động: khi đó không có tuyết rơi.
  const snow = new Snow(config.snow, playIntro);

  const treeParts: SceneObject[] = [tree, star, ornaments, garland, gifts];
  const independent: SceneObject[] = [ring, starfield, snow];
  const allObjects = [...treeParts, ...independent];
  const lights = createLights(config.lights);

  treeParts.forEach((part) => treeGroup.add(part.object3d));
  scene.add(treeGroup, lights.object3d);
  independent.forEach((item) => scene.add(item.object3d));

  const steps = createIntroSteps(intro, {
    tree,
    star,
    ornaments,
    garland,
    gifts,
    ring,
    starfield,
    snow,
  });
  let introElapsed = 0;
  let introActive = playIntro;
  let rotationEnabled = config.rotationEnabled;

  function applyReveal(time: number): void {
    steps.forEach((step) => step.object.reveal?.(progressIn(time, step.window[0], step.window[1])));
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
      }
      if (rotationEnabled) treeGroup.rotation.y += config.rotationSpeed * delta;
      allObjects.forEach((item) => item.update(delta));
    },
    setPalette(next: Palette): void {
      allObjects.forEach((item) => item.setPalette?.(next));
    },
    setRotationEnabled(enabled: boolean): void {
      rotationEnabled = enabled;
    },
    dispose(): void {
      allObjects.forEach((item) => item.dispose());
      lights.dispose();
      treeGroup.removeFromParent();
    },
  };
}

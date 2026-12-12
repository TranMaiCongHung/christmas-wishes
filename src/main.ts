import './styles/reset.css';
import './styles/main.css';
import './styles/wishes.css';
import './styles/hero.css';
import './styles/stats.css';
import {
  CAMERA_CONFIG,
  CONTROLS_LABELS,
  GREETING_CONFIG,
  HERO_CONTENT,
  PALETTES,
  RENDERER_CONFIG,
  SCENE_CONFIG,
} from './config/constants';
import { Renderer } from './core/Renderer';
import { ScrollProgress } from './core/ScrollProgress';
import { createScene } from './scene/createScene';
import { Controls } from './ui/Controls';
import { Greeting } from './ui/Greeting';
import { Hero } from './ui/Hero';
import { createWishPanel } from './ui/WishPanel';

function bootstrap(root: HTMLElement): { dispose: () => void } {
  // Người dùng giảm chuyển động: bỏ intro, hiện ngay trạng thái cuối.
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sceneHandle = createScene(SCENE_CONFIG, !reducedMotion);
  const scroll = new ScrollProgress(CAMERA_CONFIG.scroll.damping, reducedMotion);
  // Tạo trước để h1 đứng đầu trong thứ tự đọc.
  const hero = new Hero(root, HERO_CONTENT);
  const greeting = new Greeting(root, GREETING_CONFIG);
  const renderer = new Renderer({
    container: root,
    scene: sceneHandle.scene,
    onUpdate: (delta) => {
      sceneHandle.update(delta);
      scroll.update(delta);
      renderer.setScroll(scroll.value);
      greeting.setProgress(scroll.value);
    },
    config: RENDERER_CONFIG,
  });

  // Khoảng trống để trang cuộn được (canvas và UI đều cố định).
  const spacer = document.createElement('div');
  spacer.className = 'scroll-spacer';
  document.body.appendChild(spacer);

  let paletteIndex = PALETTES.indexOf(SCENE_CONFIG.palette);
  const controls = new Controls({
    container: root,
    labels: CONTROLS_LABELS,
    rotationEnabled: SCENE_CONFIG.rotationEnabled,
    paletteName: SCENE_CONFIG.palette.name,
    onToggleRotation: (enabled) => sceneHandle.setRotationEnabled(enabled),
    onCyclePalette: () => {
      paletteIndex = (paletteIndex + 1) % PALETTES.length;
      sceneHandle.setPalette(PALETTES[paletteIndex]);
      return PALETTES[paletteIndex].name;
    },
  });

  const wishPanel = createWishPanel(root);

  renderer.start();

  return {
    dispose(): void {
      wishPanel.dispose();
      controls.dispose();
      greeting.dispose();
      hero.dispose();
      scroll.dispose();
      spacer.remove();
      renderer.dispose();
      sceneHandle.dispose();
    },
  };
}

const container = document.getElementById('app');
if (!container) throw new Error('Không tìm thấy #app');
const app = bootstrap(container);

import.meta.hot?.dispose(() => app.dispose());

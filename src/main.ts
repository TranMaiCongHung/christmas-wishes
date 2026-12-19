import './styles/reset.css';
import './styles/main.css';
import './styles/wishes.css';
import './styles/hero.css';
import './styles/stats.css';
import './styles/customizer.css';
import {
  CAMERA_CONFIG,
  CONTROLS_LABELS,
  GREETING_CONFIG,
  HERO_CONTENT,
  PALETTES,
  RENDERER_CONFIG,
  SCENE_CONFIG,
  TREE_STYLE_STORAGE_KEY,
} from './config/constants';
import { Renderer } from './core/Renderer';
import { ScrollProgress } from './core/ScrollProgress';
import { createScene } from './scene/createScene';
import { buildCustomPalette, loadTreeStyle, saveTreeStyle } from './scene/treeStyle';
import { Controls } from './ui/Controls';
import { Greeting } from './ui/Greeting';
import { Hero } from './ui/Hero';
import { TreeCustomizer } from './ui/TreeCustomizer';
import { createWishPanel } from './ui/WishPanel';
import { createSafeStore } from './wishes/storage';

function bootstrap(root: HTMLElement): { dispose: () => void } {
  // Người dùng giảm chuyển động: bỏ intro, hiện ngay trạng thái cuối.
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const store = createSafeStore(() => window.localStorage);
  const initialStyle = loadTreeStyle(store, TREE_STYLE_STORAGE_KEY);
  const initialPreset = initialStyle.presetName
    ? PALETTES.find((item) => item.name === initialStyle.presetName)
    : undefined;
  const initialPalette = initialPreset ?? buildCustomPalette(initialStyle.colors);

  const sceneHandle = createScene({ ...SCENE_CONFIG, palette: initialPalette }, !reducedMotion);
  sceneHandle.setDecor(initialStyle.decor);
  sceneHandle.setRotationSpeed(initialStyle.rotationSpeed);
  sceneHandle.setTopperStyle(initialStyle.topper);
  sceneHandle.setBackgroundStyle(initialStyle.background);
  sceneHandle.setRingStyle(initialStyle.ringStyle);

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
  renderer.setBrightness(initialStyle.brightness);

  // Khoảng trống để trang cuộn được (canvas và UI đều cố định).
  const spacer = document.createElement('div');
  spacer.className = 'scroll-spacer';
  document.body.appendChild(spacer);

  let controls: Controls | null = null;
  const customizer = new TreeCustomizer({
    container: root,
    palettes: PALETTES,
    initial: initialStyle,
    onChange: (nextState, nextPalette) => {
      sceneHandle.setPalette(nextPalette);
      sceneHandle.setDecor(nextState.decor);
      sceneHandle.setRotationSpeed(nextState.rotationSpeed);
      sceneHandle.setTopperStyle(nextState.topper);
      sceneHandle.setBackgroundStyle(nextState.background);
      sceneHandle.setRingStyle(nextState.ringStyle);
      renderer.setBrightness(nextState.brightness);
      saveTreeStyle(store, TREE_STYLE_STORAGE_KEY, nextState);
    },
    onOpenChange: (open) => controls?.setCustomizeOpen(open),
  });

  const photoHint = document.createElement('p');
  photoHint.className = 'photo-hint';
  photoHint.setAttribute('role', 'status');
  photoHint.textContent = CONTROLS_LABELS.photoHint;
  photoHint.hidden = true;
  root.appendChild(photoHint);

  let photoMode = false;
  let hintTimer = 0;
  let armTimer = 0;

  const exitPhotoMode = (): void => {
    if (!photoMode) return;
    photoMode = false;
    window.clearTimeout(hintTimer);
    window.clearTimeout(armTimer);
    root.classList.remove('is-photo-mode');
    photoHint.hidden = true;
    photoHint.classList.remove('is-fading');
    window.removeEventListener('pointerdown', onPhotoPointerDown);
    window.removeEventListener('keydown', onPhotoKeyDown);
  };

  const onPhotoPointerDown = (): void => exitPhotoMode();
  const onPhotoKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') exitPhotoMode();
  };

  const enterPhotoMode = (): void => {
    if (photoMode) return;
    photoMode = true;
    customizer.close();
    root.classList.add('is-photo-mode');
    photoHint.hidden = false;
    photoHint.classList.remove('is-fading');
    window.clearTimeout(hintTimer);
    hintTimer = window.setTimeout(() => {
      photoHint.classList.add('is-fading');
    }, 1800);
    window.clearTimeout(armTimer);
    armTimer = window.setTimeout(() => {
      if (!photoMode) return;
      window.addEventListener('pointerdown', onPhotoPointerDown);
      window.addEventListener('keydown', onPhotoKeyDown);
    }, 0);
  };

  controls = new Controls({
    container: root,
    labels: CONTROLS_LABELS,
    rotationEnabled: SCENE_CONFIG.rotationEnabled,
    onToggleRotation: (enabled) => sceneHandle.setRotationEnabled(enabled),
    onEnterPhotoMode: enterPhotoMode,
    onToggleCustomize: () => customizer.toggle(),
  });

  const wishPanel = createWishPanel(root);

  renderer.start();

  return {
    dispose(): void {
      exitPhotoMode();
      photoHint.remove();
      wishPanel.dispose();
      customizer.dispose();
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

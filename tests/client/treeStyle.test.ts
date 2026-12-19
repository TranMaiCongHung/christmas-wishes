import { describe, expect, it } from 'vitest';
import { PALETTES } from '../../src/config/constants';
import {
  buildCustomPalette,
  colorsFromPalette,
  defaultTreeStyle,
  loadTreeStyle,
  randomTreeStyle,
  saveTreeStyle,
} from '../../src/scene/treeStyle';
import type { KeyValueStore } from '../../src/types';

function memoryStore(): KeyValueStore {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
  };
}

describe('tree palettes and custom style', () => {
  it('provides 8 distinct presets with valid hex colors', () => {
    expect(PALETTES).toHaveLength(8);
    expect(new Set(PALETTES.map((p) => p.name)).size).toBe(8);
    for (const palette of PALETTES) {
      const colors = colorsFromPalette(palette);
      for (const value of Object.values(colors)) {
        expect(value).toMatch(/^#[0-9a-f]{6}$/i);
      }
    }
  });

  it('builds a custom palette with darker foliage base', () => {
    const custom = buildCustomPalette({
      foliage: '#44bb66',
      star: '#ffe066',
      ornaments: '#ff4488',
      lights: '#aaddff',
      ring: '#ffcc33',
      gifts: '#335599',
    });
    expect(custom.name).toBe('tự chọn');
    expect(custom.foliageLight).toBe(0x44bb66);
    expect(custom.foliageDark).toBeLessThan(custom.foliageLight);
    expect(custom.ornaments).toHaveLength(6);
    expect(custom.lights).toHaveLength(3);
    expect(custom.gifts).toHaveLength(4);
  });

  it('round-trips saved tree style and falls back on corrupt storage', () => {
    const store = memoryStore();
    const custom = {
      presetName: null,
      colors: {
        foliage: '#22aa88',
        star: '#ffd060',
        ornaments: '#ff5577',
        lights: '#ffffff',
        ring: '#66eeff',
        gifts: '#443388',
      },
      decor: {
        star: true,
        ornaments: false,
        garland: true,
        gifts: false,
        ring: true,
        snow: false,
        bears: true,
        miniStars: false,
        stickers: true,
        candyCanes: false,
        bows: true,
      },
      rotationSpeed: 0.65,
      brightness: 0.75,
      topper: 'santa-hat' as const,
      background: 'aurora' as const,
      ringStyle: 'snowflake' as const,
    };
    saveTreeStyle(store, 'style', custom);
    expect(loadTreeStyle(store, 'style')).toEqual(custom);

    const expanded = {
      ...custom,
      topper: 'crown' as const,
      background: 'galaxy' as const,
      ringStyle: 'compass' as const,
    };
    saveTreeStyle(store, 'style', expanded);
    expect(loadTreeStyle(store, 'style')).toEqual(expanded);

    // Tương thích dữ liệu cũ chỉ có 6 cờ decor và chưa có brightness/topper/background/ringStyle.
    store.setItem(
      'style',
      JSON.stringify({
        presetName: null,
        colors: custom.colors,
        rotationSpeed: custom.rotationSpeed,
        decor: { star: false, ornaments: true, garland: true, gifts: true, ring: false, snow: true },
      }),
    );
    const loadedOld = loadTreeStyle(store, 'style');
    expect(loadedOld.brightness).toBe(1);
    expect(loadedOld.topper).toBe('star');
    expect(loadedOld.background).toBe('night');
    expect(loadedOld.ringStyle).toBe('mandala');
    expect(loadedOld.decor).toEqual({
      star: false,
      ornaments: true,
      garland: true,
      gifts: true,
      ring: false,
      snow: true,
      bears: true,
      miniStars: true,
      stickers: true,
      candyCanes: true,
      bows: true,
    });

    // Giá trị brightness ngoài ngưỡng được kẹp về [0.45, 1.4].
    store.setItem('style', JSON.stringify({ ...custom, brightness: 5 }));
    expect(loadTreeStyle(store, 'style').brightness).toBe(1.4);
    store.setItem('style', JSON.stringify({ ...custom, brightness: 0.1 }));
    expect(loadTreeStyle(store, 'style').brightness).toBe(0.45);

    store.setItem('style', '{not-json');
    expect(loadTreeStyle(store, 'style')).toEqual(defaultTreeStyle());
  });

  it('generates valid random styles preserving decor flags', () => {
    const decor = {
      star: true,
      ornaments: true,
      garland: false,
      gifts: true,
      ring: false,
      snow: true,
      bears: true,
      miniStars: false,
      stickers: true,
      candyCanes: true,
      bows: false,
    };
    const next = randomTreeStyle(decor);
    expect(next.presetName).toBeNull();
    expect(next.decor).toEqual(decor);
    for (const value of Object.values(next.colors)) {
      expect(value).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });
});

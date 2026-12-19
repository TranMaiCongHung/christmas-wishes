import { DEFAULT_PALETTE, DEFAULT_TREE_DECOR, SCENE_CONFIG } from '../config/constants';
import type {
  BackgroundStyle,
  CustomTreeColors,
  KeyValueStore,
  Palette,
  RingStyle,
  TopperStyle,
  TreeDecor,
  TreeStyleState,
} from '../types';

const HEX_COLOR_RE = /^#[0-9a-f]{6}$/i;
export const DEFAULT_BRIGHTNESS = 1;
const MIN_BRIGHTNESS = 0.45;
const MAX_BRIGHTNESS = 1.4;
const TOPPER_STYLES: readonly TopperStyle[] = ['star', 'santa-hat', 'bow', 'snowflake', 'crown', 'heart', 'moon'];
const BACKGROUND_STYLES: readonly BackgroundStyle[] = [
  'night',
  'aurora',
  'midnight',
  'warm-hearth',
  'twilight',
  'galaxy',
  'forest-mist',
  'candy-sky',
  'frost-dawn',
];
const RING_STYLES: readonly RingStyle[] = [
  'mandala',
  'snowflake',
  'starburst',
  'waves',
  'compass',
  'hearts',
  'orbit',
];

export function hexToCss(hex: number): string {
  return `#${Math.max(0, Math.min(0xffffff, Math.round(hex))).toString(16).padStart(6, '0')}`;
}

export function cssToHex(css: string, fallback: number): number {
  if (!HEX_COLOR_RE.test(css)) return fallback;
  return Number.parseInt(css.slice(1), 16);
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hueToRgb(p: number, q: number, t: number): number {
  let tn = t;
  if (tn < 0) tn += 1;
  if (tn > 1) tn -= 1;
  if (tn < 1 / 6) return p + (q - p) * 6 * tn;
  if (tn < 1 / 2) return q;
  if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
  return p;
}

function hslToHex(h: number, s: number, l: number): number {
  const hn = ((h % 1) + 1) % 1;
  const sn = Math.max(0, Math.min(1, s));
  const ln = Math.max(0, Math.min(1, l));
  if (sn === 0) {
    const v = Math.round(ln * 255);
    return (v << 16) | (v << 8) | v;
  }
  const q = ln < 0.5 ? ln * (1 + sn) : ln + sn - ln * sn;
  const p = 2 * ln - q;
  const r = Math.round(hueToRgb(p, q, hn + 1 / 3) * 255);
  const g = Math.round(hueToRgb(p, q, hn) * 255);
  const b = Math.round(hueToRgb(p, q, hn - 1 / 3) * 255);
  return (r << 16) | (g << 8) | b;
}

function mixHex(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff;
  const ag = (a >> 8) & 0xff;
  const ab = a & 0xff;
  const br = (b >> 16) & 0xff;
  const bg = (b >> 8) & 0xff;
  const bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

function shiftHsl(hex: number, dh: number, ds: number, dl: number): number {
  const [h, s, l] = rgbToHsl((hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff);
  return hslToHex(h + dh, s + ds, l + dl);
}

function scaleLightness(hex: number, factor: number): number {
  const [h, s, l] = rgbToHsl((hex >> 16) & 0xff, (hex >> 8) & 0xff, hex & 0xff);
  return hslToHex(h, Math.min(1, s * 1.12), l * factor);
}

export function colorsFromPalette(palette: Palette): CustomTreeColors {
  return {
    foliage: hexToCss(palette.foliageLight),
    star: hexToCss(palette.star),
    ornaments: hexToCss(palette.ornaments[0] ?? DEFAULT_PALETTE.ornaments[0]),
    lights: hexToCss(palette.lights[0] ?? DEFAULT_PALETTE.lights[0]),
    ring: hexToCss(palette.ring),
    gifts: hexToCss(palette.gifts[0] ?? DEFAULT_PALETTE.gifts[0]),
  };
}

export function buildCustomPalette(colors: CustomTreeColors, name = 'tự chọn'): Palette {
  const foliageLight = cssToHex(colors.foliage, DEFAULT_PALETTE.foliageLight);
  const foliageDark = scaleLightness(foliageLight, 0.38);
  const trunk = shiftHsl(foliageDark, -0.04, -0.25, 0.22);
  const star = cssToHex(colors.star, DEFAULT_PALETTE.star);
  const ornamentBase = cssToHex(colors.ornaments, DEFAULT_PALETTE.ornaments[0]);
  const lightsBase = cssToHex(colors.lights, DEFAULT_PALETTE.lights[0]);
  const ring = cssToHex(colors.ring, DEFAULT_PALETTE.ring);
  const giftBase = cssToHex(colors.gifts, DEFAULT_PALETTE.gifts[0]);

  return {
    name,
    foliageDark,
    foliageLight,
    trunk,
    star,
    ornaments: [
      ornamentBase,
      ornamentBase,
      ornamentBase,
      mixHex(ornamentBase, 0xffffff, 0.3),
      star,
      shiftHsl(ornamentBase, 0.08, 0.05, 0.06),
    ],
    lights: [lightsBase, 0xffffff, mixHex(lightsBase, star, 0.45)],
    garland: [lightsBase, mixHex(lightsBase, 0xffffff, 0.4), mixHex(ornamentBase, star, 0.5)],
    ring,
    gifts: [
      giftBase,
      shiftHsl(giftBase, 0.14, -0.05, 0.04),
      shiftHsl(giftBase, -0.18, -0.08, -0.02),
      shiftHsl(giftBase, 0.45, -0.15, 0.06),
    ],
    ribbon: mixHex(star, 0xffffff, 0.28),
  };
}

export function defaultTreeStyle(): TreeStyleState {
  return {
    presetName: DEFAULT_PALETTE.name,
    colors: colorsFromPalette(DEFAULT_PALETTE),
    decor: { ...DEFAULT_TREE_DECOR },
    rotationSpeed: SCENE_CONFIG.rotationSpeed,
    brightness: DEFAULT_BRIGHTNESS,
    topper: 'star',
    background: 'night',
    ringStyle: 'mandala',
  };
}

export function randomTreeStyle(
  baseDecor: TreeDecor = DEFAULT_TREE_DECOR,
  brightness: number = DEFAULT_BRIGHTNESS,
  topper: TopperStyle = 'star',
  background: BackgroundStyle = 'night',
  ringStyle: RingStyle = 'mandala',
): TreeStyleState {
  const foliageHue = Math.random();
  const accentHue = (foliageHue + 0.35 + Math.random() * 0.3) % 1;
  const starHue = (accentHue + 0.1 + Math.random() * 0.15) % 1;

  return {
    presetName: null,
    colors: {
      foliage: hexToCss(hslToHex(foliageHue, 0.45 + Math.random() * 0.35, 0.38 + Math.random() * 0.22)),
      star: hexToCss(hslToHex(starHue, 0.75 + Math.random() * 0.2, 0.68 + Math.random() * 0.18)),
      ornaments: hexToCss(hslToHex(accentHue, 0.7 + Math.random() * 0.25, 0.52 + Math.random() * 0.16)),
      lights: hexToCss(hslToHex((starHue + 0.05) % 1, 0.55 + Math.random() * 0.35, 0.75 + Math.random() * 0.15)),
      ring: hexToCss(hslToHex(starHue, 0.7 + Math.random() * 0.25, 0.62 + Math.random() * 0.15)),
      gifts: hexToCss(hslToHex((accentHue + 0.5) % 1, 0.5 + Math.random() * 0.3, 0.28 + Math.random() * 0.18)),
    },
    decor: { ...baseDecor },
    rotationSpeed: SCENE_CONFIG.rotationSpeed,
    brightness,
    topper,
    background,
    ringStyle,
  };
}

function isValidColors(value: unknown): value is CustomTreeColors {
  if (typeof value !== 'object' || value === null) return false;
  const c = value as Record<string, unknown>;
  return (
    typeof c.foliage === 'string' &&
    HEX_COLOR_RE.test(c.foliage) &&
    typeof c.star === 'string' &&
    HEX_COLOR_RE.test(c.star) &&
    typeof c.ornaments === 'string' &&
    HEX_COLOR_RE.test(c.ornaments) &&
    typeof c.lights === 'string' &&
    HEX_COLOR_RE.test(c.lights) &&
    typeof c.ring === 'string' &&
    HEX_COLOR_RE.test(c.ring) &&
    typeof c.gifts === 'string' &&
    HEX_COLOR_RE.test(c.gifts)
  );
}

const DECOR_KEYS: readonly (keyof TreeDecor)[] = [
  'star',
  'ornaments',
  'garland',
  'gifts',
  'ring',
  'snow',
  'bears',
  'miniStars',
  'stickers',
  'candyCanes',
  'bows',
];

function parseDecor(value: unknown): TreeDecor {
  const result: Record<keyof TreeDecor, boolean> = { ...DEFAULT_TREE_DECOR };
  if (typeof value !== 'object' || value === null) return result;
  const raw = value as Record<string, unknown>;
  for (const key of DECOR_KEYS) {
    if (typeof raw[key] === 'boolean') result[key] = raw[key];
  }
  return result;
}

export function loadTreeStyle(store: KeyValueStore, key: string): TreeStyleState {
  const raw = store.getItem(key);
  if (!raw) return defaultTreeStyle();
  try {
    const parsed = JSON.parse(raw) as Partial<TreeStyleState> | null;
    if (!parsed || typeof parsed !== 'object') return defaultTreeStyle();
    const presetName =
      parsed.presetName === null || typeof parsed.presetName === 'string' ? parsed.presetName : null;
    const colors = isValidColors(parsed.colors) ? parsed.colors : colorsFromPalette(DEFAULT_PALETTE);
    const decor = parseDecor(parsed.decor);
    const rotationSpeed =
      typeof parsed.rotationSpeed === 'number' && Number.isFinite(parsed.rotationSpeed)
        ? Math.max(0, Math.min(1.5, parsed.rotationSpeed))
        : SCENE_CONFIG.rotationSpeed;
    const brightness =
      typeof parsed.brightness === 'number' && Number.isFinite(parsed.brightness)
        ? Math.max(MIN_BRIGHTNESS, Math.min(MAX_BRIGHTNESS, parsed.brightness))
        : DEFAULT_BRIGHTNESS;
    const topper: TopperStyle =
      typeof parsed.topper === 'string' && TOPPER_STYLES.includes(parsed.topper as TopperStyle)
        ? (parsed.topper as TopperStyle)
        : 'star';
    const background: BackgroundStyle =
      typeof parsed.background === 'string' &&
      BACKGROUND_STYLES.includes(parsed.background as BackgroundStyle)
        ? (parsed.background as BackgroundStyle)
        : 'night';
    const ringStyle: RingStyle =
      typeof parsed.ringStyle === 'string' && RING_STYLES.includes(parsed.ringStyle as RingStyle)
        ? (parsed.ringStyle as RingStyle)
        : 'mandala';
    return { presetName, colors, decor, rotationSpeed, brightness, topper, background, ringStyle };
  } catch {
    return defaultTreeStyle();
  }
}

export function saveTreeStyle(store: KeyValueStore, key: string, state: TreeStyleState): void {
  store.setItem(key, JSON.stringify(state));
}

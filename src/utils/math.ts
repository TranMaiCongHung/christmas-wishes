export function randRange(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

export function randInt(maxExclusive: number): number {
  return Math.floor(Math.random() * maxExclusive);
}

/** Bộ sinh số ngẫu nhiên có seed (mulberry32), trả về hàm cho giá trị trong [0, 1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Đưa value trong [start, end] về 0..1 (đã kẹp). */
export function progressIn(value: number, start: number, end: number): number {
  return clamp((value - start) / (end - start), 0, 1);
}

export function easeOutCubic(t: number): number {
  const u = 1 - t;
  return 1 - u * u * u;
}

/** Nảy vượt quá 1 một chút rồi về 1; t=0 -> 0, t=1 -> 1. */
export function easeOutBack(t: number, overshoot: number): number {
  const u = t - 1;
  return 1 + (overshoot + 1) * u * u * u + overshoot * u * u;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = progressIn(x, edge0, edge1);
  return t * t * (3 - 2 * t);
}

/** Mức nhấp nháy mượt trong [floor, 1], dạng sin bình phương để có nhịp sáng-tối rõ. */
export function blinkLevel(time: number, phase: number, speed: number, floor: number): number {
  const s = 0.5 + 0.5 * Math.sin(time * speed + phase);
  return lerp(floor, 1, s * s);
}

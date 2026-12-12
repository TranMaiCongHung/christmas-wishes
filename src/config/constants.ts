import type {
  CameraConfig,
  ControlsLabels,
  CountdownLabels,
  GreetingConfig,
  HeroContent,
  IntroConfig,
  Palette,
  RendererConfig,
  SceneConfig,
  StatsLabels,
  WishLabels,
} from '../types';

export const PALETTES: readonly Palette[] = [
  {
    name: 'xanh-vàng',
    foliageDark: 0x0b3d1a,
    foliageLight: 0x3f9a45,
    trunk: 0x7a6650,
    star: 0xffd84a,
    // Lặp màu đỏ để bóng đỏ chiếm đa số.
    ornaments: [0xff2a2a, 0xff2a2a, 0xff2a2a, 0xff2a2a, 0xffd24a, 0xff9a3c],
    lights: [0xfff0a0, 0xffffff, 0xffc94a],
    garland: [0xffd24a, 0xfff4c0, 0xffb02e],
    ring: 0xffc93c,
    gifts: [0x7a1824, 0x8a6a1c, 0x16574f, 0x5a5a70],
    ribbon: 0xc9a02c,
  },
  {
    name: 'xanh-đỏ',
    foliageDark: 0x0b3d1a,
    foliageLight: 0x3a9440,
    trunk: 0x7a6650,
    star: 0xffe066,
    ornaments: [0xff3030, 0xff3030, 0xff3030, 0xff3030, 0xffd24a, 0xff7a7a],
    lights: [0xff4040, 0xffffff, 0x40ff70],
    garland: [0xff3030, 0xffffff, 0x40d060],
    ring: 0xff5a4a,
    gifts: [0x7a1824, 0x6a706a, 0x8a6a1c, 0x16574f],
    ribbon: 0xa8aea8,
  },
  {
    name: 'tím-bạc',
    foliageDark: 0x24104f,
    foliageLight: 0x8f78c8,
    trunk: 0x8f7fa0,
    star: 0xe8e8ff,
    ornaments: [0xc0c0d8, 0xc0c0d8, 0xc0c0d8, 0xd070ff, 0xd070ff, 0x8aa0ff],
    lights: [0xffffff, 0xd0b0ff, 0xa0c0ff],
    garland: [0xe0e0f0, 0xb090ff, 0xffffff],
    ring: 0xcfd2e6,
    gifts: [0x3e2a70, 0x5a5a70, 0x70355f, 0x2c387a],
    ribbon: 0xa8a8c0,
  },
];

export const DEFAULT_PALETTE: Palette = PALETTES[0];

const POP_OVERSHOOT = 1.7;

/** Mốc thời gian (giây) của hoạt cảnh mở đầu. */
export const INTRO: IntroConfig = {
  duration: 9.8,
  starfield: [0, 1.5],
  ring: [0, 1.5],
  gifts: [1, 2.2],
  trunk: [0.8, 1.6],
  tiers: [1.4, 5.2],
  star: [4.8, 5.8],
  ornaments: [5.2, 6.8],
  garland: [5.4, 9.6],
};

// Cây dùng cửa sổ [trunk.start, tiers.end]; dây đèn dùng [tiers.start, garland.end]
// (vòng cầu vồng theo cây mọc, sau đó dây rủ từ đỉnh xuống trong [garland.start, garland.end]).
const TREE_SPAN = INTRO.tiers[1] - INTRO.trunk[0];
const GARLAND_SPAN = INTRO.garland[1] - INTRO.tiers[0];

export const SCENE_CONFIG: SceneConfig = {
  palette: DEFAULT_PALETTE,
  rotationSpeed: 0.3,
  rotationEnabled: true,
  intro: INTRO,
  tree: {
    tiers: 6,
    baseRadius: 2.4,
    radiusShrink: 0.14,
    heightRatio: 0.55,
    stepRatio: 0.7,
    radialSegments: 32,
    tierTwist: 0.3,
    trunkRadius: 0.4,
    trunkTaper: 0.8,
    trunkHeight: 1.1,
    trunkOverlap: 0.6,
    needlesPerTuft: 7,
    needleLength: 0.26,
    needleRadius: 0.018,
    needleSpread: 0.45,
    tuftDensity: 150,
    rimDensity: 14,
    tuftJitter: 0.35,
    tuftScale: [0.8, 1.25],
    coreInset: 0.92,
    coreBrightness: 0.35,
    seed: 20241225,
    shadowStart: 0.4,
    shadowEnd: 0.7,
    shadowFactor: 0.2,
    bottomFactor: 0.85,
    tierWindow: 0.35,
    trunkRevealEnd: (INTRO.trunk[1] - INTRO.trunk[0]) / TREE_SPAN,
    tiersRevealStart: (INTRO.tiers[0] - INTRO.trunk[0]) / TREE_SPAN,
    popOvershoot: POP_OVERSHOOT,
  },
  star: {
    outerRadius: 0.45,
    innerRadius: 0.2,
    depth: 0.2,
    centerLiftRatio: 0.8,
    spinSpeed: 0.8,
    pulseSpeed: 2.2,
    pulseAmount: 0.1,
    glintSize: 3.4,
    glintTextureSize: 256,
    glintLineWidth: 8,
    glintOpacity: [0.55, 1],
    flashBoost: 1.2,
    popOvershoot: POP_OVERSHOOT,
  },
  ornaments: {
    ballCount: 30,
    lightCount: 40,
    ballRadius: 0.1,
    lightRadius: 0.05,
    sphereSegments: 8,
    heightRange: [0.04, 0.9],
    surfaceOffset: 0.12,
    blinkSpeed: [1.2, 3.5],
    ballBlinkFloor: 0.7,
    lightBlinkFloor: 0.1,
    lightBrightness: 0.55,
    staggerSpan: 0.6,
    popOvershoot: POP_OVERSHOOT,
  },
  garland: {
    bulbCount: 90,
    turns: 6,
    bulbRadius: 0.07,
    sphereSegments: 6,
    heightRange: [0.05, 0.88],
    surfaceOffset: 0.14,
    chaseSpeed: 2.5,
    chaseWaves: 5,
    chaseFloor: 0.35,
    brightness: 0.7,
    wireRadius: 0.025,
    wireSegments: 300,
    wireRadialSegments: 3,
    wireBrightness: 0.25,
    // Phần tiến trình cây mọc (vòng cầu vồng + bụi đi theo).
    growFraction: (INTRO.tiers[1] - INTRO.tiers[0]) / GARLAND_SPAN,
    // Mốc tiến trình bắt đầu rủ dây đèn từ đỉnh xuống.
    drapeStart: (INTRO.garland[0] - INTRO.tiers[0]) / GARLAND_SPAN,
    popWidth: 0.04,
    popOvershoot: POP_OVERSHOOT,
    swirl: {
      count: 70,
      size: 2,
      radiusOffset: 0.45,
      speed: 2.4,
      wobble: 0.18,
      wobbleSpeed: 3,
      spread: 0.1,
      hueSpeed: 0.3,
      lightness: 0.5,
      fadeIn: 0.03,
    },
    dust: {
      count: 220,
      size: 1,
      radiusScale: [0.2, 1.15],
      drift: 0.18,
      driftSpeed: 0.9,
      twinkleSpeed: [1.5, 5],
      topExtension: 0.9,
      brightness: 0.45,
      edgeSoftness: 0.35,
    },
  },
  gifts: {
    ribbonThickness: 0.12,
    ribbonOverhang: 0.02,
    staggerSpan: 0.5,
    popOvershoot: POP_OVERSHOOT,
    gifts: [
      { x: 1.6, z: 0.6, width: 0.4, height: 0.28, depth: 0.38, rotationY: 0.4, colorIndex: 0 },
      { x: -0.5, z: 1.5, width: 0.42, height: 0.24, depth: 0.34, rotationY: -0.5, colorIndex: 1 },
      { x: -1.7, z: -0.6, width: 0.34, height: 0.32, depth: 0.34, rotationY: 0.9, colorIndex: 2 },
      { x: 0.7, z: -1.3, width: 0.38, height: 0.22, depth: 0.3, rotationY: -0.2, colorIndex: 3 },
    ],
  },
  groundRing: {
    y: 0.02,
    outerRadius: 4,
    innerRatio: 0.62,
    textureSize: 1024,
    lineWidth: 0.08,
    anisotropy: 16,
    brightness: 0.5,
    segments: 96,
    outerSpeed: 0.12,
    innerSpeed: -0.2,
    innerLift: 0.01,
    introStartScale: 0.85,
    introSpin: 2.4,
    outerPattern: [
      { kind: 'circle', radius: 0.985, width: 1 },
      { kind: 'circle', radius: 0.92, width: 1 },
      { kind: 'dashes', radius: 0.72, count: 40, fill: 0.5, width: 1 },
    ],
    innerPattern: [
      { kind: 'circle', radius: 0.97, width: 1 },
      { kind: 'dashes', radius: 0.78, count: 24, fill: 0.5, width: 1 },
      { kind: 'ticks', from: 0.3, to: 0.62, count: 8, width: 1 },
    ],
  },
  starfield: {
    count: 1200,
    radius: [70, 110],
    tanSpread: [1.1, 0.8],
    tanCenterY: -0.1,
    size: 1.6,
    twinkleSpeed: [0.6, 2.2],
    twinkleFloor: 0.35,
    dimBrightness: [0.1, 0.28],
    brightChance: 0.05,
    brightBrightness: [0.45, 0.8],
    colors: [0xffffff, 0xcfe0ff, 0xdce8ff],
  },
  snow: {
    count: 700,
    minCount: 90,
    fullCountArea: 2_000_000,
    depth: 0.995,
    edgeMargin: 0.06,
    sway: [0.006, 0.025],
    swaySpeed: [0.4, 1.1],
    brightness: 0.7,
    colors: [0xffffff, 0xe6efff, 0xcfe0ff],
    layers: [
      { share: 0.55, size: [2.5, 4], speed: [0.025, 0.04], alpha: 0.45 },
      { share: 0.32, size: [4.5, 6.5], speed: [0.045, 0.065], alpha: 0.6 },
      { share: 0.13, size: [7, 10], speed: [0.07, 0.095], alpha: 0.75 },
    ],
  },
  lights: {
    ambientColor: 0xffffff,
    ambientIntensity: 1.1,
    // Three.js hiện đại dùng đơn vị vật lý: cần cường độ lớn (~pi lần) so với bản cũ.
    // Đèn chính từ trên-trái-trước để phía trái sáng, phía phải tối.
    key: { color: 0xfff1d6, intensity: 5.5, position: [-7, 9, 8] },
    rim: { color: 0x9ab8ff, intensity: 0.5, position: [7, 4, -6] },
  },
};

export const CAMERA_CONFIG: CameraConfig = {
  fov: 40,
  near: 0.1,
  far: 400,
  elevationDeg: 18,
  target: [0, 1.85, 0],
  frameHalfWidth: 4,
  frameHalfHeight: 3.6,
  frameMargin: 1.25,
  minHalfWidth: 2.9,
  maxZoomOut: 1.25,
  scroll: {
    closeDistanceFactor: 0.8,
    closeTargetY: 3.1,
    shiftX: 0.22,
    shiftY: 0.18,
    damping: 6,
  },
};

export const RENDERER_CONFIG: RendererConfig = {
  camera: CAMERA_CONFIG,
  bloom: { strength: 0.9, radius: 0.5, threshold: 0.75 },
  maxPixelRatio: 2,
  toneMappingExposure: 1,
  resizeDebounceMs: 120,
  maxDelta: 0.1,
};

export const HERO_CONTENT: HeroContent = {
  title: 'Trạm Thư Giáng Sinh',
  description:
    'Nơi những người lạ gửi cho nhau lời chúc ấm áp. Mỗi ngày bạn nhận một lá thư, và có thể viết một lời gửi tới ai đó đang cần.',
};

export const GREETING_CONFIG: GreetingConfig = {
  toParam: 'to',
  messageParam: 'msg',
  maxLength: 60,
  toPrefix: 'Gửi ',
  defaultTitle: 'Giáng sinh an lành',
  defaultMessage: 'Chúc bạn một mùa Noel ấm áp và một năm mới thật nhiều niềm vui.',
  scrollHint: '↓ Cuộn xuống',
};

export const CONTROLS_LABELS: ControlsLabels = {
  rotation: 'Xoay',
  palette: 'Màu',
  on: 'bật',
  off: 'tắt',
};

export const COUNTDOWN_LABELS: CountdownLabels = {
  ariaLabel: 'Đếm ngược tới Giáng sinh',
  heading: 'Còn lại tới Giáng sinh',
  christmas: 'Giáng sinh vui vẻ!',
  days: 'ngày',
  hours: 'giờ',
  minutes: 'phút',
  seconds: 'giây',
};

export const WISH_CONFIG = {
  apiBase: '/api',
  requestTimeoutMs: 10_000,
  /** Chu kỳ gửi heartbeat và làm mới số liệu. */
  statsIntervalMs: 30_000,
  dailyStorageKey: 'xmas.dailyWish',
  clientIdStorageKey: 'xmas.clientId',
  turnstileScriptUrl: 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit',
  /** Bề rộng tối thiểu của widget Turnstile dạng "flexible". */
  turnstileFlexibleMinWidth: 300,
} as const;

export const STATS_LABELS: StatsLabels = {
  ariaLabel: 'Số liệu trực tiếp',
  online: '{n} người đang ở đây',
  wishes: '{n} lời chúc trong hộp thư',
  delivered: '{n} lá thư đã được mở',
};

export const WISH_LABELS: WishLabels = {
  close: 'Đóng',
  receiveButton: 'Có người lạ gửi bạn lời chúc',
  receiveTitle: 'Lời chúc cho bạn hôm nay',
  receiveSalutation: 'Gửi bạn,',
  sendSalutation: 'Gửi một người lạ,',
  loading: 'Đang mở thư…',
  anonymous: 'Một người lạ',
  empty: 'Hộp thư đang trống, bạn quay lại sau một chút nhé.',
  reported: 'Lời chúc hôm nay đã được báo cáo và ẩn đi. Hẹn bạn ngày mai nhé.',
  retry: 'Thử lại',
  report: 'Báo cáo',
  reporting: 'Đang báo cáo…',
  sendButton: 'Gửi lời chúc',
  sendTitle: 'Gửi lời chúc tới người lạ',
  contentLabel: 'Lời chúc của bạn',
  authorLabel: 'Biệt danh (không bắt buộc)',
  submit: 'Gửi đi',
  sending: 'Đang gửi…',
  sent: 'Lời chúc của bạn đang bay đến một người lạ ✨',
  verifyFirst: 'Bạn hãy hoàn tất bước xác minh rồi gửi nhé.',
  verifyUnavailable: 'Không tải được bước xác minh, bạn kiểm tra mạng rồi mở lại hộp này nhé.',
  contentRequired: 'Bạn hãy viết lời chúc trước khi gửi.',
  contentTooLong: 'Lời chúc đang dài quá giới hạn.',
  authorTooLong: 'Biệt danh đang dài quá giới hạn.',
  networkError: 'Chưa kết nối được tới hộp thư Noel. Bạn kiểm tra mạng rồi thử lại nhé.',
};

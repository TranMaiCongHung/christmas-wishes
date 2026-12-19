import type * as THREE from 'three';
import type { SiteStats } from '../../shared/stats';
import type { MyWishWithReplies, NewReplyBody, NewWishBody, Wish, WishReply } from '../../shared/wish';

/** Bảng màu cho toàn bộ cảnh (mã màu hex dạng sRGB). */
export interface Palette {
  readonly name: string;
  readonly foliageDark: number;
  readonly foliageLight: number;
  readonly trunk: number;
  readonly star: number;
  readonly ornaments: readonly number[];
  readonly lights: readonly number[];
  readonly garland: readonly number[];
  readonly ring: number;
  readonly gifts: readonly number[];
  readonly ribbon: number;
}

export interface SceneObject {
  readonly object3d: THREE.Object3D;
  update(delta: number): void;
  dispose(): void;
  setPalette?(palette: Palette): void;
  /** Hoạt cảnh mở đầu: progress 0..1 trong khung thời gian của vật thể; được gọi cho tới khi intro kết thúc. */
  reveal?(progress: number): void;
}

/** Bề mặt (silhouette) của cây, để vật trang trí bám vào. */
export interface TreeSurface {
  readonly minY: number;
  readonly maxY: number;
  radiusAt(y: number): number;
}

export type Range = readonly [number, number];

export interface TreeConfig {
  readonly tiers: number;
  readonly baseRadius: number;
  readonly radiusShrink: number;
  /** Chiều cao tầng = bán kính tầng * heightRatio. */
  readonly heightRatio: number;
  /** Tầng kế tiếp bắt đầu ở stepRatio * chiều cao tầng hiện tại. */
  readonly stepRatio: number;
  readonly radialSegments: number;
  readonly tierTwist: number;
  readonly trunkRadius: number;
  readonly trunkTaper: number;
  readonly trunkHeight: number;
  readonly trunkOverlap: number;
  /** Số lá kim trong mỗi búi. */
  readonly needlesPerTuft: number;
  /** Chiều dài mỗi lá kim. */
  readonly needleLength: number;
  /** Bán kính gốc của mỗi lá kim. */
  readonly needleRadius: number;
  /** Góc xòe tối đa (rad) của lá kim quanh trục búi. */
  readonly needleSpread: number;
  /** Số búi lá trên mỗi đơn vị diện tích mặt nón. */
  readonly tuftDensity: number;
  /** Số búi lá viền trên mỗi đơn vị chiều dài mép dưới (làm mép tầng răng cưa). */
  readonly rimDensity: number;
  /** Độ lệch ngẫu nhiên (rad) của hướng búi so với độ dốc mặt nón. */
  readonly tuftJitter: number;
  /** Khoảng hệ số scale ngẫu nhiên của búi (nhân thêm hệ số theo bán kính). */
  readonly tuftScale: Range;
  /** Tỉ lệ bán kính của lõi tối so với mặt nón (nhỏ hơn 1 để lõi nằm trong búi lá). */
  readonly coreInset: number;
  /** Hệ số sáng của lõi so với foliageDark. */
  readonly coreBrightness: number;
  /** Seed cho bộ sinh số ngẫu nhiên, giúp cây giống hệt nhau mỗi lần tải. */
  readonly seed: number;
  /** Phần chiều cao tầng (từ mép dưới) bắt đầu đổ bóng tối (bóng của tầng phía trên). */
  readonly shadowStart: number;
  /** Phần chiều cao tầng (từ mép dưới) mà bóng đạt độ tối đậm nhất. */
  readonly shadowEnd: number;
  /** Hệ số sáng còn lại ở vùng bóng đậm nhất (không áp dụng cho tầng trên cùng). */
  readonly shadowFactor: number;
  /** Hệ số sáng của tầng thấp nhất; tầng cao nhất = 1. */
  readonly bottomFactor: number;
  /** Độ rộng cửa sổ mọc của mỗi tầng (tỉ lệ trên tiến trình các tầng). */
  readonly tierWindow: number;
  /** Phần tiến trình (của cả cây) dành cho thân cây trồi lên. */
  readonly trunkRevealEnd: number;
  /** Phần tiến trình (của cả cây) mà các tầng bắt đầu mọc. */
  readonly tiersRevealStart: number;
  readonly popOvershoot: number;
}

export interface StarConfig {
  readonly outerRadius: number;
  readonly innerRadius: number;
  readonly depth: number;
  readonly centerLiftRatio: number;
  readonly spinSpeed: number;
  readonly pulseSpeed: number;
  readonly pulseAmount: number;
  readonly glintSize: number;
  readonly glintTextureSize: number;
  readonly glintLineWidth: number;
  readonly glintOpacity: Range;
  readonly flashBoost: number;
  readonly popOvershoot: number;
}

export interface OrnamentsConfig {
  readonly ballCount: number;
  readonly lightCount: number;
  readonly ballRadius: number;
  readonly lightRadius: number;
  readonly sphereSegments: number;
  readonly heightRange: Range;
  readonly surfaceOffset: number;
  readonly blinkSpeed: Range;
  readonly ballBlinkFloor: number;
  readonly lightBlinkFloor: number;
  readonly lightBrightness: number;
  /** Phần tiến trình dùng để so le theo độ cao (vật thấp xuất hiện trước). */
  readonly staggerSpan: number;
  readonly popOvershoot: number;
}

export interface SwirlConfig {
  readonly count: number;
  readonly size: number;
  readonly radiusOffset: number;
  readonly speed: number;
  readonly wobble: number;
  readonly wobbleSpeed: number;
  readonly spread: number;
  readonly hueSpeed: number;
  readonly lightness: number;
  /** Phần tiến trình đầu tiên để vòng cầu vồng hiện dần ra. */
  readonly fadeIn: number;
}

export interface DustConfig {
  readonly count: number;
  readonly size: number;
  readonly radiusScale: Range;
  readonly drift: number;
  readonly driftSpeed: number;
  readonly twinkleSpeed: Range;
  readonly topExtension: number;
  /** Hệ số nhân độ sáng để bụi hiện ra ký tự nhỏ, mờ. */
  readonly brightness: number;
  readonly edgeSoftness: number;
}

export interface GarlandConfig {
  readonly bulbCount: number;
  readonly turns: number;
  readonly bulbRadius: number;
  readonly sphereSegments: number;
  readonly heightRange: Range;
  readonly surfaceOffset: number;
  readonly chaseSpeed: number;
  readonly chaseWaves: number;
  readonly chaseFloor: number;
  /** Độ sáng cuối cùng (sau khi ổn định) của bóng đèn và dây. */
  readonly brightness: number;
  readonly wireRadius: number;
  readonly wireSegments: number;
  readonly wireRadialSegments: number;
  readonly wireBrightness: number;
  /** Phần tiến trình dành cho việc cây mọc (vòng cầu vồng + bụi đi theo mũi tăng trưởng). */
  readonly growFraction: number;
  /** Mốc tiến trình (0..1) bắt đầu rủ dây đèn từ đỉnh xuống, sau khi cây mọc xong. */
  readonly drapeStart: number;
  readonly popWidth: number;
  readonly popOvershoot: number;
  readonly swirl: SwirlConfig;
  readonly dust: DustConfig;
}

export interface GiftSpec {
  readonly x: number;
  readonly z: number;
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  readonly rotationY: number;
  readonly colorIndex: number;
}

export interface GiftsConfig {
  readonly gifts: readonly GiftSpec[];
  readonly ribbonThickness: number;
  readonly ribbonOverhang: number;
  readonly staggerSpan: number;
  readonly popOvershoot: number;
}

/** Phần tử hoạ tiết mandala; bán kính tính theo tỉ lệ 0..1 của lớp chứa nó. */
export type MandalaElement =
  | { readonly kind: 'circle'; readonly radius: number; readonly width: number }
  | {
      readonly kind: 'dashes';
      readonly radius: number;
      readonly count: number;
      readonly fill: number;
      readonly width: number;
    }
  | {
      readonly kind: 'ticks';
      readonly from: number;
      readonly to: number;
      readonly count: number;
      readonly width: number;
    };

export interface GroundRingConfig {
  readonly y: number;
  readonly outerRadius: number;
  /** Bán kính lớp trong = outerRadius * innerRatio. */
  readonly innerRatio: number;
  readonly textureSize: number;
  /** Độ dày nét (đơn vị thế giới) nhân với `width` của từng phần tử. */
  readonly lineWidth: number;
  readonly anisotropy: number;
  /** Hệ số nhân màu palette.ring để nét vòng không quá chói. */
  readonly brightness: number;
  readonly segments: number;
  readonly outerSpeed: number;
  readonly innerSpeed: number;
  readonly innerLift: number;
  readonly introStartScale: number;
  readonly introSpin: number;
  readonly outerPattern: readonly MandalaElement[];
  readonly innerPattern: readonly MandalaElement[];
}

export interface StarfieldConfig {
  readonly count: number;
  readonly radius: Range;
  /** Độ lệch tan() theo x và y quanh hướng nhìn, để sao phủ đúng vùng camera thấy. */
  readonly tanSpread: Range;
  readonly tanCenterY: number;
  readonly size: number;
  readonly twinkleSpeed: Range;
  readonly twinkleFloor: number;
  readonly dimBrightness: Range;
  readonly brightChance: number;
  readonly brightBrightness: Range;
  readonly colors: readonly number[];
}

export interface SnowLayer {
  /** Tỉ lệ số bông thuộc lớp này (tổng các lớp = 1). */
  readonly share: number;
  /** Đường kính theo pixel CSS. */
  readonly size: Range;
  /** Tốc độ rơi, tính theo số lần chiều cao màn hình mỗi giây. */
  readonly speed: Range;
  readonly alpha: number;
}

export interface SnowConfig {
  /** Số bông tối đa, đạt được khi diện tích màn hình >= fullCountArea (pixel CSS). */
  readonly count: number;
  readonly minCount: number;
  readonly fullCountArea: number;
  /** Độ sâu trong clip space: sau cây và vòng sàn, trước bầu trời sao. */
  readonly depth: number;
  /** Phần tràn ra ngoài khung để bông quay vòng ngoài tầm nhìn (đơn vị clip space). */
  readonly edgeMargin: number;
  /** Biên độ lắc ngang (đơn vị clip space) và tốc độ lắc (rad/giây). */
  readonly sway: Range;
  readonly swaySpeed: Range;
  /** Hệ số độ sáng, giữ dưới ngưỡng bloom để bông tuyết không toả sáng. */
  readonly brightness: number;
  readonly colors: readonly number[];
  readonly layers: readonly SnowLayer[];
}

export interface DirectionalLightConfig {
  readonly color: number;
  readonly intensity: number;
  readonly position: readonly [number, number, number];
}

export interface LightsConfig {
  readonly ambientColor: number;
  readonly ambientIntensity: number;
  readonly key: DirectionalLightConfig;
  readonly rim: DirectionalLightConfig;
}

/** Mốc thời gian (giây) của từng giai đoạn trong hoạt cảnh mở đầu. */
export interface IntroConfig {
  readonly duration: number;
  readonly starfield: Range;
  readonly ring: Range;
  readonly gifts: Range;
  readonly trunk: Range;
  readonly tiers: Range;
  readonly star: Range;
  readonly ornaments: Range;
  /** Khoảng thời gian dây đèn rủ từ đỉnh xuống chân cây (sau khi cây mọc xong). */
  readonly garland: Range;
}

export interface SceneConfig {
  readonly palette: Palette;
  readonly rotationSpeed: number;
  readonly rotationEnabled: boolean;
  readonly intro: IntroConfig;
  readonly tree: TreeConfig;
  readonly star: StarConfig;
  readonly ornaments: OrnamentsConfig;
  readonly garland: GarlandConfig;
  readonly gifts: GiftsConfig;
  readonly groundRing: GroundRingConfig;
  readonly starfield: StarfieldConfig;
  readonly snow: SnowConfig;
  readonly lights: LightsConfig;
}

export interface TreeDecor {
  readonly star: boolean;
  readonly ornaments: boolean;
  readonly garland: boolean;
  readonly gifts: boolean;
  readonly ring: boolean;
  readonly snow: boolean;
  readonly bears: boolean;
  readonly miniStars: boolean;
  readonly stickers: boolean;
  readonly candyCanes: boolean;
  readonly bows: boolean;
}

export interface CustomTreeColors {
  readonly foliage: string;
  readonly star: string;
  readonly ornaments: string;
  readonly lights: string;
  readonly ring: string;
  readonly gifts: string;
}

export type TopperStyle = 'star' | 'santa-hat' | 'bow' | 'snowflake' | 'crown' | 'heart' | 'moon';
export type BackgroundStyle =
  | 'night'
  | 'aurora'
  | 'midnight'
  | 'warm-hearth'
  | 'twilight'
  | 'galaxy'
  | 'forest-mist'
  | 'candy-sky'
  | 'frost-dawn';
export type RingStyle = 'mandala' | 'snowflake' | 'starburst' | 'waves' | 'compass' | 'hearts' | 'orbit';

export interface TreeStyleState {
  readonly presetName: string | null;
  readonly colors: CustomTreeColors;
  readonly decor: TreeDecor;
  readonly rotationSpeed: number;
  readonly brightness: number;
  readonly topper: TopperStyle;
  readonly background: BackgroundStyle;
  readonly ringStyle: RingStyle;
}

export interface SceneHandle {
  readonly scene: THREE.Scene;
  update(delta: number): void;
  setPalette(palette: Palette): void;
  setDecor(decor: TreeDecor): void;
  setRotationSpeed(speed: number): void;
  setRotationEnabled(enabled: boolean): void;
  setTopperStyle(style: TopperStyle): void;
  setBackgroundStyle(style: BackgroundStyle): void;
  setRingStyle(style: RingStyle): void;
  dispose(): void;
}

export interface LightsHandle {
  readonly object3d: THREE.Object3D;
  dispose(): void;
}

/** Hiệu ứng camera theo cuộn trang (t = 0 là khung gốc, t = 1 là cận cảnh, cây lệch sang trái/lên trên). */
export interface ScrollConfig {
  /** Khoảng cách camera ở t = 1 = khoảng cách gốc * hệ số này (< 1 là lại gần). */
  readonly closeDistanceFactor: number;
  /** Độ cao điểm nhìn (target.y) ở t = 1, để cây nằm giữa khung khi zoom. */
  readonly closeTargetY: number;
  /** Màn ngang: độ dịch cây sang trái ở t = 1, tính theo tỉ lệ bề rộng khung nhìn. */
  readonly shiftX: number;
  /** Màn dọc: độ dịch cây lên trên ở t = 1, tính theo tỉ lệ chiều cao khung nhìn. */
  readonly shiftY: number;
  /** Tốc độ bám theo vị trí cuộn (1/giây) của giá trị đã làm mượt. */
  readonly damping: number;
}

export interface BloomConfig {
  readonly strength: number;
  readonly radius: number;
  /** Ngưỡng độ sáng (tuyến tính) để bắt đầu toả sáng. */
  readonly threshold: number;
}

export interface CameraConfig {
  readonly fov: number;
  readonly near: number;
  readonly far: number;
  readonly elevationDeg: number;
  readonly target: readonly [number, number, number];
  readonly frameHalfWidth: number;
  readonly frameHalfHeight: number;
  readonly frameMargin: number;
  /** Nửa bề rộng lõi (cây) luôn phải nằm trọn trong khung ngang. */
  readonly minHalfWidth: number;
  /** Tỉ lệ tối đa được lùi xa theo chiều ngang (so với khoảng cách theo chiều dọc) để chứa cả vòng sàn. */
  readonly maxZoomOut: number;
  readonly scroll: ScrollConfig;
}

export interface RendererConfig {
  readonly camera: CameraConfig;
  readonly bloom: BloomConfig;
  /** Giới hạn pixel ratio để không render quá nặng trên màn hình mật độ cao. */
  readonly maxPixelRatio: number;
  readonly toneMappingExposure: number;
  readonly resizeDebounceMs: number;
  readonly maxDelta: number;
}

export interface RendererParams {
  readonly container: HTMLElement;
  readonly scene: THREE.Scene;
  readonly onUpdate: (delta: number) => void;
  readonly config: RendererConfig;
}

export interface GreetingConfig {
  readonly toParam: string;
  readonly messageParam: string;
  readonly maxLength: number;
  readonly toPrefix: string;
  /** Tiêu đề mặc định khi URL không có tham số `to`. */
  readonly defaultTitle: string;
  /** Lời chúc mặc định khi URL không có tham số `msg`. */
  readonly defaultMessage: string;
  /** Nhãn gợi ý cuộn trang ở cuối màn hình. */
  readonly scrollHint: string;
}

export interface ControlsLabels {
  readonly rotation: string;
  readonly capture: string;
  readonly photoHint: string;
  readonly customize: string;
  readonly on: string;
  readonly off: string;
}

export interface ControlsParams {
  readonly container: HTMLElement;
  readonly labels: ControlsLabels;
  readonly rotationEnabled: boolean;
  readonly onToggleRotation: (enabled: boolean) => void;
  readonly onEnterPhotoMode: () => void;
  readonly onToggleCustomize: () => void;
}

export type CountdownState =
  | { readonly kind: 'christmas' }
  | {
      readonly kind: 'counting';
      readonly days: number;
      readonly hours: number;
      readonly minutes: number;
      readonly seconds: number;
    };

export interface CountdownLabels {
  readonly ariaLabel: string;
  readonly heading: string;
  readonly christmas: string;
  readonly days: string;
  readonly hours: string;
  readonly minutes: string;
  readonly seconds: string;
}

/** Phần của Web Storage mà tính năng lời chúc dùng tới. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

/** Các hàm ném ApiError (kèm thông báo tiếng Việt) khi thất bại. */
export interface WishApi {
  fetchRandom(): Promise<Wish | null>;
  fetchMine(): Promise<readonly MyWishWithReplies[]>;
  send(body: NewWishBody): Promise<void>;
  report(id: string): Promise<void>;
  reply(id: string, body: NewReplyBody): Promise<WishReply>;
  heartbeat(): Promise<SiteStats>;
}

export type DailyWishState =
  | { readonly kind: 'wish'; readonly wish: Wish; readonly reply?: string }
  | { readonly kind: 'empty' }
  | { readonly kind: 'reported' };

/** Callback để bảng thống kê làm mới sau các hành động của người dùng. */
export interface WishPanelCallbacks {
  readonly onSent?: () => void;
  readonly onDelivered?: () => void;
}

export interface StatsLabels {
  readonly ariaLabel: string;
  /** Mẫu có `{n}` sẽ được thay bằng số đã định dạng. */
  readonly online: string;
  readonly wishes: string;
  readonly delivered: string;
}

export interface WishFieldParams {
  readonly control: HTMLInputElement | HTMLTextAreaElement;
  readonly id: string;
  readonly label: string;
  readonly max: number;
}

export interface WishLabels {
  readonly close: string;
  readonly receiveButton: string;
  readonly receiveTitle: string;
  readonly receiveSalutation: string;
  readonly sendSalutation: string;
  readonly loading: string;
  readonly anonymous: string;
  readonly empty: string;
  readonly reported: string;
  readonly cooldownNote: string;
  readonly retry: string;
  readonly report: string;
  readonly reporting: string;
  readonly replyButton: string;
  readonly replyLabel: string;
  readonly replySubmit: string;
  readonly replySending: string;
  readonly replyCancel: string;
  readonly replySentLabel: string;
  readonly replyRequired: string;
  readonly replyTooLong: string;
  readonly sendButton: string;
  readonly sendTitle: string;
  readonly inboxButton: string;
  readonly inboxTitle: string;
  readonly inboxSalutation: string;
  readonly inboxLoading: string;
  readonly inboxEmpty: string;
  readonly inboxNoReplies: string;
  readonly inboxReplyPrefix: string;
  readonly contentLabel: string;
  readonly authorLabel: string;
  readonly submit: string;
  readonly sending: string;
  readonly sent: string;
  readonly verifyFirst: string;
  readonly verifyUnavailable: string;
  readonly contentRequired: string;
  readonly contentTooLong: string;
  readonly authorTooLong: string;
  readonly networkError: string;
}

/** Tiêu đề và phần giới thiệu ở màn đầu. */
export interface HeroContent {
  readonly title: string;
  readonly description: string;
}

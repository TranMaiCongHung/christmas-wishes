import {
  buildCustomPalette,
  colorsFromPalette,
  defaultTreeStyle,
  hexToCss,
  randomTreeStyle,
} from '../scene/treeStyle';
import type {
  BackgroundStyle,
  CustomTreeColors,
  Palette,
  RingStyle,
  TopperStyle,
  TreeDecor,
  TreeStyleState,
} from '../types';
import { createButton, createElement } from './dom';

const COLOR_FIELDS: readonly { key: keyof CustomTreeColors; label: string }[] = [
  { key: 'foliage', label: 'Lá cây' },
  { key: 'star', label: 'Ngôi sao' },
  { key: 'ornaments', label: 'Quả châu' },
  { key: 'lights', label: 'Dây đèn' },
  { key: 'ring', label: 'Vòng sàn' },
  { key: 'gifts', label: 'Hộp quà' },
];

const DECOR_FIELDS: readonly { key: keyof TreeDecor; label: string }[] = [
  { key: 'star', label: 'Ngôi sao' },
  { key: 'ornaments', label: 'Quả châu' },
  { key: 'garland', label: 'Dây đèn' },
  { key: 'gifts', label: 'Hộp quà' },
  { key: 'ring', label: 'Vòng sàn' },
  { key: 'snow', label: 'Tuyết rơi' },
  { key: 'bears', label: 'Gấu bông' },
  { key: 'miniStars', label: 'Sao nhỏ' },
  { key: 'stickers', label: 'Sticker' },
  { key: 'candyCanes', label: 'Kẹo gậy' },
  { key: 'bows', label: 'Nơ ruy băng' },
];

const TOPPER_OPTIONS: readonly { id: TopperStyle; label: string }[] = [
  { id: 'star', label: 'Ngôi sao' },
  { id: 'santa-hat', label: 'Mũ Noel' },
  { id: 'bow', label: 'Nơ lớn' },
  { id: 'snowflake', label: 'Bông tuyết' },
  { id: 'crown', label: 'Vương miện' },
  { id: 'heart', label: 'Trái tim' },
  { id: 'moon', label: 'Trăng khuyết' },
];

const BACKGROUND_OPTIONS: readonly { id: BackgroundStyle; label: string }[] = [
  { id: 'night', label: 'Đêm sao' },
  { id: 'aurora', label: 'Cực quang' },
  { id: 'midnight', label: 'Trời xanh' },
  { id: 'warm-hearth', label: 'Đêm ấm' },
  { id: 'twilight', label: 'Hoàng hôn tím' },
  { id: 'galaxy', label: 'Ngân hà' },
  { id: 'forest-mist', label: 'Rừng thông' },
  { id: 'candy-sky', label: 'Mây hồng' },
  { id: 'frost-dawn', label: 'Bình minh tuyết' },
];

const RING_OPTIONS: readonly { id: RingStyle; label: string }[] = [
  { id: 'mandala', label: 'Cổ điển' },
  { id: 'snowflake', label: 'Bông tuyết' },
  { id: 'starburst', label: 'Ngôi sao' },
  { id: 'waves', label: 'Sóng hoa' },
  { id: 'compass', label: 'La bàn' },
  { id: 'hearts', label: 'Trái tim' },
  { id: 'orbit', label: 'Quỹ đạo' },
];

export interface TreeCustomizerParams {
  readonly container: HTMLElement;
  readonly palettes: readonly Palette[];
  readonly initial: TreeStyleState;
  readonly onChange: (state: TreeStyleState, palette: Palette) => void;
  readonly onOpenChange: (open: boolean) => void;
}

/** Bảng tuỳ chỉnh màu sắc, đồ trang trí và tốc độ xoay của cây thông Noel 3D. */
export class TreeCustomizer {
  private readonly panel = createElement('aside', 'customizer');
  private readonly presetLabel = createElement('p', 'customizer__label');
  private readonly presetButtons = new Map<string, HTMLButtonElement>();
  private readonly colorInputs = new Map<keyof CustomTreeColors, HTMLInputElement>();
  private readonly decorButtons = new Map<keyof TreeDecor, HTMLButtonElement>();
  private readonly topperButtons = new Map<TopperStyle, HTMLButtonElement>();
  private readonly backgroundButtons = new Map<BackgroundStyle, HTMLButtonElement>();
  private readonly ringButtons = new Map<RingStyle, HTMLButtonElement>();
  private readonly speedInput = document.createElement('input');
  private readonly speedValue = createElement('span', 'customizer__speed-value');
  private readonly brightnessInput = document.createElement('input');
  private readonly brightnessValue = createElement('span', 'customizer__speed-value');
  private readonly closeBtn = createButton('customizer__close', '×');
  private state: TreeStyleState;
  private openState = false;

  constructor(private readonly params: TreeCustomizerParams) {
    this.state = {
      presetName: params.initial.presetName,
      colors: { ...params.initial.colors },
      decor: { ...params.initial.decor },
      rotationSpeed: params.initial.rotationSpeed,
      brightness: params.initial.brightness,
      topper: params.initial.topper,
      background: params.initial.background,
      ringStyle: params.initial.ringStyle,
    };

    this.panel.hidden = true;
    this.panel.setAttribute('aria-label', 'Trang trí cây thông');

    const header = createElement('div', 'customizer__header');
    header.append(createElement('h2', 'customizer__title', '✦ Trang trí cây thông'), this.closeBtn);
    this.closeBtn.setAttribute('aria-label', 'Đóng bảng trang trí');
    this.closeBtn.addEventListener('click', this.onCloseClick);

    // Presets
    const presetSection = createElement('section', 'customizer__section');
    presetSection.append(this.presetLabel);
    const presetGrid = createElement('div', 'customizer__presets');
    for (const palette of params.palettes) {
      const btn = createButton('customizer__preset', '');
      const swatch = createElement('span', 'customizer__swatch');
      swatch.style.setProperty('--sw-a', hexToCss(palette.foliageLight));
      swatch.style.setProperty('--sw-b', hexToCss(palette.ornaments[0] ?? palette.star));
      btn.append(swatch, createElement('span', 'customizer__preset-name', palette.name));
      btn.addEventListener('click', () => {
        this.applyPreset(palette);
      });
      this.presetButtons.set(palette.name, btn);
      presetGrid.appendChild(btn);
    }
    presetSection.append(presetGrid);

    // Custom colors
    const colorSection = createElement('section', 'customizer__section');
    colorSection.append(createElement('p', 'customizer__label', 'Tự phối màu'));
    const colorGrid = createElement('div', 'customizer__colors');
    for (const field of COLOR_FIELDS) {
      const item = createElement('label', 'customizer__color');
      const input = document.createElement('input');
      input.type = 'color';
      input.className = 'customizer__color-input';
      input.value = this.state.colors[field.key];
      input.addEventListener('input', () => {
        this.state = {
          ...this.state,
          presetName: null,
          colors: { ...this.state.colors, [field.key]: input.value },
        };
        this.syncPresetHighlight();
        this.emit();
      });
      this.colorInputs.set(field.key, input);
      item.append(input, createElement('span', '', field.label));
      colorGrid.appendChild(item);
    }
    colorSection.append(colorGrid);

    // Topper style
    const topperSection = this.buildChipSection('Đỉnh cây', TOPPER_OPTIONS, this.topperButtons, (id) => {
      this.state = { ...this.state, topper: id };
      this.syncOptionGroup(this.topperButtons, this.state.topper);
      this.emit();
    });

    // Background style
    const bgSection = this.buildChipSection('Nền trời', BACKGROUND_OPTIONS, this.backgroundButtons, (id) => {
      this.state = { ...this.state, background: id };
      this.syncOptionGroup(this.backgroundButtons, this.state.background);
      this.emit();
    });

    // Ground ring style
    const ringSection = this.buildChipSection('Vòng sàn', RING_OPTIONS, this.ringButtons, (id) => {
      this.state = { ...this.state, ringStyle: id };
      this.syncOptionGroup(this.ringButtons, this.state.ringStyle);
      this.emit();
    });

    // Decor toggles
    const decorSection = createElement('section', 'customizer__section');
    decorSection.append(createElement('p', 'customizer__label', 'Đồ trang trí'));
    const decorGrid = createElement('div', 'customizer__decor');
    for (const field of DECOR_FIELDS) {
      const btn = createButton('customizer__chip', field.label);
      btn.addEventListener('click', () => {
        const next = !this.state.decor[field.key];
        this.state = {
          ...this.state,
          decor: { ...this.state.decor, [field.key]: next },
        };
        btn.setAttribute('aria-pressed', String(next));
        this.emit();
      });
      this.decorButtons.set(field.key, btn);
      decorGrid.appendChild(btn);
    }
    decorSection.append(decorGrid);

    // Speed
    const speedSection = createElement('section', 'customizer__section');
    const speedHead = createElement('div', 'customizer__speed-head');
    speedHead.append(createElement('p', 'customizer__label', 'Tốc độ xoay'), this.speedValue);
    this.speedInput.type = 'range';
    this.speedInput.className = 'customizer__range';
    this.speedInput.min = '0';
    this.speedInput.max = '1.2';
    this.speedInput.step = '0.05';
    this.speedInput.addEventListener('input', () => {
      this.state = {
        ...this.state,
        rotationSpeed: Number(this.speedInput.value),
      };
      this.syncSpeedLabel();
      this.emit();
    });
    speedSection.append(speedHead, this.speedInput);

    // Brightness
    const brightnessSection = createElement('section', 'customizer__section');
    const brightnessHead = createElement('div', 'customizer__speed-head');
    brightnessHead.append(createElement('p', 'customizer__label', 'Độ sáng'), this.brightnessValue);
    this.brightnessInput.type = 'range';
    this.brightnessInput.className = 'customizer__range';
    this.brightnessInput.min = '0.45';
    this.brightnessInput.max = '1.4';
    this.brightnessInput.step = '0.05';
    this.brightnessInput.addEventListener('input', () => {
      this.state = {
        ...this.state,
        brightness: Number(this.brightnessInput.value),
      };
      this.syncBrightnessLabel();
      this.emit();
    });
    brightnessSection.append(brightnessHead, this.brightnessInput);

    // Footer actions
    const footer = createElement('div', 'customizer__footer');
    const randomBtn = createButton('customizer__action', 'Ngẫu nhiên');
    randomBtn.addEventListener('click', () => {
      this.state = randomTreeStyle(
        this.state.decor,
        this.state.brightness,
        this.state.topper,
        this.state.background,
        this.state.ringStyle,
      );
      this.syncAll();
      this.emit();
    });
    const resetBtn = createButton('customizer__action', 'Mặc định');
    resetBtn.addEventListener('click', () => {
      this.state = defaultTreeStyle();
      this.syncAll();
      this.emit();
    });
    footer.append(randomBtn, resetBtn);

    this.panel.append(
      header,
      presetSection,
      topperSection,
      bgSection,
      ringSection,
      colorSection,
      decorSection,
      speedSection,
      brightnessSection,
      footer,
    );
    params.container.appendChild(this.panel);

    this.syncAll();
    document.addEventListener('keydown', this.onKeyDown);
  }

  get isOpen(): boolean {
    return this.openState;
  }

  toggle(): void {
    this.setOpen(!this.openState);
  }

  close(): void {
    this.setOpen(false);
  }

  applyPreset(palette: Palette): void {
    this.state = {
      ...this.state,
      presetName: palette.name,
      colors: colorsFromPalette(palette),
    };
    this.syncAll();
    this.params.onChange(this.state, palette);
  }

  dispose(): void {
    document.removeEventListener('keydown', this.onKeyDown);
    this.closeBtn.removeEventListener('click', this.onCloseClick);
    this.panel.remove();
  }

  private setOpen(open: boolean): void {
    if (this.openState === open) return;
    this.openState = open;
    this.panel.hidden = !open;
    this.params.onOpenChange(open);
  }

  private readonly onCloseClick = (): void => {
    this.close();
  };

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (event.key === 'Escape' && this.openState) this.close();
  };

  private emit(): void {
    const preset = this.state.presetName
      ? this.params.palettes.find((item) => item.name === this.state.presetName)
      : undefined;
    const palette = preset ?? buildCustomPalette(this.state.colors);
    this.params.onChange(this.state, palette);
  }

  private syncAll(): void {
    this.syncPresetHighlight();
    for (const [key, input] of this.colorInputs) {
      input.value = this.state.colors[key];
    }
    for (const [key, btn] of this.decorButtons) {
      btn.setAttribute('aria-pressed', String(this.state.decor[key]));
    }
    this.syncOptionGroup(this.topperButtons, this.state.topper);
    this.syncOptionGroup(this.backgroundButtons, this.state.background);
    this.syncOptionGroup(this.ringButtons, this.state.ringStyle);
    this.speedInput.value = String(this.state.rotationSpeed);
    this.syncSpeedLabel();
    this.brightnessInput.value = String(this.state.brightness);
    this.syncBrightnessLabel();
  }

  private buildChipSection<T extends string>(
    title: string,
    options: readonly { id: T; label: string }[],
    map: Map<T, HTMLButtonElement>,
    onPick: (id: T) => void,
  ): HTMLElement {
    const section = createElement('section', 'customizer__section');
    section.append(createElement('p', 'customizer__label', title));
    const grid = createElement('div', 'customizer__decor');
    for (const option of options) {
      const btn = createButton('customizer__chip', option.label);
      btn.addEventListener('click', () => onPick(option.id));
      map.set(option.id, btn);
      grid.appendChild(btn);
    }
    section.append(grid);
    return section;
  }

  private syncOptionGroup<T extends string>(map: Map<T, HTMLButtonElement>, active: T): void {
    for (const [id, btn] of map) {
      btn.setAttribute('aria-pressed', String(id === active));
    }
  }

  private syncPresetHighlight(): void {
    this.presetLabel.textContent = `Mẫu màu (${this.state.presetName ?? 'tự chọn'})`;
    for (const [name, btn] of this.presetButtons) {
      btn.classList.toggle('is-active', this.state.presetName === name);
    }
  }

  private syncSpeedLabel(): void {
    this.speedValue.textContent = `${this.state.rotationSpeed.toFixed(2)}x`;
  }

  private syncBrightnessLabel(): void {
    this.brightnessValue.textContent = `${Math.round(this.state.brightness * 100)}%`;
  }
}

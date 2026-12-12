import type { ControlsLabels, ControlsParams } from '../types';

export class Controls {
  private readonly root = document.createElement('div');
  private readonly rotationButton = document.createElement('button');
  private readonly paletteButton = document.createElement('button');
  private readonly labels: ControlsLabels;
  private rotationEnabled: boolean;

  constructor(private readonly params: ControlsParams) {
    this.labels = params.labels;
    this.rotationEnabled = params.rotationEnabled;
    this.root.className = 'controls';
    for (const button of [this.rotationButton, this.paletteButton]) {
      button.type = 'button';
      this.root.appendChild(button);
    }
    this.renderRotation();
    this.renderPalette(params.paletteName);
    this.rotationButton.addEventListener('click', this.onRotationClick);
    this.paletteButton.addEventListener('click', this.onPaletteClick);
    params.container.appendChild(this.root);
  }

  dispose(): void {
    this.rotationButton.removeEventListener('click', this.onRotationClick);
    this.paletteButton.removeEventListener('click', this.onPaletteClick);
    this.root.remove();
  }

  private readonly onRotationClick = (): void => {
    this.rotationEnabled = !this.rotationEnabled;
    this.renderRotation();
    this.params.onToggleRotation(this.rotationEnabled);
  };

  private readonly onPaletteClick = (): void => {
    this.renderPalette(this.params.onCyclePalette());
  };

  private renderRotation(): void {
    const state = this.rotationEnabled ? this.labels.on : this.labels.off;
    this.rotationButton.textContent = `${this.labels.rotation}: ${state}`;
    this.rotationButton.setAttribute('aria-pressed', String(this.rotationEnabled));
  }

  private renderPalette(name: string): void {
    this.paletteButton.textContent = `${this.labels.palette}: ${name}`;
  }
}

import type { ControlsLabels, ControlsParams } from '../types';

export class Controls {
  private readonly root = document.createElement('div');
  private readonly rotationButton = document.createElement('button');
  private readonly captureButton = document.createElement('button');
  private readonly customizeButton = document.createElement('button');
  private readonly labels: ControlsLabels;
  private rotationEnabled: boolean;

  constructor(private readonly params: ControlsParams) {
    this.labels = params.labels;
    this.rotationEnabled = params.rotationEnabled;
    this.root.className = 'controls';
    for (const button of [this.rotationButton, this.captureButton, this.customizeButton]) {
      button.type = 'button';
      this.root.appendChild(button);
    }
    this.captureButton.className = 'controls__capture';
    this.captureButton.textContent = `📷 ${this.labels.capture}`;
    this.customizeButton.className = 'controls__customize';
    this.customizeButton.textContent = `✦ ${this.labels.customize}`;
    this.customizeButton.setAttribute('aria-expanded', 'false');
    this.renderRotation();
    this.rotationButton.addEventListener('click', this.onRotationClick);
    this.captureButton.addEventListener('click', this.onCaptureClick);
    this.customizeButton.addEventListener('click', this.onCustomizeClick);
    params.container.appendChild(this.root);
  }

  setCustomizeOpen(open: boolean): void {
    this.customizeButton.setAttribute('aria-expanded', String(open));
  }

  dispose(): void {
    this.rotationButton.removeEventListener('click', this.onRotationClick);
    this.captureButton.removeEventListener('click', this.onCaptureClick);
    this.customizeButton.removeEventListener('click', this.onCustomizeClick);
    this.root.remove();
  }

  private readonly onRotationClick = (): void => {
    this.rotationEnabled = !this.rotationEnabled;
    this.renderRotation();
    this.params.onToggleRotation(this.rotationEnabled);
  };

  private readonly onCaptureClick = (): void => {
    this.params.onEnterPhotoMode();
  };

  private readonly onCustomizeClick = (): void => {
    this.params.onToggleCustomize();
  };

  private renderRotation(): void {
    const state = this.rotationEnabled ? this.labels.on : this.labels.off;
    this.rotationButton.textContent = `${this.labels.rotation}: ${state}`;
    this.rotationButton.setAttribute('aria-pressed', String(this.rotationEnabled));
  }
}

import * as THREE from 'three';
import type { DirectionalLightConfig, LightsConfig, LightsHandle } from '../types';

function createDirectional(config: DirectionalLightConfig): THREE.DirectionalLight {
  const light = new THREE.DirectionalLight(config.color, config.intensity);
  light.position.set(...config.position);
  return light;
}

/** Ánh sáng chính từ trên-phải-trước, ánh sáng viền phía sau, cộng ambient để vùng tối không mất hẳn. */
export function createLights(config: LightsConfig): LightsHandle {
  const group = new THREE.Group();
  const ambient = new THREE.AmbientLight(config.ambientColor, config.ambientIntensity);
  const key = createDirectional(config.key);
  const rim = createDirectional(config.rim);
  group.add(ambient, key, rim);

  return {
    object3d: group,
    dispose(): void {
      [ambient, key, rim].forEach((light) => light.dispose());
      group.removeFromParent();
    },
  };
}
